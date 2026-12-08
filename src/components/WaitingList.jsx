import { Hourglass } from 'lucide-react';
import { initials } from '../lib/format.js';

/**
 * Who is next onto an open court. The server's queue already excludes players
 * currently on court and follows the matchmaker's rotation order (fewest
 * games first, tied players take turns). When every court is busy the whole
 * queue is just "waiting"; when courts are open, the head of the queue is
 * grouped into the games that can start next.
 */
export default function WaitingList({ state }) {
  const perGame = state.playersPerGame;
  const playersById = new Map(
    state.players.map((player) => [player.id, player]),
  );
  const queue = (state.queue ?? [])
    .map((id) => playersById.get(id))
    .filter(Boolean);
  const freeCourts = (state.courtsState ?? []).filter(
    (entry) => !entry.inPlay && entry.court <= (state.courts ?? entry.court),
  );
  const slots = freeCourts.length * perGame;
  const upNext = queue.slice(0, slots);
  const rest = queue.slice(slots);
  const shortfall = Math.max(0, slots - queue.length);

  if (queue.length === 0) {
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
    courtGroups.push({
      court: freeCourts[courtGroups.length]?.court ?? courtGroups.length + 1,
      players: upNext.slice(i, i + perGame),
    });
  }

  const renderPlayer = (player, index) => (
    <li key={player.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
      <span className="w-6 shrink-0 text-right font-mono text-[11px] tabular-nums text-ghost">
        {String(index + 1).padStart(2, '0')}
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

  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line-faint px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <Hourglass size={15} className="text-faint" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold">Waiting list</h2>
        </div>
        <span className="badge-lime">
          {freeCourts.length > 0 ? 'Up next' : 'Waiting'}
        </span>
      </div>

      {freeCourts.length > 0 ? (
        <>
          {courtGroups.map((group, courtIndex) => (
            <div key={group.court}>
              {freeCourts.length > 1 && (
                <p className="border-b border-line-soft bg-surface-0 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint sm:px-5">
                  Court {group.court}
                </p>
              )}
              <ul className="divide-y divide-line-soft">
                {group.players.map((player, index) =>
                  renderPlayer(player, courtIndex * perGame + index),
                )}
              </ul>
            </div>
          ))}

          {shortfall > 0 && (
            <p className="border-t border-line-soft bg-surface-0 px-4 py-2.5 text-[11px] leading-relaxed text-faint sm:px-5">
              An open court needs {shortfall} more{' '}
              {shortfall === 1 ? 'player' : 'players'} to start.
            </p>
          )}

          {rest.length > 0 && (
            <div className="border-t border-line-soft bg-surface-0 px-4 py-3 sm:px-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
                Then waiting
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                {rest.map((player) => player.name).join(', ')}
              </p>
            </div>
          )}
        </>
      ) : (
        <ul className="divide-y divide-line-soft">
          {queue.map((player, index) => renderPlayer(player, index))}
        </ul>
      )}
    </section>
  );
}
