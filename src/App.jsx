import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  Swords,
  WifiOff,
  X,
} from 'lucide-react';
import Header from './components/Header.jsx';
import Lobby from './components/Lobby.jsx';
import Session from './components/Session.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import InstallButton from './components/InstallButton.jsx';
import { api } from './api.js';

export default function App() {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [online, setOnline] = useState(() => navigator.onLine);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setState(await api.getState());
      setOnline(true);
    } catch (err) {
      setError(err.message);
      if (err.message.startsWith('No connection')) setOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setError(''), 9000);
    return () => clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      api
        .getState()
        .then((next) => {
          setState(next);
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
  }, []);

  const run = useCallback(async (action) => {
    setBusy(true);
    setError('');
    try {
      setState(await action());
      setOnline(true);
      return true;
    } catch (err) {
      setError(err.message);
      if (err.message.startsWith('No connection')) setOnline(false);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const handleAddPlayer = (name) => run(() => api.addPlayer(name));
  const handleRemovePlayer = (id) => run(() => api.removePlayer(id));
  const handleStart = () => run(api.startSession);
  const handleGenerate = () => run(api.generateRound);
  const handleUndo = () => run(api.undoRound);
  const handleSetWinner = (gameId, winner) =>
    run(() => api.setWinner(gameId, winner));
  const handleCourtLimit = (courtLimit) => run(() => api.setCourtLimit(courtLimit));

  const closeDialog = useCallback(() => {
    if (!busy) setDialog(null);
  }, [busy]);

  const handleDialogConfirm = async () => {
    const clearPlayers = dialog === 'clear';
    const ok = await run(() => api.reset(clearPlayers));
    if (ok) setDialog(null);
  };

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand text-brand-fg shadow-[0_0_40px_var(--brand-glow)]">
            <Swords size={22} strokeWidth={2.5} aria-hidden="true" />
          </span>
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            Loading the lineup…
          </p>
        </div>
      </div>
    );
  }

  if (!state) {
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
          <button type="button" onClick={load} className="btn-primary mt-5">
            <RefreshCw size={15} aria-hidden="true" />
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        started={state.started}
        onEndSession={() => setDialog('end')}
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

      <div className="flex-1">
        {state.started ? (
          <Session
            state={state}
            busy={busy}
            onGenerate={handleGenerate}
            onUndo={handleUndo}
            onSetWinner={handleSetWinner}
            onAddPlayer={handleAddPlayer}
            onCourtLimitChange={handleCourtLimit}
          />
        ) : (
          <Lobby
            state={state}
            busy={busy}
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
            <span>Stats saved on the server</span>
            <InstallButton />
          </div>
        </div>
      </footer>

      {error && (
        <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2">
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

      {dialog && (
        <ConfirmDialog
          title={dialog === 'end' ? 'End this session?' : 'Clear the lineup?'}
          description={
            dialog === 'end'
              ? 'All rounds and results from this session will be cleared. Your player lineup stays, so you can start another session right away.'
              : 'This removes every player from the lineup. This cannot be undone.'
          }
          confirmLabel={
            dialog === 'end' ? 'End session' : 'Clear lineup'
          }
          busy={busy}
          onCancel={closeDialog}
          onConfirm={handleDialogConfirm}
        />
      )}
    </div>
  );
}
