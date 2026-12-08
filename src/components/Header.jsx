import { useEffect, useState } from 'react';
import { Check, Link2, LogOut, Swords } from 'lucide-react';
import ThemeToggle from './ThemeToggle.jsx';

export default function Header({ started, role, onEndSession, onCopyLink }) {
  const [copied, setCopied] = useState(false);
  const isHost = role === 'host';

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    if (!onCopyLink) return;
    const ok = await onCopyLink();
    if (ok) setCopied(true);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line-faint bg-header pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand text-brand-fg shadow-[0_0_28px_var(--brand-glow)]">
            <Swords size={18} strokeWidth={2.5} aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="truncate font-display text-base font-semibold tracking-tight sm:text-lg">
              GameRound
            </p>
            <p className="hidden text-[11px] text-faint sm:block">
              Fair pickup rotation
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${
              isHost
                ? 'border-accent-soft bg-accent-wash-soft text-accent-soft'
                : 'border-line-strong bg-surface-2 text-muted'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isHost ? 'bg-live-dot' : 'bg-dot'
              }`}
            />
            {isHost ? 'Host' : 'Guest'}
          </span>

          {isHost && (
            <button
              type="button"
              onClick={copy}
              title="Copy the join link"
              className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-muted transition hover:bg-surface-4 hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--line-bright)] sm:min-h-0 sm:min-w-0"
            >
              {copied ? (
                <Check size={14} className="text-accent" aria-hidden="true" />
              ) : (
                <Link2 size={14} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {copied ? 'Copied' : 'Copy link'}
              </span>
            </button>
          )}

          <ThemeToggle />

          {isHost && started && (
            <button
              type="button"
              onClick={onEndSession}
              className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-muted transition hover:bg-surface-4 hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--line-bright)] sm:min-h-0 sm:min-w-0"
            >
              <LogOut size={14} aria-hidden="true" />
              <span className="hidden sm:inline">End session</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
