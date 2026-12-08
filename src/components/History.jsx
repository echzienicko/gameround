import { Swords } from 'lucide-react';
import { teamNames } from '../lib/format.js';

/** Finished games, newest first — independent courts share one history. */
export default function History({ games, playerById }) {
  if (!games || games.length === 0) return null;

  const sorted = [...games].reverse();

  return (
    <section className="panel p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Swords size={15} className="text-faint" aria-hidden="true" />
            Game history
          </h2>
          <p className="mt-0.5 text-[11px] text-faint">
            Every finished game, saved with its result
          </p>
        </div>
        <span className="badge">
          {games.length} {games.length === 1 ? 'game' : 'games'}
        </span>
      </div>

      <div className="mt-3 divide-y divide-[var(--line-soft)]">
        {sorted.map((game) => {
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
            <div key={game.id} className="flex items-start gap-3 py-2.5">
              <span className="grid h-7 min-w-7 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 px-1 font-mono text-[10px] tabular-nums text-muted">
                C{game.court}
              </span>
              <p className="min-w-0 text-[12px] leading-relaxed text-muted">
                {winners ? (
                  <>
                    <span className="font-medium text-body">
                      {teamNames(winners, playerById)}
                    </span>{' '}
                    beat <span>{teamNames(losers, playerById)}</span>
                  </>
                ) : (
                  'No result recorded'
                )}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
