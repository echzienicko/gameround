import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  activeCourtNumbers,
  buildManualRound,
  buildView,
  createRound,
  effectiveCourts,
  PLAYERS_PER_GAME,
} from './matchmaker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataFile = process.env.DATA_FILE
  ? path.resolve(process.env.DATA_FILE)
  : path.join(__dirname, 'data.json');
const PORT = Number(process.env.PORT) || 3001;
const MAX_NAME_LENGTH = 40;
const MAX_COURTS = 12;

/* ------------------------------------------------------------------ */
/* Storage: local JSON file by default, Upstash Redis when configured  */
/* ------------------------------------------------------------------ */

const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL ?? '').replace(/\/$/, '');
const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN ?? '';
const usingUpstash = () => Boolean(upstashUrl && upstashToken);
const sessionStorageKey = (id) => `gameround:session:${id}`;
const LEGACY_KEY = 'gameround:state';
const LEGACY_MARKER = 'gameround:legacy-migrated';

async function upstashGet(key) {
  const response = await fetch(`${upstashUrl}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${upstashToken}` },
  });
  if (!response.ok) throw new Error(`Upstash GET failed (${response.status})`);
  const data = await response.json();
  return data.result ?? null;
}

async function upstashSet(key, value) {
  const response = await fetch(`${upstashUrl}/set/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${upstashToken}`,
      'Content-Type': 'application/json',
    },
    body: value,
  });
  if (!response.ok) throw new Error(`Upstash SET failed (${response.status})`);
}

async function upstashDel(key) {
  const response = await fetch(`${upstashUrl}/del/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${upstashToken}` },
  });
  if (!response.ok) throw new Error(`Upstash DEL failed (${response.status})`);
}

/* ------------------------------------------------------------------ */
/* Session records                                                    */
/* ------------------------------------------------------------------ */

const ID_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function newSessionId() {
  const bytes = randomBytes(8);
  let id = '';
  for (let i = 0; i < 8; i += 1) {
    id += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return id;
}

function newCreatorKey() {
  return randomBytes(32).toString('hex');
}

function freshState() {
  return {
    version: 1,
    started: false,
    playersPerGame: PLAYERS_PER_GAME,
    // null means "all the courts the lineup can fill".
    courtLimit: null,
    players: [],
    rounds: [],
  };
}

function normalize(data) {
  if (!data || typeof data !== 'object') return freshState();

  const players = Array.isArray(data.players)
    ? data.players.filter(
        (player) =>
          player &&
          typeof player.id === 'string' &&
          typeof player.name === 'string',
      )
    : [];
  const rounds = Array.isArray(data.rounds)
    ? data.rounds.filter(
        (round) =>
          round &&
          typeof round === 'object' &&
          Array.isArray(round.games) &&
          Array.isArray(round.sittingOut ?? []),
      )
    : [];
  return {
    version: 1,
    started: Boolean(data.started),
    playersPerGame: PLAYERS_PER_GAME,
    courtLimit:
      Number.isInteger(data.courtLimit) && data.courtLimit >= 1
        ? Math.min(data.courtLimit, MAX_COURTS)
        : null,
    players,
    rounds,
  };
}

function parseSessionRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || typeof raw.creatorKey !== 'string') {
    return null;
  }
  return {
    id: raw.id.toUpperCase(),
    creatorKey: raw.creatorKey,
    createdAt: raw.createdAt ?? null,
    state: normalize(raw.state),
    lastResult:
      raw.lastResult &&
      typeof raw.lastResult === 'object' &&
      Array.isArray(raw.lastResult.standings)
        ? raw.lastResult
        : null,
  };
}

const sessions = new Map();
// Data in the old single-session format, waiting for a one-time migration.
let legacyState = null;

/* ------------------------------------------------------------------ */
/* Persistence (writes are serialized through a promise chain so      */
/* concurrent requests can never write an older snapshot last)        */
/* ------------------------------------------------------------------ */

