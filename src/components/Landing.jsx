import { useEffect, useState } from 'react';
import {
  ArrowRight,
  History,
  Link2,
  Loader2,
  Plus,
  Swords,
} from 'lucide-react';
import {
  api,
  getRecentSessions,
  rememberSession,
  saveSessionKey,
} from '../api.js';

export default function Landing() {
  const [joinId, setJoinId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [legacy, setLegacy] = useState(null);
  const [recent, setRecent] = useState(() => getRecentSessions());

  useEffect(() => {
    api
      .legacyStatus()
      .then((status) => setLegacy(Boolean(status.exists)))
      .catch(() => setLegacy(false));
  }, []);

  const go = (id) => {
    window.location.hash = `#/s/${id}`;
  };

  const handleCreate = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await api.createSession();
      saveSessionKey(data.id, data.creatorKey);
      rememberSession(data.id, 'host');
      go(data.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = (event) => {
    event.preventDefault();
    const id = joinId.trim().toUpperCase();
    if (!id) return;
    rememberSession(id, 'guest');
    go(id);
  };

  const handleMigrate = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await api.migrateLegacy();
      saveSessionKey(data.id, data.creatorKey);
      rememberSession(data.id, 'host');
      go(data.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
      <section className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand text-brand-fg shadow-[0_0_40px_var(--brand-glow)]">
          <Swords size={26} strokeWidth={2.5} aria-hidden="true" />
        </span>
        <h1 className="mt-6 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
          Pickup games,
          <br />
          <span className="text-accent">perfectly fair.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Host a session, add the lineup, and GameRound rotates the courts —
          fewest games first, freshly mixed teams, equal playing time. Share
          the join code and everyone else follows along live, read-only.
        </p>
      </section>

      <section className="mx-auto mt-10 grid w-full max-w-3xl items-stretch gap-4 sm:grid-cols-2">
        <div className="panel flex flex-col p-5 sm:p-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-wash text-accent">
            <Plus size={18} aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-semibold">
            Host a session
          </h2>
          <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted">
            Full control on this device: add players, start rounds, and record
            winners. You get a join code to share.
          </p>
          <button
            type="button"
            onClick={handleCreate}
            disabled={busy}
            className="btn-primary mt-5 w-full"
          >
            {busy ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Plus size={16} aria-hidden="true" />
            )}
            Create session
          </button>
        </div>

        <div className="panel flex flex-col p-5 sm:p-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-surface-3 text-muted">
            <Link2 size={18} aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-semibold">
            Join a session
          </h2>
          <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted">
            Enter the code from your host to watch the rotation live. Joining
            is read-only — the host makes the calls.
          </p>
          <form onSubmit={handleJoin} className="mt-5 flex gap-2">
            <input
              value={joinId}
              onChange={(event) =>
                setJoinId(event.target.value.toUpperCase())
              }
              placeholder="Session code"
              aria-label="Session code"
              maxLength={12}
              className="input min-w-0 flex-1 font-mono uppercase tracking-[0.25em]"
            />
            <button
              type="submit"
              className="btn-ghost shrink-0"
              disabled={!joinId.trim()}
            >
              Join
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </form>
        </div>
      </section>

      {error && (
        <p className="mx-auto mt-4 max-w-3xl text-center text-xs text-danger">
          {error}
        </p>
      )}

      {legacy && (
        <section className="mx-auto mt-4 w-full max-w-3xl">
          <div className="panel flex flex-wrap items-center justify-between gap-3 border-warning-line p-4 sm:p-5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-strong">
                Previous session found
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                Recover your old lineup and stats as a new hosted session.
              </p>
            </div>
            <button
              type="button"
              onClick={handleMigrate}
              disabled={busy}
              className="btn-ghost shrink-0"
            >
              Recover as host
            </button>
          </div>
        </section>
      )}

      {recent.length > 0 && (
        <section className="mx-auto mt-10 w-full max-w-3xl">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
            <History size={11} aria-hidden="true" />
            Recent sessions on this device
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {recent.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => go(entry.id)}
                className="chip transition hover:border-accent hover:text-soft"
              >
                <span className="font-mono tracking-wider">{entry.id}</span>
                <span className="text-faint">
                  · {entry.role === 'host' ? 'host' : 'guest'}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <p className="mt-12 text-center text-[11px] text-ghost">
        Fewest games first · mixed 2v2 teams · equal playing time
      </p>
    </main>
  );
}
