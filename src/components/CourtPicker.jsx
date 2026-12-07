const PLAYERS_PER_GAME = 4;

const optionBase =
  'min-w-9 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-accent)] disabled:opacity-40';
const optionOff =
  'border-line-strong bg-surface-2 text-muted hover:border-line-bright hover:text-strong';
const optionOn = 'border-accent bg-accent-wash text-accent-strong';

export default function CourtPicker({
  players,
  courts,
  courtLimit,
  busy,
  onChange,
}) {
  const maxCourts = Math.floor(players / PLAYERS_PER_GAME);
  const playing = Math.min(players, courts * PLAYERS_PER_GAME);
  const sittingOut = Math.max(0, players - playing);

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-soft">Courts</span>
        <span className="badge">{courts} in use</span>
      </div>

      <div
        role="group"
        aria-label="Number of courts"
        className="mt-2 flex flex-wrap gap-1.5"
      >
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={busy}
          aria-pressed={courtLimit === null}
          className={`${optionBase} ${
            courtLimit === null ? optionOn : optionOff
          }`}
        >
          Auto
        </button>
        {Array.from({ length: maxCourts }, (_, index) => index + 1).map(
          (count) => (
            <button
              key={count}
              type="button"
              onClick={() => onChange(count)}
              disabled={busy}
              aria-pressed={courtLimit === count}
              aria-label={`${count} ${count === 1 ? 'court' : 'courts'}`}
              className={`${optionBase} ${
                courtLimit === count ? optionOn : optionOff
              }`}
            >
              {count}
            </button>
          ),
        )}
      </div>

      <p className="mt-2 text-[10px] leading-relaxed text-faint">
        {maxCourts === 0
          ? `${PLAYERS_PER_GAME} players fill one court.`
          : `${players} players · ${playing} playing, ${sittingOut} sitting out per round.`}
      </p>
    </div>
  );
}
