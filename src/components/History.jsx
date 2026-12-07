import { ChevronDown } from 'lucide-react';
import { teamNames } from '../lib/format.js';

export default function History({ rounds, playerById }) {
  if (rounds.length === 0) return null;

  return (
    <section className="panel p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold">Past rounds</h2>
          <p className="mt-0.5 text-[11px] text-faint">
            Every game is saved with its result
          </p>
        </div>
        <span className="badge">
          {rounds.length} {rounds.length === 1 ? 'round' : 'rounds'}
        </span>
      </div>

      <div className="mt-2 divide-y divide-[var(--line-soft)]">
        {[...rounds].reverse().map((round) => {
          const recorded = round.games.filter(
            (game) => game.winner !== null,
          ).length;
          return (
            <details key={round.id} className="group py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--line-bright)] [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 font-mono text-[11px] tabular-nums text-muted">
                    {round.number}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium text-body">
                      Round {round.number}
                    </span>
                    <span className="block text-[10px] text-faint">
                      {round.games.length}{' '}
                      {round.games.length === 1 ? 'game' : 'games'} ·{' '}
                      {recorded} recorded
                    </span>
                  </span>
                </span>
                <ChevronDown
                  size={15}
                  className="shrink-0 text-ghost transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>

              <div className="mt-2 space-y-1.5 pl-9 pr-1 sm:pl-11">
                {round.games.map((game, index) => {
                  const winners =
                    game.winner === 'A'
                      ? game.teamA
                      : game.winner === 'B'
                        ? game.teamB
                        : null;
                  const losers =
                    game.winner === 'A'
                      ? game.teamB
                      : game.winner === 'B'
                        ? game.teamA
                        : null;
                  return (
                    <p
                      key={game.id}
                      className="text-[11px] leading-relaxed text-muted"
                    >
                      <span className="text-ghost">Court {index + 1}:</span>{' '}
                      {winners ? (
                        <>
                          <span className="font-medium text-body">
                            {teamNames(winners, playerById)}
                          </span>{' '}
                          beat{' '}
                          <span>{teamNames(losers, playerById)}</span>
                        </>
                      ) : (
                        'No result recorded'
                      )}
                    </p>
                  );
                })}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