let persistChain = Promise.resolve();

function enqueue(task) {
  persistChain = persistChain.then(task);
  return persistChain;
}

function writeFile() {
  const snapshot = JSON.stringify(
    { sessions: Object.fromEntries(sessions), legacy: legacyState },
    null,
    2,
  );
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  const tempFile = `${dataFile}.${process.pid}.tmp`;
  fs.writeFileSync(tempFile, snapshot);
  fs.renameSync(tempFile, dataFile);
}

function persistSession(record) {
  const snapshot = JSON.stringify(record, null, 2);
  return enqueue(async () => {
    if (usingUpstash()) {
      await upstashSet(sessionStorageKey(record.id), snapshot);
    } else {
      writeFile();
    }
  });
}

function loadFromFile() {
  try {
    const raw = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    if (!raw || typeof raw !== 'object') return;
    if (raw.sessions && typeof raw.sessions === 'object') {
      for (const record of Object.values(raw.sessions)) {
        const parsed = parseSessionRecord(record);
        if (parsed) sessions.set(parsed.id, parsed);
      }
      legacyState = raw.legacy ? normalize(raw.legacy) : null;
    } else if (raw.players || raw.rounds) {
      // Old single-session format: kept aside for migration.
      legacyState = normalize(raw);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`Could not read ${dataFile}: ${error.message}`);
    }
  }
}

async function loadLegacyFromUpstash() {
  const raw = await upstashGet(LEGACY_KEY);
  if (raw === null) return;
  const marker = await upstashGet(LEGACY_MARKER);
  if (marker !== null) return;
  try {
    legacyState = normalize(JSON.parse(raw));
  } catch {
    console.warn('Legacy state held invalid JSON — ignoring it.');
  }
}

async function loadSession(id) {
  if (sessions.has(id)) return sessions.get(id);
  if (!usingUpstash()) return null; // file mode loads everything at boot
  const raw = await upstashGet(sessionStorageKey(id));
  if (raw === null) return null;
  let record = null;
  try {
    record = parseSessionRecord(JSON.parse(raw));
  } catch {
    return null;
  }
  sessions.set(record.id, record);
  return record;
}

async function createSession() {
  let id = newSessionId();
  for (let attempt = 0; attempt < 5 && (await loadSession(id)); attempt += 1) {
    id = newSessionId();
  }
  const record = {
    id,
    creatorKey: newCreatorKey(),
    createdAt: new Date().toISOString(),
    state: freshState(),
  };
  sessions.set(id, record);
  await persistSession(record);
  return record;
}

/* ------------------------------------------------------------------ */
/* API                                                               */
/* ------------------------------------------------------------------ */

const app = express();
app.use(express.json({ limit: '100kb' }));

const sendState = (res, status, record) =>
  res.status(status).json({
    id: record.id,
    role: 'host',
    state: buildView(record.state),
    lastResult: record.lastResult ?? null,
  });

