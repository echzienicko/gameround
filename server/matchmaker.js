import { randomUUID } from 'node:crypto';

/** The app runs a fixed 2v2 format: four players per game. */
export const PLAYERS_PER_GAME = 4;

/** Courts in play, capped by both the configured limit and player count. */
export function effectiveCourts(players, playersPerGame, courtLimit) {
  const maxCourts = Math.floor(players.length / playersPerGame);
  if (!Number.isInteger(courtLimit) || courtLimit < 1) return maxCourts;
  return Math.min(maxCourts, courtLimit);
}

/**
 * Games played counts only games with a recorded result: a game counts for
 * its four players once a winner has been decided. Wins/losses come from the
 * same decided games. Undecided games (a round in progress) contribute
 * nothing, so the rotation and standings only reflect completed games.
 */
export function computeStats(players, rounds) {
  const stats = new Map(
    players.map((player) => [player.id, { games: 0, wins: 0, losses: 0 }]),
  );

  for (const round of rounds) {
    for (const game of round.games ?? []) {
      if (game.winner !== 'A' && game.winner !== 'B') continue;

      for (const id of game.teamA ?? []) {
        const entry = stats.get(id);
        if (entry) entry.games += 1;
      }
      for (const id of game.teamB ?? []) {
        const entry = stats.get(id);
        if (entry) entry.games += 1;
      }

      const winners = game.winner === 'A' ? game.teamA : game.teamB;
      const losers = game.winner === 'A' ? game.teamB : game.teamA;
      for (const id of winners ?? []) {
        const entry = stats.get(id);
        if (entry) entry.wins += 1;
      }
      for (const id of losers ?? []) {
        const entry = stats.get(id);
        if (entry) entry.losses += 1;
      }
    }
  }

  return stats;
}

/**
 * Like computeStats, but assumes every undecided game finishes (each of its
 * players gains one game). Used to order the waiting players while other
 * courts are still mid-game, so a court that finishes early rotates to the
 * players with the fewest projected games.
 */
function projectedStats(players, rounds) {
  const stats = computeStats(players, rounds);
  for (const round of rounds) {
    for (const game of round.games ?? []) {
      if (game.winner === 'A' || game.winner === 'B') continue;
      for (const id of [...(game.teamA ?? []), ...(game.teamB ?? [])]) {
        const entry = stats.get(id);
        if (entry) entry.games += 1;
      }
    }
  }
  return stats;
}

/**
 * Players currently on court: everyone in a game whose result is not recorded
 * yet. With staggered courts, different courts can be at different games at
 * the same time, so this spans all rounds, not just the latest one.
 */
export function activePlayerIds(rounds) {
  const ids = new Set();
  for (const round of rounds) {
    for (const game of round.games ?? []) {
      if (game.winner === 'A' || game.winner === 'B') continue;
      for (const id of game.teamA ?? []) ids.add(id);
      for (const id of game.teamB ?? []) ids.add(id);
    }
  }
  return ids;
}

/** Courts that currently have an undecided game (and so cannot start one). */
export function activeCourtNumbers(rounds) {
  const courts = new Set();
  for (const round of rounds) {
    (round.games ?? []).forEach((game, index) => {
      if (game.winner !== 'A' && game.winner !== 'B') {
        courts.add(game.court ?? index + 1);
      }
    });
  }
  return courts;
}

/**
 * Deterministic rotation order for the upcoming games: fewest projected
 * games first, ties broken by rotating each tied group so tied players take
 * turns. `exclude` removes players who are currently on court. Exposed in the
 * view as `queue`, so the waiting list always matches the players the
 * matchmaker will actually pick next.
 */
function rotationOrder(players, rounds, exclude = new Set()) {
  const stats = projectedStats(players, rounds);
  const buckets = new Map();
  for (const player of players) {
    if (exclude.has(player.id)) continue;
    const games = stats.get(player.id)?.games ?? 0;
    if (!buckets.has(games)) buckets.set(games, []);
    buckets.get(games).push(player);
  }

  const nextNumber = rounds.length + 1;
  return [...buckets.keys()]
    .sort((a, b) => a - b)
    .flatMap((games) => {
      const bucket = [...buckets.get(games)].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      const offset = bucket.length <= 1 ? 0 : nextNumber % bucket.length;
      return [...bucket.slice(offset), ...bucket.slice(0, offset)];
    });
}

