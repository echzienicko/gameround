import { Check, RotateCcw, SkipForward, Trophy } from 'lucide-react';

function TeamPanel({
  label,
  ids,
  playerById,
  isWinner,
  isDecided,
  busy,
  readOnly,
  onPick,
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={busy || readOnly}
      aria-pressed={isWinner}
      title={
        readOnly
          ? undefined
          : isWinner
            ? `Clear the ${label} result`
            : `Mark ${label} as winner`
      }
      className={`w-full rounded-xl border p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-accent)] disabled:opacity-60 sm:p-3 ${
        isWinner
          ? 'border-accent-strong bg-accent-wash-strong shadow-[0_0_24px_-12px_rgba(190,242,100,0.5)]'
          : isDecided
            ? 'border-line-soft bg-surface-0 opacity-45 hover:opacity-75'
            : 'border-line bg-surface-1 hover:border-accent hover:bg-accent-wash-soft'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-faint">
          {label}
        </span>
        {isWinner && (
          <Trophy size={12} className="text-accent" aria-hidden="true" />
        )}
      </span>
      <span className="mt-2 block space-y-1">
        {ids.map((id) => (
          <span
            key={id}
            className={`flex items-center gap-2 text-[13px] font-medium ${
              isWinner ? 'text-strong' : 'text-body'
            }`}
          >
            <span
              className={`h-1 w-1 shrink-0 rounded-full ${
                isWinner ? 'bg-live-dot' : 'bg-dot-soft'
              }`}
            />
            <span className="truncate">
              {playerById.get(id)?.name ?? 'Unknown'}
            </span>
          </span>
        ))}
      </span>
    </button>
  );
}

export default function GameCard({
  game,
  court,
  index,
  playerById,
  busy,
  readOnly,
  onSetWinner,
  onNext,
  canNext = false,
}) {
  const winner = game.winner;
  const decided = winner === 'A' || winner === 'B';
  const courtNumber = court ?? index + 1;

  return (
    <article className="rounded-xl border border-line-faint bg-surface-0 p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-faint">
          Court {courtNumber}
        </span>
        {decided ? (
          <span className="badge-lime">
            <Check size={10} aria-hidden="true" />
            Team {winner} wins
          </span>
        ) : (
          <span className="text-[10px] text-ghost">In play</span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-stretch gap-1.5 sm:gap-2">
        <TeamPanel
          label="Team A"
          ids={game.teamA}
          playerById={playerById}
          isWinner={winner === 'A'}
          isDecided={decided}
          busy={busy}
          readOnly={readOnly}
          onPick={() => onSetWinner(game.id, winner === 'A' ? null : 'A')}
        />
        <div className="grid items-center justify-center px-0.5">
          <span className="font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-ghost">
            vs
          </span>
        </div>
        <TeamPanel
          label="Team B"
          ids={game.teamB}
          playerById={playerById}
          isWinner={winner === 'B'}
          isDecided={decided}
          busy={busy}
          readOnly={readOnly}
          onPick={() => onSetWinner(game.id, winner === 'B' ? null : 'B')}
        />
      </div>

      <div className="mt-3 flex min-h-9 items-center justify-between gap-2 border-t border-line-soft pt-2.5">
        <p className="text-[10px] text-ghost">
          {decided
            ? `Team ${winner} takes the court`
            : readOnly
              ? 'Waiting for the result…'
              : 'Tap a team to set the winner'}
        </p>
        {decided && (
          <div className="flex items-center gap-1.5">
            {onNext && (
              <button
                type="button"
                onClick={onNext}
                disabled={busy || readOnly || !canNext}
                title={
                  canNext
                    ? `Start the next game on court ${courtNumber}`
                    : 'Needs four waiting players'
                }
                className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-accent bg-accent-wash px-2.5 text-[10px] font-semibold text-accent transition hover:bg-accent-wash-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-accent)] disabled:opacity-40"
              >
                <SkipForward size={11} aria-hidden="true" />
                Next game
              </button>
            )}
            <button
              type="button"
              onClick={() => onSetWinner(game.id, null)}
              disabled={busy || readOnly}
              className="inline-flex min-h-9 min-w-12 items-center justify-center gap-1 rounded-lg px-1.5 text-[10px] font-medium text-faint transition hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--line-bright)] disabled:opacity-40"
            >
              <RotateCcw size={10} aria-hidden="true" />
              Undo
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
