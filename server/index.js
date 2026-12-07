import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  buildView,
  createRound,
  PLAYERS_PER_GAME,
} from './matchmaker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataFile = process.env.DATA_FILE
  ? path.resolve(process.env.DATA_FILE)
  : path.join(__dirname, 'data.json');
const PORT = Number(process.env.PORT) || 3001;
const MAX_NAME_LENGTH = 40;
const MAX_COURTS = 12;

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

let state;

function load() {
  try {
    state = normalize(JSON.parse(fs.readFileSync(dataFile, 'utf8')));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`Could not read ${dataFile}: ${error.message}`);
    }
    state = freshState();
  }
}

function save() {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  const tempFile = `${dataFile}.${process.pid}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(state, null, 2));
  fs.renameSync(tempFile, dataFile);
}

load();

const app = express();
app.use(express.json({ limit: '100kb' }));

const sendState = (res, status = 200) =>
  res.status(status).json(buildView(state));

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/state', (req, res) => {
  sendState(res);
});

app.post('/api/players', (req, res) => {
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
  save();
  sendState(res, 201);
});

app.delete('/api/players/:id', (req, res) => {
  if (state.started) {
    return res
      .status(409)
      .json({ error: 'End the session before editing the lineup.' });
  }
  const index = state.players.findIndex(
    (player) => player.id === req.params.id,
  );
  if (index === -1) {
    return res.status(404).json({ error: 'Player not found.' });
  }
  state.players.splice(index, 1);
  if (state.courtLimit !== null) {
    const fillable = Math.floor(state.players.length / state.playersPerGame);
    state.courtLimit = Math.max(1, Math.min(state.courtLimit, fillable));
  }
  save();
  sendState(res);
});

app.post('/api/start', (req, res) => {
  if (state.started) {
    return res.status(409).json({ error: 'A session is already running.' });
  }
  if (state.players.length < PLAYERS_PER_GAME) {
    return res.status(400).json({
      error: `Add at least ${PLAYERS_PER_GAME} players to play 2v2.`,
    });
  }

  state.playersPerGame = PLAYERS_PER_GAME;
  state.started = true;
  state.rounds = [];
  save();
  sendState(res);
});

app.patch('/api/settings', (req, res) => {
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
  save();
  sendState(res);
});

app.post('/api/rounds', (req, res) => {
  if (!state.started) {
    return res.status(409).json({ error: 'Start a session first.' });
  }

  const lastRound = state.rounds.at(-1);
  if (
    lastRound &&
    lastRound.games.some((game) => game.winner !== 'A' && game.winner !== 'B')
  ) {
    return res
      .status(409)
      .json({ error: 'Record all results for the current round first.' });
  }
  if (state.players.length < PLAYERS_PER_GAME) {
    return res.status(400).json({
      error: `You need at least ${PLAYERS_PER_GAME} players to build a round.`,
    });
  }

  state.rounds.push(createRound(state));
  save();
  sendState(res, 201);
});

app.delete('/api/rounds/last', (req, res) => {
  const lastRound = state.rounds.at(-1);
  if (!lastRound) {
    return res.status(404).json({ error: 'There is no round to undo.' });
  }
  if (
    lastRound.games.some((game) => game.winner === 'A' || game.winner === 'B')
  ) {
    return res.status(409).json({
      error:
        'Results are already recorded. You can change them, but the round cannot be undone.',
    });
  }
  state.rounds.pop();
  save();
  sendState(res);
});

app.patch('/api/games/:id', (req, res) => {
  const winner = req.body?.winner ?? null;
  if (winner !== null && winner !== 'A' && winner !== 'B') {
    return res
      .status(400)
      .json({ error: 'Winner must be "A", "B", or null.' });
  }

  for (const round of state.rounds) {
    const game = round.games.find((entry) => entry.id === req.params.id);
    if (game) {
      game.winner = winner;
      save();
      return sendState(res);
    }
  }

  return res.status(404).json({ error: 'Game not found.' });
});

app.post('/api/reset', (req, res) => {
  state.rounds = [];
  state.started = false;
  if (req.body?.clearPlayers === true) {
    state.players = [];
  }
  save();
  sendState(res);
});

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
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`GameRound API listening on http://localhost:${PORT}`);
});
