import {
  Layers,
  ListChecks,
  Loader2,
  Play,
  Scale,
  Undo2,
  UserMinus,
  Users,
} from 'lucide-react';
import GameCard from './GameCard.jsx';
import Standings from './Standings.jsx';
import History from './History.jsx';
import CourtPicker from './CourtPicker.jsx';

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
  const lastRound = state.rounds.at(-1) ?? null;
  const roundInPlay = Boolean(lastRound && !lastRound.completed);
  const onCourt = new Set(
    roundInPlay
      ? (lastRound.games ?? []).flatMap((game) => [
          ...game.teamA,
          ...game.teamB,
        ])
      : [],
  );
  const atMinGames = [...state.players]
    .filter((player) => player.games === state.minGames)
    .sort((a, b) => a.name.localeCompare(b.name));
  const waiting = atMinGames.filter((player) => !onCourt.has(player.id));
  const firstInLine = waiting.length > 0 ? waiting : atMinGames;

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
          Everyone starts level at 0 games. Generate the first round and the
          rotation takes over from there.
        </p>
      ) : state.balanced ? (
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          Everyone is level at{' '}
          <span className="font-semibold text-accent-soft">
            {state.minGames} {state.minGames === 1 ? 'game' : 'games'}
          </span>{' '}
          — that&apos;s a full rotation. Starting another round is always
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
                ? 'The next round levels everyone up.'
                : `Everyone is level in ${state.roundsUntilBalanced} more rounds.`}
            </p>
          )}
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
            {roundInPlay ? 'Next in line' : 'First in line'}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {firstInLine.map((player) => {
              const playing = onCourt.has(player.id);
              return (
                <span
                  key={player.id}
                  className="chip"
                  title={playing ? 'Playing now' : undefined}
                >
                  {playing && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-live-dot"
                      aria-hidden="true"
                    />
                  )}
                  {player.name}
                </span>
              );
            })}
          </div>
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

function RoundSection({ state, busy, onGenerate, onUndo, onSetWinner }) {
  const { rounds, players, playersPerGame } = state;
  const lastRound = rounds.at(-1) ?? null;
  const playerById = new Map(players.map((player) => [player.id, player]));
  const nextNumber = rounds.length + 1;
  const sittingOutNames = (lastRound?.sittingOut ?? [])
    .map((id) => playerById.get(id)?.name)
    .filter(Boolean);
  const pendingResults =
    lastRound?.games.filter((game) => game.winner === null).length ?? 0;

  const title = !lastRound
    ? 'Ready for the first round'
    : lastRound.completed
      ? 'Round complete'
      : 'On the court';

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-faint px-4 py-4 sm:px-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
            {lastRound ? `Round ${lastRound.number}` : 'Round 1'} ·{' '}
            {playersPerGame / 2}v{playersPerGame / 2} · mixed teams
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold">{title}</h2>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {state.canUndoRound && (
            <button
              type="button"
              onClick={onUndo}
              disabled={busy}
              className="btn-ghost shrink-0 px-3 py-2 text-xs"
            >
              <Undo2 size={13} aria-hidden="true" />
              Undo round
            </button>
          )}
          <button
            type="button"
            onClick={onGenerate}
            disabled={busy || !state.canGenerateRound}
            className="btn-primary flex-1 sm:flex-none"
            title={
              !state.canGenerateRound
                ? 'Record every result before generating the next round'
                : undefined
            }
          >
            {busy ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Play size={15} aria-hidden="true" />
            )}
            {lastRound ? `Generate round ${nextNumber}` : 'Generate round 1'}
          </button>
        </div>
      </div>

      {!lastRound ? (
        <div className="p-4 sm:p-5">
          <div className="grid place-items-center rounded-xl border border-dashed border-line bg-surface-0 px-5 py-10 text-center sm:px-6 sm:py-14">
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-accent-soft bg-accent-wash-soft text-accent">
              <Play size={21} aria-hidden="true" />
            </span>
            <p className="mt-4 font-display text-base font-semibold text-body">
              Courts are open
            </p>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-faint">
              Generate round 1 and the rotation fills every court with the
              players who need games most. Results update the standings and
              decide the next lineups.
            </p>
          </div>
        </div>
      ) : (
        <>
          {pendingResults > 0 && (
            <div className="border-b border-line-soft bg-warning-wash-soft px-4 py-2.5 text-[11px] text-warning sm:px-5">
              {pendingResults}{' '}
              {pendingResults === 1 ? 'result' : 'results'} left to record
              before the next round unlocks.
            </div>
          )}

          <div className="grid gap-3 p-4 sm:p-5 md:grid-cols-2">
            {lastRound.games.map((game, index) => (
              <GameCard
                key={game.id}
                game={game}
                index={index}
                playerById={playerById}
                busy={busy}
                onSetWinner={onSetWinner}
              />
            ))}
          </div>

          {sittingOutNames.length > 0 && (
            <div className="mx-4 mb-4 flex items-start gap-3 rounded-xl border border-line-soft bg-surface-1 px-4 py-3 sm:mx-5 sm:mb-5">
              <UserMinus
                size={14}
                className="mt-0.5 shrink-0 text-faint"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
                  Sitting out this round
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-soft">
                  {sittingOutNames.join(', ')}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default function Session({
  state,
  busy,
  onGenerate,
  onUndo,
  onSetWinner,
  onAddPlayer,
  onCourtLimitChange,
}) {
  const lastRound = state.rounds.at(-1) ?? null;
  const history = state.rounds.slice(0, -1);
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
          hint={`${state.playersPerGame / 2}v${state.playersPerGame / 2} · ${state.gamesPerRound} ${state.gamesPerRound === 1 ? 'court' : 'courts'}`}
        />
        <StatCard
          icon={Layers}
          label="Rounds"
          value={state.rounds.length}
          hint={`${state.totalGames} ${state.totalGames === 1 ? 'game' : 'games'} scheduled`}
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
                : `${remainingGames} still to record`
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
        <RoundSection
          state={state}
          busy={busy}
          onGenerate={onGenerate}
          onUndo={onUndo}
          onSetWinner={onSetWinner}
        />

        <aside className="space-y-6">
          <section className="panel p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">Courts</h2>
                <p className="mt-0.5 text-[11px] text-faint">
                  How many games run each round
                </p>
              </div>
              <span className="badge">2v2</span>
            </div>
            <div className="mt-4">
              <CourtPicker
                players={state.players.length}
                courts={courts}
                courtLimit={state.courtLimit}
                busy={busy}
                onChange={onCourtLimitChange}
              />
            </div>
          </section>
          <FairnessCard state={state} />
          <Standings
            players={state.players}
            minGames={state.minGames}
            currentRound={lastRound}
            busy={busy}
            onAddPlayer={onAddPlayer}
          />
        </aside>
      </div>

      {history.length > 0 && (
        <div className="mt-6">
          <History
            rounds={history}
            playerById={
              new Map(state.players.map((player) => [player.id, player]))
            }
          />
        </div>
      )}
    </main>
  );
}
