import { useState } from 'react';
import { Plus, Trophy } from 'lucide-react';
import { initials } from '../lib/format.js';

export default function Standings({
  players,
  minGames,
  currentRound,
  busy,
  readOnly,
  onAddPlayer,
}) {
  const [name, setName] = useState('');
  const sorted = [...players].sort(
    (a, b) =>
      a.games - b.games ||
      b.wins - a.wins ||
      a.name.localeCompare(b.name),
  );

  const roundInPlay = Boolean(currentRound && !currentRound.completed);
  const playingIds = new Set(
    (currentRound?.games ?? []).flatMap((game) => [
      ...game.teamA,
      ...game.teamB,
    ]),
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    const value = name.trim();
    if (!value) return;
    const ok = await onAddPlayer(value);
    if (ok) setName('');
  };

  return (
    <section className="panel p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold">Standings</h2>
          <p className="mt-0.5 text-[11px] text-faint">
            Rotation order · fewest games first
          </p>
        </div>
        <Trophy size={16} className="mt-1 text-ghost" aria-hidden="true" />
      </div>

      <div className="mt-4">
        <div className="grid grid-cols-[1fr_2rem_2.75rem_2.75rem] gap-1.5 px-2 pb-2 text-[10px] font-medium uppercase tracking-[0.12em] text-ghost">
          <span>Player</span>
          <span className="text-right">GP</span>
          <span className="text-right">W–L</span>
          <span className="text-right">Win%</span>
        </div>

        <div className="space-y-1">
          {sorted.map((player) => {
            const playing = playingIds.has(player.id);
            const firstInLine =
              player.games === minGames && !(roundInPlay && playing);
            return (
              <div
                key={player.id}
                className={`grid grid-cols-[1fr_2rem_2.75rem_2.75rem] items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm ${
                  firstInLine ? 'bg-accent-wash' : 'bg-surface-0'
                }`}
                title={
                  firstInLine
                    ? 'Fewest games played — first in line'
                    : undefined
                }
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line-faint bg-surface-4 text-[10px] font-semibold uppercase text-muted">
                    {initials(player.name)}
                  </span>
                  <span className="min-w-0 truncate break-all text-[13px] font-medium text-strong">
                    {player.name}
                  </span>
                  {playing && (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-live-dot"
                      title="Playing now"
                    />
                  )}
                </div>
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
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-[10px] leading-relaxed text-ghost">
        GP counts only games with a recorded result. Win% only counts decided
        games.
      </p>

      {readOnly ? (
        <p className="mt-4 border-t border-line-soft pt-3.5 text-[11px] leading-relaxed text-ghost">
          Late arrivals are added by the host.
        </p>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-4 border-t border-line-soft pt-3.5"
        >
          <label
            htmlFor="late-player"
            className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint"
          >
            Late arrival?
          </label>
          <div className="mt-1.5 flex gap-1.5">
            <input
              id="late-player"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={40}
              placeholder="Add a player…"
              className="input px-2.5 py-1.5 text-xs"
              disabled={busy}
            />
            <button
              type="submit"
              className="btn-ghost shrink-0 px-2.5 py-1.5"
              disabled={busy || !name.trim()}
              aria-label="Add player"
            >
              <Plus size={14} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1.5 text-[10px] text-ghost">
            They&apos;ll get priority until they catch up.
          </p>
        </form>
      )}
    </section>
  );
}
