import {
  Layers,
  ListChecks,
  Loader2,
  Play,
  Scale,
  SlidersHorizontal,
  Undo2,
  Users,
} from 'lucide-react';
import GameCard from './GameCard.jsx';
import Standings from './Standings.jsx';
import History from './History.jsx';
import CourtPicker from './CourtPicker.jsx';
import WaitingList from './WaitingList.jsx';

function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <div className="panel px-3.5 py-3 sm:px-4 sm:py-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
          {label}
        </span>
        <Icon size={14} className="shrink-0 text-ghost" aria-hidden="true" />
      </div>
      <p className="mt-2 truncate font-display text-2xl font-semibold tracking-tight text-strong">
        {value}
      </p>
      <p className="mt-0.5 truncate text-[10px] text-faint">{hint}</p>
    </div>
  );
}

function FairnessCard({ state }) {
  const allLevel = state.balanced || state.rounds.length === 0;
  const gap = state.maxGames - state.minGames;

  return (
    <section className="panel p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold">Fairness check</h2>
        <span
          className={
            allLevel
              ? 'badge-lime'
              : 'badge border-warning-line bg-warning-wash text-warning'
          }
        >
          {allLevel ? 'All level' : gap <= 1 ? 'Gap ≤ 1' : `Gap ${gap}`}
        </span>
      </div>

      {state.rounds.length === 0 ? (
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          Everyone starts level at 0 games. Start the first games and the
          rotation takes over from there.
        </p>
      ) : state.balanced ? (
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          Everyone is level at{' '}
          <span className="font-semibold text-accent-soft">
            {state.minGames} {state.minGames === 1 ? 'game' : 'games'}
          </span>{' '}
          — that&apos;s a full rotation. Starting another game is always
          optional.
        </p>
      ) : (
        <>
          <p className="mt-3 text-[13px] leading-relaxed text-muted">
            Games played range:{' '}
            <span className="font-mono font-semibold text-strong">
              {state.minGames}–{state.maxGames}
            </span>
            .{' '}
            {gap <= 1
              ? 'Nobody falls more than one game behind.'
              : 'Late arrivals jump the queue until they catch up.'}
          </p>
          {state.roundsUntilBalanced !== null && (
            <p className="mt-2 text-[11px] leading-relaxed text-faint">
              {state.roundsUntilBalanced === 1
                ? 'The next games level everyone up.'
                : `Everyone is level in ${state.roundsUntilBalanced} more games.`}
            </p>
          )}
        </>
      )}

      <div className="mt-4 rounded-xl border border-line-soft bg-surface-1 p-3 text-[10px] leading-relaxed text-faint">
        <span className="font-medium text-soft">Picking rule:</span>{' '}
        fewest games first, then partners are re-mixed and sides balanced by
        win/loss record.
      </div>
    </section>
  );
}

function EmptyCourt({ court, canStart, missing, busy, readOnly, onStart }) {
  return (
    <article className="rounded-xl border border-dashed border-line bg-surface-0 p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-faint">
          Court {court}
        </span>
        <span className="text-[10px] text-ghost">
          {canStart ? 'Open' : 'Waiting'}
        </span>
      </div>

      <div className="mt-3 grid place-items-center rounded-lg border border-line-soft bg-surface-1 px-4 py-7 text-center">
        <span className="grid h-9 w-9 place-items-center rounded-xl border border-accent-soft bg-accent-wash-soft text-accent">
          <Play size={16} aria-hidden="true" />
        </span>
        <p className="mt-2.5 text-[13px] font-medium text-body">
          Court is open
        </p>
        <p className="mt-1 max-w-[15rem] text-[11px] leading-relaxed text-faint">
          {canStart
            ? 'Start the next four from the waiting list.'
            : `Needs ${missing} more waiting ${
                missing === 1 ? 'player' : 'players'
              }.`}
        </p>
        {!readOnly && canStart && (
          <button
            type="button"
            onClick={onStart}
            disabled={busy}
            className="btn-primary mt-3 px-3 py-2 text-xs"
          >
            <Play size={13} aria-hidden="true" />
            Start game
          </button>
        )}
      </div>
    </article>
  );
}