async function sessionGuard(req, res, next) {
  try {
    const record = await loadSession(
      String(req.params.id ?? '').toUpperCase(),
    );
    if (!record) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    req.sessionRecord = record;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireCreator(req, res, next) {
  const key = req.get('X-Session-Key') ?? '';
  if (!key || key !== req.sessionRecord.creatorKey) {
    return res.status(403).json({
      error: 'Read-only: only the session host can make changes.',
    });
  }
  return next();
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/legacy-status', (req, res) => {
  res.json({ exists: legacyState !== null });
});

app.post('/api/legacy-migrate', async (req, res, next) => {
  try {
    if (legacyState === null) {
      return res.status(404).json({ error: 'No previous data to migrate.' });
    }
    const record = {
      id: newSessionId(),
      creatorKey: newCreatorKey(),
      createdAt: new Date().toISOString(),
      state: legacyState,
    };
    legacyState = null;
    sessions.set(record.id, record);
    await enqueue(async () => {
      if (usingUpstash()) {
        await upstashSet(LEGACY_MARKER, record.id);
        try {
          await upstashDel(LEGACY_KEY);
        } catch (error) {
          console.warn(`Could not delete legacy state: ${error.message}`);
        }
      }
    });
    await persistSession(record);
    return res.status(201).json({
      id: record.id,
      role: 'host',
      creatorKey: record.creatorKey,
      state: buildView(record.state),
      lastResult: null,
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/sessions', async (req, res, next) => {
  try {
    const record = await createSession();
    return res.status(201).json({
      id: record.id,
      role: 'host',
      creatorKey: record.creatorKey,
      state: buildView(record.state),
      lastResult: null,
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/sessions/:id', sessionGuard, (req, res) => {
  const record = req.sessionRecord;
  const key = req.get('X-Session-Key') ?? '';
  const isHost = key !== '' && key === record.creatorKey;
  return res.json({
    id: record.id,
    role: isHost ? 'host' : 'guest',
    state: buildView(record.state),
    lastResult: record.lastResult ?? null,
  });
});

app.post(
  '/api/sessions/:id/players',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;
      const name = String(req.body?.name ?? '')
        .replace(/\s+/g, ' ')
        .trim();

      if (!name) {
        return res.status(400).json({ error: 'Enter a player name.' });
      }
      if (name.length > MAX_NAME_LENGTH) {
        return res.status(400).json({
          error: `Player names can be up to ${MAX_NAME_LENGTH} characters.`,
        });
      }
      if (
        state.players.some(
          (player) => player.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        return res
          .status(409)
          .json({ error: `${name} is already in the lineup.` });
      }

      state.players.push({ id: randomUUID(), name });
      await persistSession(req.sessionRecord);
      return sendState(res, 201, req.sessionRecord);
    } catch (error) {
      return next(error);
    }
  },
);

app.delete(
  '/api/sessions/:id/players/:playerId',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;
      if (state.started) {
        return res.status(409).json({
          error: 'End the session before editing the lineup.',
        });
      }
      const index = state.players.findIndex(
        (player) => player.id === req.params.playerId,
      );
      if (index === -1) {
        return res.status(404).json({ error: 'Player not found.' });
      }
      state.players.splice(index, 1);
      if (state.courtLimit !== null) {
        const fillable = Math.floor(
          state.players.length / state.playersPerGame,
        );
        state.courtLimit = Math.max(1, Math.min(state.courtLimit, fillable));
      }
      await persistSession(req.sessionRecord);
      return sendState(res, 200, req.sessionRecord);
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  '/api/sessions/:id/start',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;
      if (state.started) {
        return res
          .status(409)
          .json({ error: 'A session is already running.' });
      }
      if (state.players.length < PLAYERS_PER_GAME) {
        return res.status(400).json({
          error: `Add at least ${PLAYERS_PER_GAME} players to play 2v2.`,
        });
      }

      state.playersPerGame = PLAYERS_PER_GAME;
      state.started = true;
      state.rounds = [];
      req.sessionRecord.lastResult = null;
      await persistSession(req.sessionRecord);
      return sendState(res, 200, req.sessionRecord);
    } catch (error) {
      return next(error);
    }
  },
);

app.patch(
  '/api/sessions/:id/settings',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;
      if (!req.body || !('courtLimit' in req.body)) {
        return res.status(400).json({ error: 'Nothing to update.' });
      }

      const { courtLimit } = req.body;
      if (
        courtLimit !== null &&
        (!Number.isInteger(courtLimit) ||
          courtLimit < 1 ||
          courtLimit > MAX_COURTS)
      ) {
        return res.status(400).json({
          error: `Pick between 1 and ${MAX_COURTS} courts, or auto.`,
        });
      }

      state.courtLimit = courtLimit;
      await persistSession(req.sessionRecord);
      return sendState(res, 200, req.sessionRecord);
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  '/api/sessions/:id/rounds',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;
      if (!state.started) {
        return res.status(409).json({ error: 'Start a session first.' });
      }
      if (state.players.length < PLAYERS_PER_GAME) {
        return res.status(400).json({
          error: `You need at least ${PLAYERS_PER_GAME} players to build a round.`,
        });
      }

      const round = createRound(state);
      if (!round) {
        return res.status(409).json({
          error:
            'No open court has four waiting players right now. Record a result or add players first.',
        });
      }

      state.rounds.push(round);
      await persistSession(req.sessionRecord);
      return sendState(res, 201, req.sessionRecord);
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  '/api/sessions/:id/rounds/manual',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;
      if (!state.started) {
        return res.status(409).json({ error: 'Start a session first.' });
      }
      if (state.players.length < PLAYERS_PER_GAME) {
        return res.status(400).json({
          error: `You need at least ${PLAYERS_PER_GAME} players to build a round.`,
        });
      }

      const maxCourts = effectiveCourts(
        state.players,
        state.playersPerGame,
        state.courtLimit,
      );
      const games = req.body?.games;
      if (!Array.isArray(games) || games.length === 0) {
        return res.status(400).json({ error: 'Pick at least one court.' });
      }
      if (games.length > maxCourts) {
        return res.status(400).json({
          error: `You can set up at most ${maxCourts} ${
            maxCourts === 1 ? 'court' : 'courts'
          } right now.`,
        });
      }
      for (const game of games) {
        const court = Number(game?.court);
        if (!Number.isInteger(court) || court < 1 || court > maxCourts) {
          return res.status(400).json({
            error: `Court numbers must be between 1 and ${maxCourts}.`,
          });
        }
      }

      const result = buildManualRound(state, games);
      if (result.error) {
        return res.status(400).json({ error: result.error });
      }

      state.rounds.push(result.round);
      await persistSession(req.sessionRecord);
      return sendState(res, 201, req.sessionRecord);
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  '/api/sessions/:id/courts/:court/next',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;
      if (!state.started) {
        return res.status(409).json({ error: 'Start a session first.' });
      }
      if (state.players.length < PLAYERS_PER_GAME) {
        return res.status(400).json({
          error: `You need at least ${PLAYERS_PER_GAME} players to build a round.`,
        });
      }

      const court = Number(req.params.court);
      const maxCourts = effectiveCourts(
        state.players,
        state.playersPerGame,
        state.courtLimit,
      );
      if (!Number.isInteger(court) || court < 1 || court > maxCourts) {
        return res.status(400).json({ error: 'That court is not available.' });
      }
      if (activeCourtNumbers(state.rounds).has(court)) {
        return res.status(409).json({
          error: `Court ${court} still has a game in play.`,
        });
      }

      const round = createRound(state, [court]);
      if (!round) {
        return res.status(409).json({
          error:
            'That court needs four waiting players. Record another result or add players first.',
        });
      }

      state.rounds.push(round);
      await persistSession(req.sessionRecord);
      return sendState(res, 201, req.sessionRecord);
    } catch (error) {
      return next(error);
    }
  },
);

app.delete(
  '/api/sessions/:id/rounds/last',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;
      const lastRound = state.rounds.at(-1);
      if (!lastRound) {
        return res.status(404).json({ error: 'There is no round to undo.' });
      }
      if (
        lastRound.games.some(
          (game) => game.winner === 'A' || game.winner === 'B',
        )
      ) {
        return res.status(409).json({
          error:
            'Results are already recorded. You can change them, but the round cannot be undone.',
        });
      }
      state.rounds.pop();
      await persistSession(req.sessionRecord);
      return sendState(res, 200, req.sessionRecord);
    } catch (error) {
      return next(error);
    }
  },
);

