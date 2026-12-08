import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  Loader2,
  RefreshCw,
  SearchX,
  Swords,
  WifiOff,
  X,
} from 'lucide-react';
import Header from './Header.jsx';
import Lobby from './Lobby.jsx';
import Session from './Session.jsx';
import Results from './Results.jsx';
import ManualRoundDialog from './ManualRoundDialog.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import InstallButton from './InstallButton.jsx';
import { api } from '../api.js';

export default function SessionView({ sessionId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [resultsDismissed, setResultsDismissed] = useState(false);
  const busyRef = useRef(false);

  const readOnly = data?.role === 'guest';

  // Each finished session gets a fresh results screen.
  useEffect(() => {
    setResultsDismissed(false);
  }, [data?.lastResult?.endedAt]);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const next = await api.getSession(sessionId);
        setData(next);
        setOnline(true);
        setNotFound(false);
      } catch (err) {
        if (err.message === 'Session not found.') {
          setNotFound(true);
          return;
        }
        setError(err.message);
        if (err.message.startsWith('No connection')) setOnline(false);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [sessionId],
  );

  useEffect(() => {
    load();
  }, [load]);

  // Live updates: guests watch the host's changes without refreshing.
  useEffect(() => {
    const timer = setInterval(() => {
      if (
        !busyRef.current &&
        navigator.onLine &&
        document.visibilityState === 'visible'
      ) {
        api
          .getSession(sessionId)
          .then((next) => {
            setData(next);
            setOnline(true);
            setNotFound(false);
          })
          .catch(() => {
            // Keep the last view; the offline banner covers real problems.
          });
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [sessionId]);

  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setError(''), 9000);
    return () => clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      api
        .getSession(sessionId)
        .then((next) => {
          setData(next);
          setError('');
        })
        .catch(() => {
          // Stay on the cached view; the normal error toast covers actions.
        });
    };
    const goOffline = () => setOnline(false);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [sessionId]);

  const run = useCallback(async (action) => {
    setBusy(true);
    busyRef.current = true;
    setError('');
    try {
      const next = await action();
      setData(next);
      setOnline(true);
      return true;
    } catch (err) {
      setError(err.message);
      if (err.message.startsWith('No connection')) setOnline(false);
      return false;
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  }, []);

  const handleAddPlayer = (name) => run(() => api.addPlayer(sessionId, name));
  const handleRemovePlayer = (playerId) =>
    run(() => api.removePlayer(sessionId, playerId));
  const handleStart = () => run(() => api.startSession(sessionId));
  const handleGenerate = () => run(() => api.generateRound(sessionId));
  const handleStartCourt = (court) =>
    run(() => api.startCourt(sessionId, court));
  const handleManualStart = async (games) => {
    const ok = await run(() => api.createManualRound(sessionId, games));
    if (ok) setManualOpen(false);
    return ok;
  };
  const handleUndo = () => run(() => api.undoRound(sessionId));
  const handleSetWinner = (gameId, winner) =>
    run(() => api.setWinner(sessionId, gameId, winner));
  const handleCourtLimit = (courtLimit) =>
    run(() => api.setCourtLimit(sessionId, courtLimit));

  const closeDialog = useCallback(() => {
    if (!busy) setDialog(null);
  }, [busy]);

  const closeManual = useCallback(() => {
    if (!busy) setManualOpen(false);
  }, [busy]);

  const handleDialogConfirm = async () => {
    const clearPlayers = dialog === 'clear';
    const ok = await run(() => api.reset(sessionId, clearPlayers));
    if (ok) setDialog(null);
  };

  const handleCopyLink = useCallback(async () => {
    const url = `${window.location.origin}${window.location.pathname}${window.location.hash}`;
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false;
    }
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand text-brand-fg shadow-[0_0_40px_var(--brand-glow)]">
            <Swords size={22} strokeWidth={2.5} aria-hidden="true" />
          </span>
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            Loading the session…
          </p>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="panel w-full max-w-md p-6 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-surface-2 text-muted">
            <SearchX size={20} aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-display text-xl font-semibold">
            Session not found
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Double-check the code with your host — sessions can&apos;t be
            looked up by anything else.
          </p>
          <button
            type="button"
            onClick={() => {
              window.location.hash = '';
            }}
            className="btn-primary mt-5"
          >
            Back to home
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="panel w-full max-w-md p-6 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-danger-wash text-danger">
            <AlertCircle size={20} aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-display text-xl font-semibold">
            Can&apos;t reach the server
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {error || 'Make sure the API server is running, then try again.'}
          </p>
          <button type="button" onClick={() => load()} className="btn-primary mt-5">
            <RefreshCw size={15} aria-hidden="true" />
            Try again
          </button>
        </div>
      </div>
    );
  }

  const { state, role } = data;

  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        started={state.started}
        role={role}
        onEndSession={() => setDialog('end')}
        onCopyLink={handleCopyLink}
      />

      {!online && (
        <div
          role="status"
          className="border-b border-warning-line bg-warning-wash"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-[11px] leading-relaxed text-warning sm:px-6">
            <WifiOff size={12} className="shrink-0" aria-hidden="true" />
            Offline — showing the last saved state. Reconnect to make changes.
          </div>
        </div>
      )}

      {readOnly && (
        <div
          role="status"
          className="border-b border-line-soft bg-surface-1"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-[11px] leading-relaxed text-muted sm:px-6">
            <Eye size={12} className="shrink-0" aria-hidden="true" />
            Viewing as guest — only the session host can make changes.
          </div>
        </div>
      )}

      <div className="flex-1">
        {state.started ? (
          <Session
            state={state}
            busy={busy}
            readOnly={readOnly}
            onGenerate={handleGenerate}
            onStartCourt={handleStartCourt}
            onManual={() => setManualOpen(true)}
            onUndo={handleUndo}
            onSetWinner={handleSetWinner}
            onAddPlayer={handleAddPlayer}
            onCourtLimitChange={handleCourtLimit}
          />
        ) : data.lastResult && !resultsDismissed ? (
          <Results
            lastResult={data.lastResult}
            onBack={() => setResultsDismissed(true)}
          />
        ) : (
          <Lobby
            state={state}
            busy={busy}
            readOnly={readOnly}
            onAddPlayer={handleAddPlayer}
            onRemovePlayer={handleRemovePlayer}
            onStart={handleStart}
            onClearPlayers={() => setDialog('clear')}
            onCourtLimitChange={handleCourtLimit}
          />
        )}
      </div>

      <footer className="border-t border-line-soft">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-6">
          <span>
            GameRound — fewest games first, mixed 2v2 teams, equal playing
            time.
          </span>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-end">
            <span className="font-mono tracking-wider">
              Session {sessionId}
            </span>
            <InstallButton />
          </div>
        </div>
      </footer>

      {error && (
        <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2">
          <div className="animate-rise flex items-start gap-3 rounded-xl border border-danger-line bg-toast px-4 py-3 shadow-2xl">
            <AlertCircle
              size={16}
              className="mt-0.5 shrink-0 text-danger"
              aria-hidden="true"
            />
            <p className="flex-1 text-xs leading-relaxed text-danger">
              {error}
            </p>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
              className="text-danger-muted transition hover:text-danger-strong"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {manualOpen && state.started && !readOnly && (
        <ManualRoundDialog
          state={state}
          busy={busy}
          onCancel={closeManual}
          onStart={handleManualStart}
        />
      )}

      {dialog && (
        <ConfirmDialog
          title={dialog === 'end' ? 'End this session?' : 'Clear the lineup?'}
          description={
            dialog === 'end'
              ? 'The session ends and the final standings are saved to the results screen. Your player lineup stays, so you can start another session right away.'
              : 'This removes every player from the lineup. This cannot be undone.'
          }
          confirmLabel={dialog === 'end' ? 'End session' : 'Clear lineup'}
          busy={busy}
          onCancel={closeDialog}
          onConfirm={handleDialogConfirm}
        />
      )}
    </div>
  );
}
