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
 * players gains one game). Used to predict the next round's rotation while
 * the current round is still in play — the next round can't be generated
 * until those games are decided anyway.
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
 * Deterministic rotation order for the upcoming round: fewest projected
 * games first, ties broken by rotating each tied group by the upcoming
 * round number so tied players take turns sitting out. Exposed in the view
 * as `queue`, so the waiting list always matches the round the matchmaker
 * will actually build.
 */
function rotationOrder(players, rounds) {
  const stats = projectedStats(players, rounds);
  const buckets = new Map();
  for (const player of players) {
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
 * Build the next round. Selection follows rotationOrder — fewest projected
 * games first with tied players rotated round by round — so the waiting list
 * shown in the UI is exactly the lineup that gets built. Sides are then
 * split within each court by win/loss balance and pairing history.
 */
export function createRound(state) {
  const perGame = state.playersPerGame;
  const gamesCount = effectiveCourts(
    state.players,
    perGame,
    state.courtLimit,
  );
  const stats = computeStats(state.players, state.rounds);
  const history = buildPairHistory(state.rounds);

  const ordered = rotationOrder(state.players, state.rounds);

  const slots = gamesCount * perGame;
  const playing = ordered.slice(0, slots);
  const sittingOut = ordered.slice(slots).map((player) => player.id);

  const games = [];
  for (let i = 0; i < gamesCount; i += 1) {
    const ids = playing
      .slice(i * perGame, (i + 1) * perGame)
      .map((player) => player.id);
    const { teamA, teamB } = splitTeams(ids, stats, history);
    games.push({ id: randomUUID(), teamA, teamB, winner: null });
  }

  return {
    id: randomUUID(),
    number: state.rounds.length + 1,
    games,
    sittingOut,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Build a round from a host-chosen lineup. Each game is `{ teamA, teamB }`
 * with `playersPerGame / 2` player IDs per team. A player may appear at most
 * once per round; anyone left out sits the round. Returns `{ error }` for an
 * invalid lineup, otherwise `{ round }`.
 */
export function buildManualRound(state, games) {
  const perTeam = state.playersPerGame / 2;
  const known = new Set(state.players.map((player) => player.id));
  const used = new Set();
  const built = [];

  if (!Array.isArray(games) || games.length === 0) {
    return { error: 'Pick at least one court.' };
  }

  for (const [index, game] of games.entries()) {
    const teamA = Array.isArray(game?.teamA) ? game.teamA : [];
    const teamB = Array.isArray(game?.teamB) ? game.teamB : [];
    const ids = [...teamA, ...teamB];

    if (teamA.length !== perTeam || teamB.length !== perTeam) {
      return {
        error: `Court ${index + 1} needs ${perTeam} players per team.`,
      };
    }
    if (ids.some((id) => typeof id !== 'string' || !known.has(id))) {
      return { error: `Court ${index + 1} has an unknown player.` };
    }
    if (new Set(ids).size !== ids.length) {
      return { error: `Court ${index + 1} lists the same player twice.` };
    }
    if (ids.some((id) => used.has(id))) {
      return { error: 'A player can only play on one court per round.' };
    }

    ids.forEach((id) => used.add(id));
    built.push({
      id: randomUUID(),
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
        .filter((player) => !used.has(player.id))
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
    games: (round.games ?? []).map((game) => ({
      id: game.id,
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

  const lastRound = rounds.at(-1) ?? null;
  const minGames = players.length
    ? Math.min(...players.map((player) => player.games))
    : 0;
  const maxGames = players.length
    ? Math.max(...players.map((player) => player.games))
    : 0;
  const totalGames = rounds.reduce((sum, round) => sum + round.games.length, 0);
  const completedGames = rounds.reduce(
    (sum, round) =>
      sum + round.games.filter((game) => game.winner !== null).length,
    0,
  );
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
    queue: rotationOrder(state.players, state.rounds).map(
      (player) => player.id,
    ),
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
      (!lastRound || lastRound.completed),
    canUndoRound:
      Boolean(lastRound) && lastRound.games.every((game) => !game.winner),
  };
}