function pairKey(a, b) {
  const [first, second] = a < b ? [a, b] : [b, a];
  return `${first}|${second}`;
}

function increment(map, key) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function buildPairHistory(rounds) {
  const teammates = new Map();
  const opponents = new Map();

  for (const round of rounds) {
    for (const game of round.games ?? []) {
      const teamA = game.teamA ?? [];
      const teamB = game.teamB ?? [];

      for (const team of [teamA, teamB]) {
        for (let i = 0; i < team.length; i += 1) {
          for (let j = i + 1; j < team.length; j += 1) {
            increment(teammates, pairKey(team[i], team[j]));
          }
        }
      }

      for (const a of teamA) {
        for (const b of teamB) {
          increment(opponents, pairKey(a, b));
        }
      }
    }
  }

  return { teammates, opponents };
}

/** Every combination of `count` values from `start..n`. */
function combinationsFromRange(n, count, start = 1) {
  const results = [];
  const current = [];

  const walk = (from, remaining) => {
    if (remaining === 0) {
      results.push([...current]);
      return;
    }
    for (let i = from; i <= n - remaining + 1; i += 1) {
      current.push(i);
      walk(i + 1, remaining - 1);
      current.pop();
    }
  };

  walk(start, count);
  return results;
}

/**
 * Split a group into two even teams.
 * Primary objective: balance total wins. Secondary: avoid repeating the same
 * teammates, then avoid repeating the same matchups.
 */
function splitTeams(ids, stats, history) {
  const half = ids.length / 2;
  const winsOf = (id) => stats.get(id)?.wins ?? 0;
  let best = null;

  for (const rest of combinationsFromRange(ids.length - 1, half - 1, 1)) {
    const aIdx = [0, ...rest];
    const aSet = new Set(aIdx);
    const bIdx = [];
    for (let i = 0; i < ids.length; i += 1) {
      if (!aSet.has(i)) bIdx.push(i);
    }

    let winsA = 0;
    for (const i of aIdx) winsA += winsOf(ids[i]);
    let winsB = 0;
    for (const i of bIdx) winsB += winsOf(ids[i]);

    let teammateRepeats = 0;
    let opponentRepeats = 0;

    for (const team of [aIdx, bIdx]) {
      for (let i = 0; i < team.length; i += 1) {
        for (let j = i + 1; j < team.length; j += 1) {
          teammateRepeats +=
            history.teammates.get(pairKey(ids[team[i]], ids[team[j]])) ?? 0;
        }
      }
    }
    for (const a of aIdx) {
      for (const b of bIdx) {
        opponentRepeats +=
          history.opponents.get(pairKey(ids[a], ids[b])) ?? 0;
      }
    }

    const score =
      Math.abs(winsA - winsB) * 1000 +
      teammateRepeats * 8 +
      opponentRepeats +
      Math.random() * 0.5;

    if (!best || score < best.score) {
      best = {
        score,
        teamA: aIdx.map((i) => ids[i]),
        teamB: bIdx.map((i) => ids[i]),
      };
    }
  }

  return best
    ? { teamA: best.teamA, teamB: best.teamB }
    : { teamA: ids.slice(0, half), teamB: ids.slice(half) };
}

/**
 * Build games for free courts. With no `onlyCourts`, every open court that
 * has enough waiting players is filled in one go; with `onlyCourts`, just
 * those courts get a game (this is how one finishing court rotates on its own
 * while the other courts keep playing). Selection follows rotationOrder over
 * players not currently on court, so the waiting list matches the lineup.
 */
