import { ArrowRight, Crown, Swords, Trophy } from 'lucide-react';
import { initials } from '../lib/format.js';

/**
 * Final standings of the previous game session, shown after the host ends
 * the session and until the next one starts. Top player(s) are decided by
 * wins; ties are co-champions.
 */
export default function Results({ lastResult, onBack }) {
  const { standings, maxWins, totalGames, rounds, history } = lastResult;
  const hasDecided = standings.some(
    (player) => player.wins + player.losses > 0,
  );
  const champions = hasDecided
    ? standings.filter((player) => player.wins === maxWins)
    : [];

  // Every game the champion played, in chronological order, with the result
  // from their point of view.
  const gamesOf = (champion) => {
    const entries = [];
    for (const round of history ?? []) {
      for (const game of round.games ?? []) {
        let teammates;
        let opponents;
        let won = null;
        if (game.teamA.includes(champion.name)) {
          teammates = game.teamA.filter((name) => name !== champion.name);
          opponents = game.teamB;
          if (game.winner) won = game.winner === 'A';
        } else if (game.teamB.includes(champion.name)) {
          teammates = game.teamB.filter((name) => name !== champion.name);
          opponents = game.teamA;
          if (game.winner) won = game.winner === 'B';
        } else {
          continue;
        }
        entries.push({
          key: `${round.number}-${game.court}`,
          round: round.number,
          court: game.court,
          teammates: teammates.join(' + ') || '—',
          opponents: opponents.join(' + '),
          won,
        });
      }
    }
    return entries;
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
      <section className="mb-8 max-w-2xl">
        <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
          <Trophy size={12} aria-hidden="true" />
          Session results
        </p>
        <h1 className="mt-3 font-display text-[2.05rem] font-semibold leading-[1.06] tracking-tight sm:text-4xl md:text-5xl">
          That&apos;s a wrap.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          {rounds} {rounds === 1 ? 'round' : 'rounds'} · {totalGames}{' '}
          {totalGames === 1 ? 'game' : 'games'} · {standings.length}{' '}
          {standings.length === 1 ? 'player' : 'players'}
        </p>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line-faint px-4 py-4 sm:px-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <Crown size={16} className="text-accent" aria-hidden="true" />
                {champions.length > 1 ? 'Co-champions' : 'Top player'}
              </h2>
              {hasDecided && <span className="badge-lime">By wins</span>}
            </div>
            {hasDecided ? (
              <div className="space-y-2 p-4 sm:p-5">
                {champions.map((player) => (
                  <div
                    key={player.id}
                    className="flex items-center gap-3 rounded-xl border border-accent-soft bg-accent-wash-soft px-4 py-3"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-accent-soft bg-accent-wash text-[11px] font-semibold uppercase text-accent-strong">
                      {initials(player.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-semibold text-strong">
                        {player.name}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                        {player.wins} {player.wins === 1 ? 'win' : 'wins'} ·{' '}
                        {player.games} {player.games === 1 ? 'game' : 'games'}{' '}
                        · {Math.round(player.winRate * 100)}% win rate
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="p-4 text-[13px] leading-relaxed text-muted sm:p-5">
                No results were recorded this session — every game was left
                undecided.
              </p>
            )}
          </section>

          {hasDecided && (
            <section className="panel overflow-hidden">
              <div className="border-b border-line-faint px-4 py-4 sm:px-5">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                  <Swords size={15} className="text-faint" aria-hidden="true" />
                  Game history
                </h2>
                <p className="mt-0.5 text-[11px] text-faint">
                  Every game of the top player
                </p>
              </div>

              {champions.map((champion) => (
                <div key={champion.id}>
                  {champions.length > 1 && (
                    <p className="border-b border-line-soft bg-surface-0 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint sm:px-5">
                      {champion.name}
                    </p>
                  )}
                  <ul className="divide-y divide-line-soft">
                    {gamesOf(champion).map((entry) => (
                      <li
                        key={entry.key}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-strong">
                            Round {entry.round} · Court {entry.court}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] leading-relaxed text-muted">
                            with {entry.teammates} vs {entry.opponents}
                          </p>
                        </div>
                        {entry.won === null ? (
                          <span className="badge">No result</span>
                        ) : (
                          <span
                            className={entry.won ? 'badge-lime' : 'badge'}
                          >
                            {entry.won ? 'Win' : 'Loss'}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}
        </div>

        <section className="panel overflow-hidden">
          <div className="border-b border-line-faint px-4 py-4 sm:px-5">
            <h2 className="font-display text-lg font-semibold">
              Final standings
            </h2>
            <p className="mt-0.5 text-[11px] text-faint">
              Sorted by wins, then win rate
            </p>
          </div>

          <div className="grid grid-cols-[2rem_1fr_2.75rem_3rem_3rem] items-center gap-2 px-4 pb-2 pt-3 text-[10px] font-medium uppercase tracking-[0.12em] text-ghost sm:px-5">
            <span className="text-right">#</span>
            <span>Player</span>
            <span className="text-right">GP</span>
            <span className="text-right">W–L</span>
            <span className="text-right">Win%</span>
          </div>

          <ul className="divide-y divide-line-soft">
            {standings.map((player, index) => {
              const isChampion =
                hasDecided && player.wins === maxWins && maxWins > 0;
              return (
                <li
                  key={player.id}
                  className={`grid grid-cols-[2rem_1fr_2.75rem_3rem_3rem] items-center gap-2 px-4 py-2.5 sm:px-5 ${
                    isChampion ? 'bg-accent-wash-soft' : ''
                  }`}
                >
                  <span className="text-right font-mono text-[11px] tabular-nums text-ghost">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line-faint bg-surface-4 text-[10px] font-semibold uppercase text-muted">
                      {initials(player.name)}
                    </span>
                    <span className="truncate text-[13px] font-medium text-strong">
                      {player.name}
                    </span>
                    {isChampion && (
                      <Crown
                        size={12}
                        className="shrink-0 text-accent"
                        aria-label="Top player"
                      />
                    )}
                  </span>
                  <span className="text-right font-mono text-[11px] tabular-nums text-body">
                    {player.games}
                  </span>
                  <span className="text-right font-mono text-[11px] tabular-nums text-muted">
                    {player.wins}–{player.losses}
                  </span>
                  <span
                    className={`text-right font-mono text-[11px] tabular-nums ${
                      player.winRate !== null && player.winRate >= 0.5
                        ? 'text-accent'
                        : 'text-muted'
                    }`}
                  >
                    {player.winRate === null
                      ? '—'
                      : `${Math.round(player.winRate * 100)}%`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="mt-8 flex justify-center">
        <button type="button" onClick={onBack} className="btn-primary">
          Back to lobby
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}
