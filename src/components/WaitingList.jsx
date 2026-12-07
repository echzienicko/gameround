import { Hourglass } from 'lucide-react';
import { initials } from '../lib/format.js';

/**
 * The exact lineup for the next round, in the same order the matchmaker
 * will use. Players tied on games are rotated round by round, so this list
 * is a prediction the server actually keeps.
 */
export default function WaitingList({ state }) {
  const perGame = state.playersPerGame;
  const courts = state.gamesPerRound;
  const slots = courts * perGame;

  const playersById = new Map(state.players.map((player) => [player.id, player]));
  const lastRound = state.rounds.at(-1) ?? null;
  const roundInPlay = Boolean(lastRound && !lastRound.completed);
  const onCourt = new Set(
    roundInPlay
      ? (lastRound.games ?? []).flatMap((game) => [
          ...game.teamA,
          ...game.teamB,
        ])
      : [],
  );

  const queue = (state.queue ?? [])
    .map((id) => playersById.get(id))
    .filter(Boolean);
  const upNext = queue.slice(0, slots);
  const sittingNext = queue.slice(slots);

  if (upNext.length === 0) return null;

  const courtGroups = [];
  for (let i = 0; i < upNext.length; i += perGame) {
    courtGroups.push(upNext.slice(i, i + perGame));
  }

  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line-faint px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <Hourglass size={15} className="text-faint" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold">Waiting list</h2>
        </div>
        <span className="badge-lime">
          {roundInPlay ? 'Up next' : 'Next round'}
        </span>
      </div>

      {courtGroups.map((group, courtIndex) => (
        <div key={courtIndex}>
          {courts > 1 && (
            <p className="border-b border-line-soft bg-surface-0 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint sm:px-5">
              Court {courtIndex + 1}
            </p>
          )}
          <ul
            className={
              courtIndex > 0
                ? 'divide-y divide-line-soft'
                : 'divide-y divide-line-soft'
            }
          >
            {group.map((player, index) => {
              const playing = onCourt.has(player.id);
              const number = courtIndex * perGame + index + 1;
              return (
                <li
                  key={player.id}
                  className="flex items-center gap-3 px-4 py-2.5 sm:px-5"
                >
                  <span className="w-6 shrink-0 text-right font-mono text-[11px] tabular-nums text-ghost">
                    {String(number).padStart(2, '0')}
                  </span>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line-faint bg-surface-4 text-[10px] font-semibold uppercase text-muted">
                    {initials(player.name)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-strong">
                    {player.name}
                  </span>
                  {playing && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent-soft bg-accent-wash-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-accent-soft">
                      <span
                        className="h-1 w-1 rounded-full bg-live-dot"
                        aria-hidden="true"
                      />
                      On court
                    </span>
                  )}
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
                    {player.games} gp
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {sittingNext.length > 0 && (
        <div className="border-t border-line-soft bg-surface-0 px-4 py-3 sm:px-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
            Sitting out next
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            {sittingNext.map((player) => player.name).join(', ')}
          </p>
        </div>
      )}
    </section>
  );
}
