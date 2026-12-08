import { useEffect, useMemo, useState } from 'react';
import {
  Loader2,
  Plus,
  Swords,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';

const blankGame = (court) => ({ court, teamA: ['', ''], teamB: ['', ''] });

/**
 * Host-only editor for starting games on the open courts by hand: choose who
 * plays and who partners with whom. Players already on court are unavailable,
 * duplicate picks are blocked, and everyone left out waits for a later court.
 */
export default function ManualRoundDialog({ state, busy, onCancel, onStart }) {
  const freeCourts = useMemo(
    () =>
      (state.courtsState ?? [])
        .filter((entry) => !entry.inPlay)
        .map((entry) => entry.court),
    [state.courtsState],
  );
  const playersById = useMemo(
    () => new Map(state.players.map((player) => [player.id, player])),
    [state.players],
  );

  // The server queue already excludes players on court and is ordered by
  // fewest games first, so it doubles as the available-player list.
  const availablePlayers = useMemo(
    () =>
      (state.queue ?? [])
        .map((id) => playersById.get(id))
        .filter(Boolean),
    [state.queue, playersById],
  );

  const initialGames = () => {
    const perGame = state.playersPerGame ?? 4;
    const fillable = Math.max(
      1,
      Math.min(freeCourts.length, Math.floor(availablePlayers.length / perGame)),
    );
    return freeCourts.slice(0, fillable).map(blankGame);
  };

  const [games, setGames] = useState(initialGames);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onCancel]);

  const usedIds = new Set();
  for (const game of games) {
    for (const id of [...game.teamA, ...game.teamB]) {
      if (id) usedIds.add(id);
    }
  }

  const setSlot = (gameIndex, team, slotIndex, value) => {
    setGames((current) =>
      current.map((game, index) => {
        if (index !== gameIndex) return game;
        const nextTeam = [...game[team]];
        nextTeam[slotIndex] = value;
        return { ...game, [team]: nextTeam };
      }),
    );
  };

  const remainingCourts = freeCourts.filter(
    (court) => !games.some((game) => game.court === court),
  );
  const addCourt = () => {
    if (remainingCourts.length === 0) return;
    setGames((current) => [...current, blankGame(remainingCourts[0])]);
  };

  const removeCourt = (index) =>
    setGames((current) =>
      current.length <= 1
        ? current
        : current.filter((_, gameIndex) => gameIndex !== index),
    );

  const allFilled = games.every((game) =>
    [...game.teamA, ...game.teamB].every(Boolean),
  );
  const canStart = allFilled && games.length > 0;
  const leftOut = availablePlayers.filter(
    (player) => !usedIds.has(player.id),
  );

  const handleStart = () => {
    if (!canStart || busy) return;
    onStart(
      games.map((game) => ({
        court: game.court,
        teamA: game.teamA,
        teamB: game.teamB,
      })),
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-round-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div className="animate-rise flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-dialog shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line-faint px-4 py-4 sm:px-5">
          <div className="flex gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-wash text-accent">
              <Users size={18} aria-hidden="true" />
            </span>
            <div>
              <h2
                id="manual-round-title"
                className="font-display text-lg font-semibold"
              >
                Build games manually
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                Pick who plays and who partners up on the open courts. Everyone
                left out waits for a later rotation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close"
            className="icon-btn shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          <div className="space-y-4">
            {games.map((game, gameIndex) => (
              <section
                key={game.court}
                className="rounded-xl border border-line-faint bg-surface-0 p-3.5 sm:p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-faint">
                    Court {game.court}
                  </p>
                  {games.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeCourt(gameIndex)}
                      disabled={busy}
                      className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[10px] font-medium text-faint transition hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--line-bright)] disabled:opacity-40"
                    >
                      <Trash2 size={11} aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {['teamA', 'teamB'].map((team) => {
                    const label = team === 'teamA' ? 'Team A' : 'Team B';
                    return (
                      <div
                        key={team}
                        className="rounded-xl border border-line-soft bg-surface-1 p-2.5"
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">
                          {label}
                        </p>
                        <div className="mt-2 space-y-1.5">
                          {game[team].map((value, slotIndex) => {
                            const options = availablePlayers.filter(
                              (player) =>
                                !usedIds.has(player.id) || player.id === value,
                            );
                            return (
                              <select
                                key={slotIndex}
                                value={value}
                                disabled={busy}
                                onChange={(event) =>
                                  setSlot(
                                    gameIndex,
                                    team,
                                    slotIndex,
                                    event.target.value,
                                  )
                                }
                                aria-label={`Court ${game.court} ${label} player ${slotIndex + 1}`}
                                className={`input py-2 text-[13px] ${
                                  value ? 'text-strong' : 'text-faint'
                                }`}
                              >
                                <option value="">Select player…</option>
                                {options.map((player) => (
                                  <option key={player.id} value={player.id}>
                                    {player.name}
                                  </option>
                                ))}
                              </select>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addCourt}
              disabled={busy || remainingCourts.length === 0}
              className="btn-ghost px-3 py-2 text-xs"
            >
              <Plus size={14} aria-hidden="true" />
              Add court
            </button>
            <span className="text-[11px] text-faint">
              {games.length} of {freeCourts.length} open{' '}
              {freeCourts.length === 1 ? 'court' : 'courts'}
            </span>
          </div>

          <div className="mt-4 rounded-xl border border-line-soft bg-surface-0 px-4 py-3">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
              <UserMinus size={12} aria-hidden="true" />
              Left out
            </p>
            {leftOut.length === 0 ? (
              <p className="mt-1 text-[12px] text-muted">
                Nobody — every waiting player is picked.
              </p>
            ) : (
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                {leftOut.map((player) => player.name).join(', ')}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line-faint px-4 py-4 sm:px-5">
          <span className="text-[11px] text-faint">
            {usedIds.size}/{availablePlayers.length} waiting players picked
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-ghost"
              onClick={onCancel}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleStart}
              disabled={busy || !canStart}
              title={
                canStart ? undefined : 'Fill every team slot to start the games'
              }
            >
              {busy ? (
                <Loader2
                  size={15}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Swords size={15} aria-hidden="true" />
              )}
              Start {games.length === 1 ? 'game' : `${games.length} games`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