export function createRound(state, onlyCourts = null) {
  const perGame = state.playersPerGame;
  const totalCourts = effectiveCourts(
    state.players,
    perGame,
    state.courtLimit,
  );
  const activeCourts = activeCourtNumbers(state.rounds);
  const onCourt = activePlayerIds(state.rounds);

  const freeCourts = [];
  for (let court = 1; court <= totalCourts; court += 1) {
    if (!activeCourts.has(court)) freeCourts.push(court);
  }
  const targets = Array.isArray(onlyCourts)
    ? freeCourts.filter((court) => onlyCourts.includes(court))
    : freeCourts;

  const ordered = rotationOrder(state.players, state.rounds, onCourt);
  const gamesCount = Math.min(
    targets.length,
    Math.floor(ordered.length / perGame),
  );
  if (gamesCount <= 0) return null;

  const stats = computeStats(state.players, state.rounds);
  const history = buildPairHistory(state.rounds);

  const games = [];
  for (let i = 0; i < gamesCount; i += 1) {
    const court = targets[i];
    const ids = ordered
      .slice(i * perGame, (i + 1) * perGame)
      .map((player) => player.id);
    const { teamA, teamB } = splitTeams(ids, stats, history);
    games.push({ id: randomUUID(), court, teamA, teamB, winner: null });
  }

  const picked = new Set(
    games.flatMap((game) => [...game.teamA, ...game.teamB]),
  );
  const sittingOut = ordered
    .filter((player) => !picked.has(player.id))
    .map((player) => player.id);

  return {
    id: randomUUID(),
    number: state.rounds.length + 1,
    games,
    sittingOut,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Build a round from a host-chosen lineup. Each game is
 * `{ court, teamA, teamB }` with `playersPerGame / 2` player IDs per team. A
 * player may appear at most once per round, players currently on court cannot
 * be picked, and each court can only be used once. Anyone left out sits the
 * round. Returns `{ error }` for an invalid lineup, otherwise `{ round }`.
 */
export function buildManualRound(state, games) {
  const perTeam = state.playersPerGame / 2;
  const known = new Set(state.players.map((player) => player.id));
  const onCourt = activePlayerIds(state.rounds);
  const activeCourts = activeCourtNumbers(state.rounds);
  const used = new Set();
  const usedCourts = new Set();
  const built = [];

  if (!Array.isArray(games) || games.length === 0) {
    return { error: 'Pick at least one court.' };
  }

  for (const [index, game] of games.entries()) {
    const court = Number(game?.court);
    const teamA = Array.isArray(game?.teamA) ? game.teamA : [];
    const teamB = Array.isArray(game?.teamB) ? game.teamB : [];
    const ids = [...teamA, ...teamB];

    if (!Number.isInteger(court) || court < 1) {
      return { error: 'Every game needs a valid court.' };
    }
    if (activeCourts.has(court)) {
      return { error: `Court ${court} still has a game in play.` };
    }
    if (usedCourts.has(court)) {
      return { error: `Court ${court} is listed twice.` };
    }
    if (teamA.length !== perTeam || teamB.length !== perTeam) {
      return {
        error: `Court ${court} needs ${perTeam} players per team.`,
      };
    }
    if (ids.some((id) => typeof id !== 'string' || !known.has(id))) {
      return { error: `Court ${court} has an unknown player.` };
    }
    if (new Set(ids).size !== ids.length) {
      return { error: `Court ${court} lists the same player twice.` };
    }
    if (ids.some((id) => used.has(id))) {
      return { error: 'A player can only play on one court per round.' };
    }
    if (ids.some((id) => onCourt.has(id))) {
      return { error: 'A player on court cannot be picked again.' };
    }

    usedCourts.add(court);
    ids.forEach((id) => used.add(id));
    built.push({
      id: randomUUID(),
      court,
      teamA: [...teamA],
      teamB: [...teamB],
      winner: null,
    });
  }

  return {
    round: {
      id: randomUUID(),
      number: state.rounds.length + 1,
      games: built,
      sittingOut: state.players
        .filter((player) => !used.has(player.id) && !onCourt.has(player.id))
        .map((player) => player.id),
      createdAt: new Date().toISOString(),
      manual: true,
    },
  };
}

/**
 * Round-capacity simulation. Greedy selection by fewest games is deterministic
 * at the count level, so this tells us how many more rounds until every player
 * has the same number of games.
 */
function roundsUntilLevel(players, stats, slots) {
  if (players.length === 0 || slots === 0) return null;

  const counts = players
    .map((player) => stats.get(player.id)?.games ?? 0)
    .sort((a, b) => a - b);

  if (counts.every((count) => count === counts[0])) return 0;

  for (let round = 1; round <= 500; round += 1) {
    counts.sort((a, b) => a - b);
    for (let i = 0; i < slots; i += 1) counts[i] += 1;
    if (counts.every((count) => count === counts[0])) return round;
  }

  return null;
}

export function buildView(state) {
  const stats = computeStats(state.players, state.rounds);
  const maxCourts = Math.floor(state.players.length / state.playersPerGame);
  const courts = effectiveCourts(
    state.players,
    state.playersPerGame,
    state.courtLimit,
  );

  const players = state.players.map((player) => {
    const entry = stats.get(player.id);
    const decided = entry.wins + entry.losses;
    return {
      ...player,
      games: entry.games,
      wins: entry.wins,
      losses: entry.losses,
      winRate: decided > 0 ? entry.wins / decided : null,
    };
  });

  const rounds = state.rounds.map((round) => ({
    id: round.id,
    number: round.number,
    createdAt: round.createdAt,
    sittingOut: round.sittingOut ?? [],
    games: (round.games ?? []).map((game, index) => ({
      id: game.id,
      court: game.court ?? index + 1,
      teamA: game.teamA ?? [],
      teamB: game.teamB ?? [],
      winner: game.winner === 'A' || game.winner === 'B' ? game.winner : null,
    })),
    completed:
      (round.games?.length ?? 0) > 0 &&
      round.games.every(
        (game) => game.winner === 'A' || game.winner === 'B',
      ),
  }));

  // Courts rotate independently. A game whose winner is still unrecorded is
  // "in play" and keeps its four players occupied; a decided game frees the
  // court for the next four waiting players, even if other courts are still
  // mid-game.
  const latestByCourt = new Map();
  const history = [];
  for (const round of rounds) {
    for (const game of round.games) {
      latestByCourt.set(game.court, game);
      if (game.winner !== null) {
        history.push({ ...game, round: round.number });
      }
    }
  }

  const playingIds = new Set();
  const activeCourts = new Set();
  for (const round of rounds) {
    for (const game of round.games) {
      if (game.winner !== null) continue;
      activeCourts.add(game.court);
      for (const id of [...game.teamA, ...game.teamB]) playingIds.add(id);
    }
  }

  const ordered = rotationOrder(state.players, state.rounds, playingIds);
  const queue = ordered.map((player) => player.id);

  const courtNumbers = new Set();
  for (let court = 1; court <= courts; court += 1) courtNumbers.add(court);
  for (const court of activeCourts) courtNumbers.add(court);
  const displayCourts = [...courtNumbers].sort((a, b) => a - b);

  const courtsState = displayCourts.map((court) => {
    const game = latestByCourt.get(court) ?? null;
    const inPlay = Boolean(game && game.winner === null);
    return {
      court,
      game,
      inPlay,
      canStart:
        !inPlay &&
        court <= courts &&
        state.started &&
        queue.length >= state.playersPerGame,
      missing: Math.max(0, state.playersPerGame - queue.length),
    };
  });

  const freeCourts = courtsState.filter(
    (entry) => !entry.inPlay && entry.court <= courts,
  ).length;
  const lastRound = rounds.at(-1) ?? null;
  const minGames = players.length
    ? Math.min(...players.map((player) => player.games))
    : 0;
  const maxGames = players.length
    ? Math.max(...players.map((player) => player.games))
    : 0;
  const totalGames = rounds.reduce((sum, round) => sum + round.games.length, 0);
  const completedGames = history.length;
  const roundsUntilBalanced = roundsUntilLevel(
    state.players,
    stats,
    courts * state.playersPerGame,
  );

  return {
    started: state.started,
    playersPerGame: state.playersPerGame,
    courtLimit: state.courtLimit ?? null,
    maxCourts,
    courts,
    players,
    rounds,
    history,
    courtsState,
    playingIds: [...playingIds],
    queue,
    freeCourts,
    minGames,
    maxGames,
    totalGames,
    completedGames,
    gamesPerRound: state.started ? courts : 0,
    balanced: rounds.length > 0 && minGames === maxGames,
    roundsUntilBalanced,
    willLevelAfterNextRound: roundsUntilBalanced === 1,
    canGenerateRound:
      state.started &&
      players.length >= state.playersPerGame &&
      freeCourts > 0 &&
      queue.length >= state.playersPerGame,
    canUndoRound:
      Boolean(lastRound) && lastRound.games.every((game) => !game.winner),
  };
}
