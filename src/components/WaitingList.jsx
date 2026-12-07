import { Hourglass } from 'lucide-react';
import { initials } from '../lib/format.js';

/**
 * Who is next on court. The list follows the matchmaker's rotation order
 * (fewest games first, tied players take turns), so it always matches the
 * lineup the server will build. While a round is in play, players currently
 * on court are excluded — the list shows only players waiting.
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

  // While a round is in play, the waiting list only shows players who are
  // not currently on court.
  const waiting = roundInPlay
    ? queue.filter((player) => !onCourt.has(player.id))
    : queue;
  const upNext = waiting.slice(0, slots);
  const sittingNext = waiting.slice(slots);
  const shortfall = roundInPlay ? Math.max(0, slots - waiting.length) : 0;

  if (upNext.length === 0 && sittingNext.length === 0) {
    return (
      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line-faint px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Hourglass size={15} className="text-faint" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold">
              Waiting list
            </h2>
          </div>
          <span className="badge-lime">Up next</span>
        </div>
        <p className="px-4 py-4 text-[12px] leading-relaxed text-muted sm:px-5">
          Everyone is on court — no one waiting.
        </p>
      </section>
    );
  }

  const courtGroups = [];
  for (let i = 0; i < upNext.length; i += perGame) {
    courtGroups.push(upNext.slice(i, i + perGame));
  }
  const showCourtLabels = courts > 1 && shortfall === 0;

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
          {showCourtLabels && (
            <p className="border-b border-line-soft bg-surface-0 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint sm:px-5">
              Court {courtIndex + 1}
            </p>
          )}
          <ul className="divide-y divide-line-soft">
            {group.map((player, index) => {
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
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
                    {player.games} gp
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {shortfall > 0 && (
        <p className="border-t border-line-soft bg-surface-0 px-4 py-2.5 text-[11px] leading-relaxed text-faint sm:px-5">
          The next round also needs{' '}
          {shortfall === 1 ? '1 player' : `${shortfall} players`} from the
          current court.
        </p>
      )}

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
