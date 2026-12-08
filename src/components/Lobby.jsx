import { useState } from 'react';
import {
  ArrowRight,
  Info,
  Plus,
  Sparkles,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import CourtPicker from './CourtPicker.jsx';

const PLAYERS_PER_GAME = 4;

export default function Lobby({
  state,
  busy,
  readOnly,
  onAddPlayer,
  onRemovePlayer,
  onStart,
  onClearPlayers,
  onCourtLimitChange,
}) {
  const [name, setName] = useState('');

  const playerCount = state.players.length;
  const courts = state.courts;
  const sittingOut = Math.max(0, playerCount - courts * PLAYERS_PER_GAME);
  const enoughPlayers = playerCount >= PLAYERS_PER_GAME;
  const missing = PLAYERS_PER_GAME - playerCount;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const value = name.trim();
    if (!value) return;
    const ok = await onAddPlayer(value);
    if (ok) setName('');
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <section className="mb-8 max-w-2xl">
        <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
          <Sparkles size={12} aria-hidden="true" />
          Match night, sorted
        </p>
        <h1 className="mt-3 font-display text-[2.05rem] font-semibold leading-[1.06] tracking-tight sm:text-4xl md:text-5xl">
          Add the lineup.
          <br />
          <span className="text-accent">We&apos;ll keep it fair.</span>
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Every game is 2v2 with freshly mixed partners. Each round starts with
          the players who have played the fewest games and rotates who sits
          out. Late arrivals jump the queue until they catch up, and full
          rotations finish perfectly level.
        </p>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line-faint px-4 py-4 sm:px-5">
            <div className="flex items-center gap-2.5">
              <Users size={16} className="text-faint" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">Players</h2>
              <span className="badge">{playerCount}</span>
            </div>
            {playerCount > 0 && !readOnly && (
              <button
                type="button"
                onClick={onClearPlayers}
                disabled={busy}
                className="text-[11px] font-medium text-faint transition hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--line-bright)]"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="p-4 sm:p-5">
            <form onSubmit={handleSubmit} className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <UserRound
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ghost"
                  aria-hidden="true"
                />
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={40}
                  placeholder={
                    readOnly
                      ? 'Only the host can add players'
                      : 'Add a player name…'
                  }
                  aria-label="Player name"
                  className="input pl-10"
                  disabled={busy || readOnly}
                />
              </div>
              <button
                type="submit"
                className="btn-primary shrink-0"
                disabled={busy || readOnly || !name.trim()}
              >
                <Plus size={16} aria-hidden="true" />
                Add
              </button>
            </form>

            {playerCount === 0 ? (
              <div className="mt-5 grid place-items-center rounded-2xl border border-dashed border-line-strong bg-surface-0 px-5 py-10 text-center sm:px-6 sm:py-14">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-surface-3 text-ghost">
                  <Users size={22} aria-hidden="true" />
                </span>
                <p className="mt-4 font-display text-base font-semibold text-body">
                  No players yet
                </p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-faint">
                  Type in every name for tonight. You can add more players
                  between rounds, too — they&apos;ll get priority until they
                  catch up.
                </p>
              </div>
            ) : (
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {state.players.map((player, index) => (
                  <li
                    key={player.id}
                    className="group flex items-center gap-3 rounded-xl border border-line-faint bg-surface-1 py-2 pl-2 pr-2.5"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-4 font-mono text-[11px] tabular-nums text-muted">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-strong">
                      {player.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemovePlayer(player.id)}
                      disabled={busy}
                      aria-label={`Remove ${player.name}`}
                      className={`icon-btn group-hover:opacity-100 ${
                        readOnly ? 'hidden' : 'opacity-60'
                      }`}
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <aside className="space-y-6">
          <section className="panel p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">
                Game format
              </h2>
              <span className="badge">adjustable</span>
            </div>

            <div className="mt-4 flex items-center gap-3.5 rounded-xl border border-accent-soft bg-accent-wash-soft p-3.5">
              <span className="grid h-12 w-14 shrink-0 place-items-center rounded-lg border border-accent-soft bg-accent-wash font-display text-lg font-semibold text-accent-soft">
                2v2
              </span>
              <div>
                <p className="text-sm font-medium text-strong">
                  Four players per court
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-faint">
                  Partners are re-mixed every round.
                </p>
              </div>
            </div>

            <div className="mt-4 border-t border-line-soft pt-4">
              <CourtPicker
                players={playerCount}
                courts={courts}
                courtLimit={state.courtLimit}
                busy={busy || readOnly}
                onChange={onCourtLimitChange}
              />
            </div>

            <div
              className={`mt-4 rounded-xl border px-3.5 py-3 text-[11px] leading-relaxed ${
                enoughPlayers
                  ? 'border-accent-soft bg-accent-wash-soft text-soft'
                  : 'border-line-faint bg-surface-1 text-muted'
              }`}
            >
              {enoughPlayers ? (
                <>
                  <span className="font-semibold text-accent-soft">
                    Ready to go.
                  </span>{' '}
                  {playerCount} players → {courts}{' '}
                  {courts === 1 ? 'court' : 'courts'} per round
                  {sittingOut > 0
                    ? `, ${sittingOut} sitting out each round.`
                    : ', nobody sits out.'}
                </>
              ) : playerCount === 0 ? (
                <>Add players to unlock the session.</>
              ) : (
                <>
                  Add {missing} more {missing === 1 ? 'player' : 'players'} to
                  run 2v2.
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onStart()}
              disabled={busy || readOnly || !enoughPlayers}
              className="btn-primary mt-4 w-full"
              title={readOnly ? 'Only the host can start the session' : undefined}
            >
              Start session
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </section>

          <section className="panel p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold">
              <Info size={14} className="text-faint" aria-hidden="true" />
              How matching works
            </h2>
            <ol className="mt-4 space-y-3 text-xs leading-relaxed text-muted">
              <li className="flex gap-3">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-line-strong bg-surface-2 font-mono text-[10px] text-accent">
                  1
                </span>
                <span>
                  <span className="font-medium text-soft">
                    Fewest games first.
                  </span>{' '}
                  The next round starts with whoever has played the least.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-line-strong bg-surface-2 font-mono text-[10px] text-accent">
                  2
                </span>
                <span>
                  <span className="font-medium text-soft">
                    Mixed teams.
                  </span>{' '}
                  Partners are shuffled every round and sides are balanced by
                  win/loss record. Repeat teammates are avoided.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-line-strong bg-surface-2 font-mono text-[10px] text-accent">
                  3
                </span>
                <span>
                  <span className="font-medium text-soft">
                    Equal games.
                  </span>{' '}
                  Sit-outs rotate automatically, and late arrivals jump the
                  queue until they catch up.
                </span>
              </li>
            </ol>
          </section>
        </aside>
      </div>
    </main>
  );
}