app.patch(
  '/api/sessions/:id/games/:gameId',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;
      const winner = req.body?.winner ?? null;
      if (winner !== null && winner !== 'A' && winner !== 'B') {
        return res
          .status(400)
          .json({ error: 'Winner must be "A", "B", or null.' });
      }

      for (const round of state.rounds) {
        const index = round.games.findIndex(
          (entry) => entry.id === req.params.gameId,
        );
        if (index === -1) continue;

        const game = round.games[index];
        const court = game.court ?? index + 1;

        // Once a newer game starts on the same court, its predecessor is
        // history — restoring it would put two games on one court.
        if (winner === null) {
          const latestByCourt = new Map();
          for (const entryRound of state.rounds) {
            (entryRound.games ?? []).forEach((entry, entryIndex) => {
              latestByCourt.set(entry.court ?? entryIndex + 1, entry.id);
            });
          }
          if (latestByCourt.get(court) !== game.id) {
            return res.status(409).json({
              error: 'A newer game has already started on this court.',
            });
          }
        }

        game.winner = winner;
        await persistSession(req.sessionRecord);
        return sendState(res, 200, req.sessionRecord);
      }

      return res.status(404).json({ error: 'Game not found.' });
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  '/api/sessions/:id/reset',
  sessionGuard,
  requireCreator,
  async (req, res, next) => {
    try {
      const { state } = req.sessionRecord;

      // Capture the final standings before clearing the rounds, so the
      // results screen can show the previous game session.
      const view = buildView(state);
      if (view.totalGames > 0) {
        const standings = [...view.players]
          .sort(
            (a, b) =>
              b.wins - a.wins ||
              (b.winRate ?? -1) - (a.winRate ?? -1) ||
              a.games - b.games ||
              a.name.localeCompare(b.name),
          )
          .map((player) => ({
            id: player.id,
            name: player.name,
            games: player.games,
            wins: player.wins,
            losses: player.losses,
            winRate: player.winRate,
          }));
        const nameById = new Map(
          view.players.map((player) => [player.id, player.name]),
        );
        const history = state.rounds
          .map((round, roundIndex) => ({
            number: round.number ?? roundIndex + 1,
            games: (round.games ?? [])
              .filter(
                (game) => game.winner === 'A' || game.winner === 'B',
              )
              .map((game, gameIndex) => ({
                court: game.court ?? gameIndex + 1,
                teamA: (game.teamA ?? []).map(
                  (id) => nameById.get(id) ?? 'Unknown',
                ),
                teamB: (game.teamB ?? []).map(
                  (id) => nameById.get(id) ?? 'Unknown',
                ),
                winner: game.winner,
              })),
          }))
          .filter((round) => round.games.length > 0);
        req.sessionRecord.lastResult = {
          endedAt: new Date().toISOString(),
          rounds: history.length,
          totalGames: view.completedGames,
          maxWins: Math.max(...standings.map((player) => player.wins)),
          standings,
          history,
        };
      } else {
        req.sessionRecord.lastResult = null;
      }

      state.rounds = [];
      state.started = false;
      if (req.body?.clearPlayers === true) {
        state.players = [];
      }
      await persistSession(req.sessionRecord);
      return sendState(res, 200, req.sessionRecord);
    } catch (error) {
      return next(error);
    }
  },
);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      return next();
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  const saveFailed = /Upstash (GET|SET|DEL) failed/.test(error.message ?? '');
  res.status(500).json({
    error: saveFailed
      ? 'Could not save the latest change. Please try again.'
      : 'Something went wrong on the server.',
  });
});

async function start() {
  if (usingUpstash()) {
    try {
      await loadLegacyFromUpstash();
    } catch (error) {
      console.warn(`Could not check legacy state: ${error.message}`);
    }
    console.log('Sessions stored in Upstash Redis.');
  } else {
    loadFromFile();
  }
  app.listen(PORT, () => {
    console.log(`GameRound API listening on http://localhost:${PORT}`);
  });
}

start();
