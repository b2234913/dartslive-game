import {
  ArrowRight,
  Crown,
  Gamepad2,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Undo2,
  User,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { createDartHit } from '../board/dartsliveProtocol'
import { getHitScore, type DartHit } from '../board/types'
import { getCheckoutSuggestion } from '../game/checkout'
import { getCricketMPR, isTargetClosedByAll } from '../game/cricketEngine'
import {
  CRICKET_COUNT_UP_TARGETS,
  getPracticeModeTitle,
  getPracticeMPR,
  getPracticePPD,
  getPracticeRoundTargetLabel,
  HALF_IT_ROUNDS,
} from '../game/practiceEngine'
import {
  CRICKET_TARGETS,
  type ActiveLegState,
  type CricketState,
  type LegGameType,
  type MatchState,
  type PracticeState,
  type ZeroOneState,
} from '../game/types'
import { getZeroOnePPD, getZeroOnePPR } from '../game/zeroOneEngine'
import { CricketMarkIcon } from './CricketMarkIcon'
import { InteractiveDartboard } from './InteractiveDartboard'

interface GamePlayViewProps {
  match: MatchState
  canUndo: boolean
  activeHit: DartHit | null
  hitPulseKey: number
  testedSegmentKeys: Set<string>
  autoAdvanceSec: number
  autoAdvanceRemainingMs: number | null
  autoAdvancePaused: boolean
  onTogglePauseAutoAdvance: () => void
  onThrowDart: (hit: DartHit) => void
  onNextPlayer: () => void
  onUndo: () => void
  onStartNextLeg: (chosenType?: LegGameType) => void
  onSelectDeciderGame: (gameType: LegGameType) => void
  onRematch: () => void
  onExitToLobby: () => void
}

const CABINET_PLAYER_THEMES = [
  {
    bar: 'bg-red-500',
    border: 'border-red-500/75',
    glow: 'shadow-[0_0_25px_rgba(239,68,68,0.28)]',
    colBg: 'from-red-600/20 via-red-900/15 to-slate-950/60',
    markText: 'text-red-400',
    pip: 'bg-red-500',
  },
  {
    bar: 'bg-blue-500',
    border: 'border-blue-500/75',
    glow: 'shadow-[0_0_25px_rgba(59,130,246,0.28)]',
    colBg: 'from-blue-600/20 via-blue-900/15 to-slate-950/60',
    markText: 'text-sky-400',
    pip: 'bg-blue-500',
  },
  {
    bar: 'bg-emerald-500',
    border: 'border-emerald-500/75',
    glow: 'shadow-[0_0_25px_rgba(16,185,129,0.28)]',
    colBg: 'from-emerald-600/20 via-emerald-900/15 to-slate-950/60',
    markText: 'text-emerald-400',
    pip: 'bg-emerald-500',
  },
  {
    bar: 'bg-amber-400',
    border: 'border-amber-400/75',
    glow: 'shadow-[0_0_25px_rgba(251,191,36,0.28)]',
    colBg: 'from-amber-500/20 via-amber-900/15 to-slate-950/60',
    markText: 'text-amber-300',
    pip: 'bg-amber-400',
  },
]

function DartSlotsColumn({
  darts,
  fatBull,
  isCricket,
}: {
  darts: DartHit[]
  fatBull: boolean
  isCricket: boolean
}) {
  return (
    <div className="flex flex-row sm:flex-col gap-2 w-full sm:w-32 md:w-36 shrink-0">
      {[0, 1, 2].map((slot) => {
        const dart = darts[slot]
        return (
          <div
            key={slot}
            className={`flex-1 sm:flex-none rounded-lg border px-3 py-2 sm:py-2.5 flex items-center justify-between transition ${
              dart
                ? 'border-white/30 bg-slate-900/85 shadow-md'
                : 'border-white/10 bg-black/45'
            }`}
          >
            {dart ? (
              <>
                <span className="text-sm sm:text-base font-black tracking-wide text-white font-mono">
                  {dart.shortLabel}
                </span>
                <span className="text-xs font-mono font-bold text-cyan-300">
                  {isCricket ? '' : getHitScore(dart, fatBull)}
                </span>
              </>
            ) : (
              <span className="w-full text-center text-base sm:text-lg italic font-serif text-slate-500">
                {slot + 1}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

function ZeroOneCabinetStage({ state }: { state: ZeroOneState }) {
  const activePlayer = state.players[state.currentPlayerIndex]
  const dartsLeft = state.waitingForChange
    ? 0
    : Math.max(0, 3 - state.turnDarts.length)

  const checkout =
    state.winnerIndex === null && !state.turnBusted
      ? getCheckoutSuggestion(
          activePlayer.score,
          dartsLeft,
          state.outRule,
          state.fatBull,
        )
      : null

  const roundTotal = state.turnBusted
    ? 0
    : state.turnDarts.reduce(
        (sum, d) => sum + getHitScore(d, state.fatBull),
        0,
      )

  return (
    <div className="flex-1 flex flex-col items-center justify-center py-6 sm:py-10 px-4 text-center">
      {!activePlayer.hasEntered && (
        <div className="mb-3 rounded-full border border-amber-400/60 bg-amber-500/20 px-3.5 py-1 text-xs font-black tracking-wider text-amber-200 uppercase">
          NEED {state.inRule} IN
        </div>
      )}

      {/* Giant 3D-feel DARTSLIVE Center Remaining Score */}
      <div className="relative flex flex-col items-center">
        <div className="dartslive-3d-score text-[6.5rem] sm:text-[9.5rem] md:text-[11.5rem] font-black leading-none tracking-tight text-white tabular-nums select-none">
          {activePlayer.score}
        </div>

        {state.turnBusted && (
          <div className="mt-3 rounded-xl bg-rose-600 px-5 py-1.5 text-xl sm:text-2xl font-black tracking-widest text-white shadow-lg shadow-rose-600/40 animate-pulse">
            BUST!
          </div>
        )}
      </div>

      {/* Round Total + PPD / 3-Dart Avg pill */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm font-mono text-slate-300">
        {state.turnDarts.length > 0 && !state.turnBusted && (
          <span className="rounded-lg border border-white/15 bg-black/50 px-3 py-1">
            ROUND SCORE:{' '}
            <strong className="text-emerald-300 text-base">{roundTotal}</strong>
          </span>
        )}
        <span className="rounded-lg border border-white/10 bg-black/40 px-3 py-1">
          PPD{' '}
          <strong className="text-cyan-300">
            {getZeroOnePPD(activePlayer).toFixed(1)}
          </strong>
        </span>
        <span className="rounded-lg border border-white/10 bg-black/40 px-3 py-1">
          PPR{' '}
          <strong className="text-white">
            {getZeroOnePPR(activePlayer).toFixed(1)}
          </strong>
        </span>
      </div>

      {/* Live Checkout Guide */}
      {checkout && (
        <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2 backdrop-blur-sm">
          <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
          <span className="text-xs font-bold text-amber-200">OUT:</span>
          {checkout.map((step, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              <span className="rounded-md bg-amber-400 px-2.5 py-0.5 text-xs sm:text-sm font-black text-slate-950 font-mono">
                {step}
              </span>
              {i < checkout.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function CricketCabinetStage({ state }: { state: CricketState }) {
  const isTwoPlayer = state.players.length === 2

  const getTargetStatusBadge = (target: (typeof CRICKET_TARGETS)[number]) => {
    const allClosed = isTargetClosedByAll(state.players, target)
    if (allClosed) {
      return { text: 'CLOSE', cls: 'bg-slate-800 text-slate-500 border-slate-700' }
    }
    const anyClosed = state.players.some((p) => p.marks[target] >= 3)
    if (anyClosed) {
      const activeClosed =
        state.players[state.currentPlayerIndex].marks[target] >= 3
      return activeClosed
        ? {
            text: 'OPEN',
            cls: 'bg-emerald-500/25 text-emerald-300 border-emerald-400/60',
          }
        : {
            text: 'OPEN',
            cls: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
          }
    }
    return null
  }

  // Authentic DARTSLIVE 2-Player Symmetric Center-Spine Layout: [P1 Col] | [20..BULL] | [P2 Col]
  if (isTwoPlayer) {
    const p0Active = state.currentPlayerIndex === 0
    const p1Active = state.currentPlayerIndex === 1
    const t0 = CABINET_PLAYER_THEMES[0]
    const t1 = CABINET_PLAYER_THEMES[1]

    return (
      <div className="flex-1 flex items-center justify-center py-3 px-2 sm:px-4">
        <div className="w-full max-w-2xl grid grid-cols-[1fr_118px_1fr] sm:grid-cols-[1fr_144px_1fr] gap-2 sm:gap-3 items-stretch">
          {/* Player 1 Translucent Mark Column */}
          <div
            className={`rounded-xl border-2 bg-gradient-to-b ${t0.colBg} flex flex-col divide-y divide-white/10 transition ${
              p0Active ? `${t0.border} ${t0.glow}` : 'border-white/10 opacity-75'
            }`}
          >
            {CRICKET_TARGETS.map((target) => {
              const allClosed = isTargetClosedByAll(state.players, target)
              return (
                <div
                  key={target}
                  className="h-11 sm:h-12 flex items-center justify-center"
                >
                  <CricketMarkIcon
                    marks={state.players[0].marks[target]}
                    isClosedByAll={allClosed}
                    accentClass={t0.markText}
                  />
                </div>
              )
            })}
          </div>

          {/* Center Bold Number Spine with OPEN / CLOSE badges */}
          <div className="rounded-xl border border-white/15 bg-black/75 flex flex-col divide-y divide-white/10 shadow-xl">
            {CRICKET_TARGETS.map((target) => {
              const allClosed = isTargetClosedByAll(state.players, target)
              const status = getTargetStatusBadge(target)
              return (
                <div
                  key={target}
                  className={`h-11 sm:h-12 px-2 flex items-center justify-center gap-1.5 transition ${
                    allClosed ? 'opacity-40' : ''
                  }`}
                >
                  <span
                    className={`font-black font-mono text-xl sm:text-2xl tracking-tight ${
                      allClosed
                        ? 'line-through text-slate-500'
                        : target === 25
                          ? 'text-rose-400'
                          : 'text-white'
                    }`}
                  >
                    {target === 25 ? 'BULL' : target}
                  </span>
                  {status && (
                    <span
                      className={`rounded border px-1 py-0.5 text-[9px] font-black tracking-wider ${status.cls}`}
                    >
                      {status.text}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {/* Player 2 Translucent Mark Column */}
          <div
            className={`rounded-xl border-2 bg-gradient-to-b ${t1.colBg} flex flex-col divide-y divide-white/10 transition ${
              p1Active ? `${t1.border} ${t1.glow}` : 'border-white/10 opacity-75'
            }`}
          >
            {CRICKET_TARGETS.map((target) => {
              const allClosed = isTargetClosedByAll(state.players, target)
              return (
                <div
                  key={target}
                  className="h-11 sm:h-12 flex items-center justify-center"
                >
                  <CricketMarkIcon
                    marks={state.players[1].marks[target]}
                    isClosedByAll={allClosed}
                    accentClass={t1.markText}
                  />
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // 1-Player or 3-4 Player Cricket Layout
  return (
    <div className="flex-1 flex items-center justify-center py-3 px-2 sm:px-4">
      <div className="w-full max-w-2xl rounded-xl border border-white/15 bg-black/65 overflow-hidden shadow-xl">
        {CRICKET_TARGETS.map((target) => {
          const allClosed = isTargetClosedByAll(state.players, target)
          const status = getTargetStatusBadge(target)
          return (
            <div
              key={target}
              className={`grid items-center border-b last:border-b-0 border-white/10 ${
                allClosed ? 'opacity-40 bg-slate-950/60' : ''
              }`}
              style={{
                gridTemplateColumns: `128px repeat(${state.players.length}, minmax(0, 1fr))`,
              }}
            >
              <div className="h-11 sm:h-12 px-3 flex items-center justify-between border-r border-white/10 bg-black/50">
                <span
                  className={`font-black font-mono text-xl sm:text-2xl ${
                    allClosed
                      ? 'line-through text-slate-500'
                      : target === 25
                        ? 'text-rose-400'
                        : 'text-white'
                  }`}
                >
                  {target === 25 ? 'BULL' : target}
                </span>
                {status && (
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${status.cls}`}
                  >
                    {status.text}
                  </span>
                )}
              </div>

              {state.players.map((p, idx) => {
                const isCurrent = idx === state.currentPlayerIndex
                const theme =
                  CABINET_PLAYER_THEMES[idx % CABINET_PLAYER_THEMES.length]
                return (
                  <div
                    key={idx}
                    className={`h-11 sm:h-12 flex items-center justify-center border-r last:border-r-0 border-white/10 ${
                      isCurrent && !allClosed ? 'bg-white/5' : ''
                    }`}
                  >
                    <CricketMarkIcon
                      marks={p.marks[target]}
                      isClosedByAll={allClosed}
                      accentClass={theme.markText}
                    />
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PracticeCabinetStage({ state }: { state: PracticeState }) {
  const activePlayer = state.players[state.currentPlayerIndex]
  const targetLabel = getPracticeRoundTargetLabel(state)

  return (
    <div className="flex-1 flex flex-col items-center justify-center py-5 sm:py-8 px-4 text-center">
      {/* Target Callout Pill (for Cricket Count-Up / Shoot Out / Half-It / Clock) */}
      {state.practiceMode !== 'count_up' && (
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-4 py-1 text-xs sm:text-sm font-black tracking-wider text-emerald-200">
          <span>TARGET:</span>
          <span className="font-mono text-white text-base sm:text-lg">
            {targetLabel}
          </span>
        </div>
      )}

      {/* Giant 3D-feel Center Score */}
      <div className="dartslive-3d-score text-[6.5rem] sm:text-[9.5rem] md:text-[11rem] font-black leading-none tracking-tight text-white tabular-nums select-none">
        {state.practiceMode === 'around_the_clock'
          ? `${activePlayer.score}/21`
          : activePlayer.score}
      </div>

      {state.turnHalved && (
        <div className="mt-3 rounded-xl bg-rose-600 px-5 py-1.5 text-lg sm:text-xl font-black tracking-wider text-white animate-pulse">
          HALF-IT! 分數減半
        </div>
      )}

      {/* Quick Live Metric Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm font-mono text-slate-300">
        {state.turnDarts.length > 0 && !state.turnHalved && (
          <span className="rounded-lg border border-white/15 bg-black/50 px-3 py-1">
            ROUND:{' '}
            <strong className="text-emerald-300 text-base">
              +{state.turnPoints}
            </strong>
          </span>
        )}
        {state.practiceMode === 'cricket_count_up' ? (
          <span className="rounded-lg border border-white/10 bg-black/40 px-3 py-1">
            MPR{' '}
            <strong className="text-sky-300">
              {getPracticeMPR(activePlayer).toFixed(2)}
            </strong>
          </span>
        ) : state.practiceMode === 'around_the_clock' ? (
          <span className="rounded-lg border border-white/10 bg-black/40 px-3 py-1">
            DARTS{' '}
            <strong className="text-cyan-300">
              {activePlayer.dartsThrown}
            </strong>
          </span>
        ) : (
          <span className="rounded-lg border border-white/10 bg-black/40 px-3 py-1">
            3-DART AVG{' '}
            <strong className="text-emerald-300">
              {(getPracticePPD(activePlayer) * 3).toFixed(1)}
            </strong>
          </span>
        )}
      </div>

      {/* Compact Mode Progress Strip at bottom of stage */}
      {state.practiceMode === 'count_up' && (
        <div className="mt-6 w-full max-w-xl grid grid-cols-8 gap-1.5">
          {Array.from({ length: 8 }, (_, idx) => {
            const val = activePlayer.roundScores[idx]
            const isCurrent = idx + 1 === state.round
            return (
              <div
                key={idx}
                className={`rounded-lg border py-1.5 text-center ${
                  isCurrent
                    ? 'border-emerald-400 bg-emerald-500/25'
                    : val !== undefined
                      ? 'border-white/15 bg-black/55'
                      : 'border-white/5 bg-black/30 opacity-45'
                }`}
              >
                <div className="text-[9px] font-mono text-slate-400">
                  R{idx + 1}
                </div>
                <div className="text-xs sm:text-sm font-black font-mono text-white">
                  {val !== undefined ? val : isCurrent ? state.turnPoints : '—'}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {state.practiceMode === 'cricket_count_up' && (
        <div className="mt-6 w-full max-w-xl grid grid-cols-8 gap-1.5">
          {CRICKET_COUNT_UP_TARGETS.map((entry, idx) => {
            const val = activePlayer.roundScores[idx]
            const isCurrent = entry.round === state.round
            return (
              <div
                key={entry.round}
                className={`rounded-lg border py-1.5 text-center ${
                  isCurrent
                    ? 'border-sky-400 bg-sky-500/30'
                    : val !== undefined
                      ? 'border-white/15 bg-black/55'
                      : 'border-white/5 bg-black/30 opacity-45'
                }`}
              >
                <div className="text-[9px] font-bold text-sky-300">
                  {entry.targetNumber === 'ALL' ? 'ALL' : entry.label}
                </div>
                <div className="text-xs sm:text-sm font-black font-mono text-white">
                  {val !== undefined ? val : isCurrent ? state.turnPoints : '—'}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {state.practiceMode === 'half_it' && (
        <div className="mt-6 w-full max-w-2xl grid grid-cols-9 gap-1">
          {HALF_IT_ROUNDS.map((t, idx) => {
            const val = activePlayer.roundScores[idx]
            const isCurrent = idx + 1 === state.round
            return (
              <div
                key={idx}
                className={`rounded-lg border py-1.5 text-center ${
                  isCurrent
                    ? 'border-orange-400 bg-orange-500/30'
                    : val !== undefined
                      ? 'border-white/15 bg-black/55'
                      : 'border-white/5 bg-black/30 opacity-45'
                }`}
              >
                <div className="text-[9px] font-bold text-orange-300">
                  {t.type === 'double'
                    ? 'DBL'
                    : t.type === 'triple'
                      ? 'TPL'
                      : t.label}
                </div>
                <div className="text-xs font-black font-mono text-white">
                  {val !== undefined ? `+${val}` : isCurrent ? 'NOW' : '—'}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {(state.practiceMode === 'shoot_out' ||
        state.practiceMode === 'around_the_clock') && (
        <div className="mt-5 w-full max-w-xl grid grid-cols-7 gap-1.5">
          {[...Array.from({ length: 20 }, (_, i) => i + 1), 25].map((num) => {
            const isShootOut = state.practiceMode === 'shoot_out'
            const hit = isShootOut
              ? activePlayer.hitTargets.includes(num)
              : activePlayer.clockTarget === 26 ||
                (num === 25 ? false : num < activePlayer.clockTarget)
            const isNext = !isShootOut && activePlayer.clockTarget === num
            return (
              <div
                key={num}
                className={`rounded-md border py-1 text-center text-[11px] font-black font-mono ${
                  isNext
                    ? 'border-cyan-400 bg-cyan-500/30 text-white animate-pulse'
                    : hit
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300 opacity-55'
                      : 'border-white/10 bg-black/45 text-slate-300'
                }`}
              >
                {num === 25 ? 'BULL' : num}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CabinetBottomPlayerBar({
  leg,
  match,
}: {
  leg: ActiveLegState
  match: MatchState
}) {
  const isMultiLeg = match.legPlan.length > 1
  const count = leg.players.length

  return (
    <div className="bg-[#111318] border-t border-white/10 px-3 sm:px-5 py-3">
      <div
        className={`grid gap-3 ${
          count === 1
            ? 'grid-cols-1 max-w-lg mx-auto'
            : count === 2
              ? 'grid-cols-2'
              : count === 3
                ? 'grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-4'
        }`}
      >
        {leg.players.map((player, idx) => {
          const isCurrent = idx === leg.currentPlayerIndex
          const theme =
            CABINET_PLAYER_THEMES[idx % CABINET_PLAYER_THEMES.length]
          const isRightAligned = count === 2 && idx === 1

          const scoreText =
            leg.kind === 'cricket' && leg.variant === 'noscore'
              ? '—'
              : leg.kind === 'practice' && leg.practiceMode === 'around_the_clock'
                ? `${player.score}/21`
                : String(player.score)

          const statLabel =
            leg.kind === '01'
              ? `PPD ${getZeroOnePPD(leg.players[idx]).toFixed(1)}`
              : leg.kind === 'cricket'
                ? `MPR ${getCricketMPR(leg.players[idx]).toFixed(2)}`
                : leg.practiceMode === 'cricket_count_up'
                  ? `MPR ${getPracticeMPR(leg.players[idx]).toFixed(2)}`
                  : `AVG ${(getPracticePPD(leg.players[idx]) * 3).toFixed(1)}`

          return (
            <div
              key={idx}
              className={`flex flex-col transition ${
                isCurrent ? 'opacity-100' : 'opacity-50'
              }`}
            >
              {/* Signature DARTSLIVE colored top indicator line */}
              <div
                className={`h-1.5 rounded-full mb-2.5 transition-all ${
                  isCurrent ? theme.bar : 'bg-slate-800'
                }`}
              />

              <div
                className={`flex items-center justify-between gap-3 ${
                  isRightAligned ? 'flex-row-reverse' : ''
                }`}
              >
                {/* Avatar + Nameplate */}
                <div
                  className={`flex items-center gap-2 min-w-0 ${
                    isRightAligned ? 'flex-row-reverse text-right' : ''
                  }`}
                >
                  <div className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-md bg-slate-200 text-slate-900 flex items-center justify-center">
                    <User className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`rounded-sm px-2.5 py-0.5 text-xs sm:text-sm font-black tracking-wide truncate ${
                        isCurrent
                          ? 'bg-white text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {player.name}
                    </div>
                    <div
                      className={`mt-1 flex items-center gap-2 text-[10px] font-mono text-slate-400 ${
                        isRightAligned ? 'justify-end' : ''
                      }`}
                    >
                      <span>{statLabel}</span>
                      {isMultiLeg && (
                        <span className="inline-flex items-center gap-1">
                          {Array.from({ length: match.legsToWin }).map(
                            (_, pipIdx) => (
                              <span
                                key={pipIdx}
                                className={`h-2 w-2 rounded-full ${
                                  pipIdx < match.legWins[idx]
                                    ? theme.pip
                                    : 'bg-slate-700'
                                }`}
                              />
                            ),
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Big Cabinet Footer Score */}
                <div className="text-4xl sm:text-5xl font-black tabular-nums tracking-tight text-white leading-none">
                  {scoreText}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function GamePlayView({
  match,
  canUndo,
  activeHit,
  hitPulseKey,
  testedSegmentKeys,
  autoAdvanceSec,
  autoAdvanceRemainingMs,
  autoAdvancePaused,
  onTogglePauseAutoAdvance,
  onThrowDart,
  onNextPlayer,
  onUndo,
  onStartNextLeg,
  onSelectDeciderGame,
  onRematch,
  onExitToLobby,
}: GamePlayViewProps) {
  const [manualBoardOpen, setManualBoardOpen] = useState(false)
  const [expiredHitKey, setExpiredHitKey] = useState<number>(0)

  // Show the 1.1s dartboard hit animation pop-up whenever a new dart lands
  // (skipped when user already has the manual virtual dartboard panel open)
  const shouldShowHitPopup =
    !manualBoardOpen &&
    activeHit !== null &&
    hitPulseKey > 0 &&
    hitPulseKey !== expiredHitKey &&
    match.activeLeg !== null

  useEffect(() => {
    if (!shouldShowHitPopup) return
    const timer = window.setTimeout(() => {
      setExpiredHitKey(hitPulseKey)
    }, 1100)
    return () => window.clearTimeout(timer)
  }, [shouldShowHitPopup, hitPulseKey])

  const isMultiLeg = match.legPlan.length > 1
  const leg = match.activeLeg
  const turnDarts = leg?.turnDarts ?? []
  const waitingForChange = leg?.waitingForChange ?? false
  const fatBull =
    leg?.kind === '01' || leg?.kind === 'practice'
      ? leg.fatBull
      : match.config.fatBull

  const ribbonStyle = !leg
    ? { bg: 'bg-amber-500 text-slate-950', title: 'DECIDER' }
    : leg.kind === '01'
      ? { bg: 'bg-red-600 text-white', title: String(leg.startScore) }
      : leg.kind === 'cricket'
        ? {
            bg: 'bg-blue-600 text-white',
            title:
              leg.variant === 'standard'
                ? 'STANDARD CRICKET'
                : leg.variant === 'cutthroat'
                  ? 'CUT-THROAT CRICKET'
                  : 'NO SCORE CRICKET',
          }
        : {
            bg: 'bg-emerald-600 text-white',
            title: getPracticeModeTitle(leg.practiceMode),
          }

  const stageBgClass = !leg
    ? 'from-slate-900 via-slate-950 to-black'
    : leg.kind === '01'
      ? 'from-red-950/35 via-slate-950 to-black'
      : leg.kind === 'cricket'
        ? 'from-sky-950/45 via-slate-950 to-black'
        : 'from-emerald-950/35 via-slate-950 to-black'

  return (
    <div className="space-y-3">
      {/* Slim Utility Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo 悔鏢
          </button>

          {leg && match.legWinnerIndex === null && (
            <>
              <button
                type="button"
                onClick={() => onThrowDart(createDartHit(0, 'MISS'))}
                disabled={waitingForChange}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition"
              >
                MISS (0)
              </button>
              <button
                type="button"
                onClick={onNextPlayer}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
              >
                換下一位
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {leg && match.legWinnerIndex === null && (
            <button
              type="button"
              onClick={() => setManualBoardOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                manualBoardOpen
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              {manualBoardOpen ? '關閉手動靶盤' : '手動點擊靶盤'}
            </button>
          )}

          <button
            type="button"
            onClick={onExitToLobby}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            回大廳
          </button>
        </div>
      </div>

      {/* Auto-Next Countdown / Waiting for CHANGE Banner */}
      {waitingForChange && match.legWinnerIndex === null && (() => {
        const countdownActive =
          autoAdvanceSec > 0 && autoAdvanceRemainingMs !== null
        const remainingSec = countdownActive
          ? Math.ceil(autoAdvanceRemainingMs / 1000)
          : 0
        const progressPct = countdownActive
          ? Math.max(
              0,
              Math.min(
                100,
                (autoAdvanceRemainingMs / (autoAdvanceSec * 1000)) * 100,
              ),
            )
          : 0

        return (
          <div className="relative overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-gradient-to-r from-amber-500/25 via-orange-500/20 to-amber-500/25 shadow-lg shadow-amber-500/15">
            <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-amber-300 shrink-0" />
                <span className="text-xs sm:text-sm font-black text-amber-100">
                  {leg?.kind === '01' && leg.turnBusted
                    ? 'BUST 爆分！請拔鏢'
                    : leg?.kind === 'practice' && leg.turnHalved
                      ? 'HALF-IT 分數減半！請拔鏢'
                      : '3 鏢已投完！請拔鏢'}
                  {countdownActive ? (
                    autoAdvancePaused ? (
                      <span className="ml-2 text-amber-300 font-mono">
                        （已暫停）
                      </span>
                    ) : (
                      <span className="ml-2 text-amber-300 font-mono">
                        — {remainingSec}s 後自動下一輪
                      </span>
                    )
                  ) : (
                    <span className="ml-2 text-amber-200/80 font-semibold">
                      （按靶上 CHANGE 換人）
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {autoAdvanceSec > 0 && (
                  <button
                    type="button"
                    onClick={onTogglePauseAutoAdvance}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300/40 bg-slate-950/60 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-slate-900 transition"
                  >
                    {autoAdvancePaused ? (
                      <>
                        <Play className="h-3 w-3" />
                        繼續
                      </>
                    ) : (
                      <>
                        <Pause className="h-3 w-3" />
                        暫停
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onNextPlayer}
                  className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-black text-slate-950 hover:bg-amber-300 transition"
                >
                  立即下一輪 →
                </button>
              </div>
            </div>

            {countdownActive && (
              <div className="h-1 w-full bg-slate-950/60">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-100 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>
        )
      })()}

      {/* Decider Choice Card (Leg 3 of BO3 or Leg 5 of BO5 Medley) */}
      {leg === null && match.matchWinnerIndex === null && (
        <div className="rounded-2xl border-2 border-amber-400/70 bg-gradient-to-br from-amber-500/20 via-slate-900 to-slate-950 p-6 sm:p-8 text-center space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-400/15 px-3.5 py-1 text-xs font-bold text-amber-200">
            <Swords className="h-4 w-4" />
            FINAL DECIDER LEG • LEG {match.currentLegIndex + 1}
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              決勝局！請選擇比賽項目
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              本局由{' '}
              <strong className="text-cyan-300">
                {match.config.players[match.legStarterIndex]}
              </strong>{' '}
              先攻
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg mx-auto">
            <button
              type="button"
              onClick={() => onSelectDeciderGame('01')}
              className="rounded-2xl border-2 border-red-500 bg-red-500/20 p-5 text-center hover:bg-red-500/30 transition"
            >
              <div className="text-2xl font-black text-white">
                {match.config.zeroOneStart} GAME
              </div>
              <div className="mt-1 text-xs text-slate-300">
                {match.config.outRule.toUpperCase()} OUT •{' '}
                {match.config.fatBull ? '50/50 Bull' : '25/50 Bull'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => onSelectDeciderGame('cricket')}
              className="rounded-2xl border-2 border-blue-500 bg-blue-500/20 p-5 text-center hover:bg-blue-500/30 transition"
            >
              <div className="text-2xl font-black text-white">CRICKET</div>
              <div className="mt-1 text-xs text-slate-300">
                {match.config.cricketVariant.toUpperCase()}
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Leg Winner / Match Champion Overlay Banner */}
      {match.legWinnerIndex !== null && (
        <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-500/25 via-rose-500/20 to-purple-600/25 p-6 text-center space-y-4 shadow-2xl shadow-amber-500/20">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-3.5 py-1 text-xs font-black text-slate-950">
            {match.matchWinnerIndex !== null ? (
              <>
                <Crown className="h-4 w-4" />
                MATCH CHAMPION
              </>
            ) : (
              <>
                <Trophy className="h-4 w-4" />
                LEG {match.currentLegIndex + 1} WINNER
              </>
            )}
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-white">
            🎉{' '}
            {leg?.kind === 'practice' && match.config.players.length === 1
              ? `${getPracticeModeTitle(leg.practiceMode)} 完成！${
                  leg.practiceMode === 'around_the_clock'
                    ? `${leg.players[0].dartsThrown} 鏢通關`
                    : `總分 ${leg.players[0].score}`
                }`
              : `${match.config.players[match.legWinnerIndex]} 獲勝！`}
          </h2>

          {isMultiLeg && (
            <div className="flex items-center justify-center gap-4 text-sm font-mono text-slate-200">
              {match.config.players.map((name, i) => (
                <span key={i} className="rounded-lg bg-slate-950/70 px-3 py-1">
                  {name}:{' '}
                  <strong className="text-amber-300">{match.legWins[i]}</strong>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {match.matchWinnerIndex === null ? (
              <button
                type="button"
                onClick={() => onStartNextLeg()}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm sm:text-base font-black text-slate-950 hover:bg-amber-300 transition"
              >
                進入第 {match.currentLegIndex + 2} 局 (Next Leg) →
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onRematch}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm sm:text-base font-black text-slate-950 hover:bg-cyan-300 transition"
                >
                  <RotateCcw className="h-4 w-4" />
                  再戰一場 (Rematch)
                </button>
                <button
                  type="button"
                  onClick={onExitToLobby}
                  className="rounded-xl border border-slate-600 bg-slate-900 px-5 py-3 text-sm font-bold text-slate-200 hover:bg-slate-800 transition"
                >
                  回遊戲大廳
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* === FULL-SCREEN DARTSLIVE CABINET STAGE === */}
      {leg && (
        <section
          className={`relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-b ${stageBgClass} shadow-2xl flex flex-col min-h-[500px] sm:min-h-[580px]`}
        >
          {/* Cabinet Top Bar: Left DARTSLIVE Mode Ribbon + Right Vertical 3-Dart Slots */}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-3 p-4 sm:p-5 pb-0">
            {/* Top-Left Ribbon Banner (like official DARTSLIVE 701 / STANDARD CRICKET) */}
            <div className="inline-flex flex-col items-start">
              <div
                className={`px-5 py-1.5 text-2xl sm:text-3xl font-black tracking-tight shadow-lg ${ribbonStyle.bg}`}
              >
                {ribbonStyle.title}
              </div>
              <div className="bg-black/70 border border-white/10 px-4 py-1 text-xs sm:text-sm font-mono font-bold tracking-wider text-slate-200 flex items-center gap-2.5">
                <span>
                  {leg.round}
                  {leg.maxRounds > 0 ? ` / ${leg.maxRounds}` : ''} ROUND
                </span>
                {isMultiLeg && (
                  <span className="text-amber-300">
                    • LEG {match.currentLegIndex + 1}/{match.legPlan.length}
                  </span>
                )}
                {leg.kind === '01' && (
                  <span className="text-slate-400 uppercase text-[11px]">
                    {leg.outRule} OUT
                  </span>
                )}
              </div>
            </div>

            {/* Top-Right Vertical 3-Dart Slots */}
            <DartSlotsColumn
              darts={turnDarts}
              fatBull={fatBull}
              isCricket={leg.kind === 'cricket'}
            />
          </div>

          {/* Center Scoreboard Stage */}
          <div className="relative flex-1 flex flex-col">
            {leg.kind === '01' ? (
              <ZeroOneCabinetStage state={leg} />
            ) : leg.kind === 'cricket' ? (
              <CricketCabinetStage state={leg} />
            ) : (
              <PracticeCabinetStage state={leg} />
            )}

            {/* === 1.1-SECOND DART HIT ANIMATION OVERLAY === */}
            {shouldShowHitPopup && activeHit && (
              <div
                key={`hit-popup-${hitPulseKey}`}
                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-950/78 backdrop-blur-sm p-4"
              >
                <div className="animate-hit-stage flex flex-col items-center gap-2 max-w-[360px] w-full">
                  <div className="w-full max-w-[320px]">
                    <InteractiveDartboard
                      activeHit={activeHit}
                      roundDarts={turnDarts}
                      hitPulseKey={hitPulseKey}
                      fatBull={fatBull}
                      testedSegmentKeys={testedSegmentKeys}
                      onSimulateHit={onThrowDart}
                      onSimulateChange={onNextPlayer}
                      interactive={false}
                      hideControls
                    />
                  </div>
                  <div className="inline-flex items-center gap-3 rounded-full border border-cyan-400/60 bg-slate-950/95 px-5 py-1.5 shadow-xl shadow-cyan-500/20">
                    <span className="text-xl sm:text-2xl font-black tracking-wide text-cyan-300 font-mono">
                      {activeHit.label}
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-white font-mono">
                      +{getHitScore(activeHit, fatBull)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Official DARTSLIVE Player Bar */}
          <CabinetBottomPlayerBar leg={leg} match={match} />
        </section>
      )}

      {/* Optional Manual Clickable Virtual Dartboard Drawer */}
      {manualBoardOpen && leg && match.legWinnerIndex === null && (
        <div className="rounded-2xl border border-cyan-500/40 bg-slate-900/90 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-cyan-300">
              手動點擊虛擬靶盤（測試或補分用）
            </span>
            <button
              type="button"
              onClick={() => setManualBoardOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <InteractiveDartboard
            activeHit={activeHit}
            roundDarts={turnDarts}
            hitPulseKey={hitPulseKey}
            fatBull={fatBull}
            testedSegmentKeys={testedSegmentKeys}
            onSimulateHit={onThrowDart}
            onSimulateChange={onNextPlayer}
            interactive
          />
        </div>
      )}
    </div>
  )
}