function CourtsSection({
  state,
  busy,
  readOnly,
  onGenerate,
  onStartCourt,
  onManual,
  onUndo,
  onSetWinner,
}) {
  const playerById = new Map(
    state.players.map((player) => [player.id, player]),
  );
  const inPlay = state.courtsState.filter((entry) => entry.inPlay).length;
  const total = state.courtsState.length;
  const firstStart = state.rounds.length === 0;

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-faint px-4 py-4 sm:px-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
            2v2 · courts rotate independently
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold">
            {inPlay > 0
              ? `${inPlay} of ${total} ${
                  total === 1 ? 'court' : 'courts'
                } in play`
              : firstStart
                ? 'Ready for the first games'
                : 'All courts are open'}
          </h2>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {state.canUndoRound && !readOnly && (
            <button
              type="button"
              onClick={onUndo}
              disabled={busy}
              className="btn-ghost shrink-0 px-3 py-2 text-xs"
            >
              <Undo2 size={13} aria-hidden="true" />
              Undo last start
            </button>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={onManual}
              disabled={busy || !state.canGenerateRound}
              className="btn-ghost shrink-0 px-3 py-2 text-xs"
              title={
                !state.canGenerateRound
                  ? 'An open court needs four waiting players'
                  : 'Choose who plays and their partners'
              }
            >
              <SlidersHorizontal size={13} aria-hidden="true" />
              Build manually
            </button>
          )}
          <button
            type="button"
            onClick={onGenerate}
            disabled={busy || readOnly || !state.canGenerateRound}
            className="btn-primary flex-1 sm:flex-none"
            title={
              readOnly
                ? 'Only the host can start games'
                : !state.canGenerateRound
                  ? 'An open court needs four waiting players'
                  : 'Fill every open court that has enough waiting players'
            }
          >
            {busy ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Play size={15} aria-hidden="true" />
            )}
            {firstStart ? 'Start round 1' : 'Fill open courts'}
          </button>
        </div>
      </div>

      <div className="grid gap-3 p-4 sm:p-5 md:grid-cols-2">
        {state.courtsState.map((entry) => {
          if (entry.game) {
            return (
              <GameCard
                key={`${entry.court}-${entry.game.id}`}
                game={entry.game}
                court={entry.court}
                playerById={playerById}
                busy={busy}
                readOnly={readOnly}
                onSetWinner={onSetWinner}
                onNext={
                  readOnly ? undefined : () => onStartCourt(entry.court)
                }
                canNext={entry.canStart}
              />
            );
          }
          return (
            <EmptyCourt
              key={entry.court}
              court={entry.court}
              canStart={entry.canStart}
              missing={entry.missing}
              busy={busy}
              readOnly={readOnly}
              onStart={() => onStartCourt(entry.court)}
            />
          );
        })}
      </div>

      {!state.canGenerateRound && !readOnly && (
        <p className="border-t border-line-soft bg-surface-0 px-4 py-2.5 text-[11px] leading-relaxed text-faint sm:px-5">
          To start another game, record a result on one of the courts or add
          waiting players — each court rotates as soon as it finishes.
        </p>
      )}
    </section>
  );
}

export default function Session({
  state,
  busy,
  readOnly,
  onGenerate,
  onStartCourt,
  onManual,
  onUndo,
  onSetWinner,
  onAddPlayer,
  onCourtLimitChange,
}) {
  const inPlay = state.playingIds.length / state.playersPerGame;
  const remainingGames = state.totalGames - state.completedGames;
  const allLevel = state.balanced || state.rounds.length === 0;
  const courts = state.courts ?? 0;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label="In rotation"
          value={state.players.length}
          hint={`${state.playersPerGame / 2}v${state.playersPerGame / 2} · ${inPlay} ${
            inPlay === 1 ? 'court' : 'courts'
          } in play`}
        />
        <StatCard
          icon={Layers}
          label="Games"
          value={state.completedGames}
          hint={`${state.totalGames} started · ${courts} ${
            courts === 1 ? 'court' : 'courts'
          }`}
        />
        <StatCard
          icon={ListChecks}
          label="Results"
          value={`${state.completedGames}/${state.totalGames}`}
          hint={
            state.totalGames === 0
              ? 'No games yet'
              : remainingGames === 0
                ? 'All results recorded'
                : `${remainingGames} in play`
          }
        />
        <StatCard
          icon={Scale}
          label="Fairness"
          value={allLevel ? 'Level' : `${state.minGames}–${state.maxGames}`}
          hint={
            allLevel
              ? state.rounds.length === 0
                ? 'Everyone starts level'
                : `${state.minGames} games each`
              : 'Games played range'
          }
        />
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <CourtsSection
          state={state}
          busy={busy}
          readOnly={readOnly}
          onGenerate={onGenerate}
          onStartCourt={onStartCourt}
          onManual={onManual}
          onUndo={onUndo}
          onSetWinner={onSetWinner}
        />

        <aside className="space-y-6">
          <WaitingList state={state} />
          <section className="panel p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">Courts</h2>
                <p className="mt-0.5 text-[11px] text-faint">
                  How many games run at once
                </p>
              </div>
              <span className="badge">2v2</span>
            </div>
            <div className="mt-4">
              <CourtPicker
                players={state.players.length}
                courts={courts}
                courtLimit={state.courtLimit}
                busy={busy || readOnly}
                onChange={onCourtLimitChange}
              />
            </div>
          </section>
          <FairnessCard state={state} />
          <Standings
            players={state.players}
            minGames={state.minGames}
            playingIds={state.playingIds}
            busy={busy}
            readOnly={readOnly}
            onAddPlayer={onAddPlayer}
          />
        </aside>
      </div>

      {state.history.length > 0 && (
        <div className="mt-6">
          <History
            games={state.history}
            playerById={
              new Map(state.players.map((player) => [player.id, player]))
            }
          />
        </div>
      )}
    </main>
  );
}
