import {
  ArrowRight,
  Crown,
  Eye,
  EyeOff,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Target,
  Timer,
  Trophy,
  Undo2,
} from 'lucide-react'
import { useState } from 'react'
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

const PLAYER_ACCENTS = [
  {
    border: 'border-cyan-400',
    ring: 'ring-cyan-400/30',
    bg: 'from-cyan-500/20 to-slate-900',
    text: 'text-cyan-300',
    badge: 'bg-cyan-400 text-slate-950',
    pip: 'bg-cyan-400',
  },
  {
    border: 'border-rose-400',
    ring: 'ring-rose-400/30',
    bg: 'from-rose-500/20 to-slate-900',
    text: 'text-rose-300',
    badge: 'bg-rose-500 text-white',
    pip: 'bg-rose-400',
  },
  {
    border: 'border-emerald-400',
    ring: 'ring-emerald-400/30',
    bg: 'from-emerald-500/20 to-slate-900',
    text: 'text-emerald-300',
    badge: 'bg-emerald-400 text-slate-950',
    pip: 'bg-emerald-400',
  },
  {
    border: 'border-amber-400',
    ring: 'ring-amber-400/30',
    bg: 'from-amber-500/20 to-slate-900',
    text: 'text-amber-300',
    badge: 'bg-amber-400 text-slate-950',
    pip: 'bg-amber-400',
  },
]

function ZeroOneScoreboard({ state }: { state: ZeroOneState }) {
  const activePlayer = state.players[state.currentPlayerIndex]
  const activeAccent =
    PLAYER_ACCENTS[state.currentPlayerIndex % PLAYER_ACCENTS.length]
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
    <div className="space-y-4">
      {/* Main Active Player Hero Score */}
      <div
        className={`rounded-2xl border-2 ${activeAccent.border} bg-gradient-to-br ${activeAccent.bg} p-5 shadow-xl`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`rounded-lg px-2.5 py-1 text-xs font-black ${activeAccent.badge}`}
            >
              P{state.currentPlayerIndex + 1}
            </span>
            <span className="text-lg sm:text-xl font-bold text-white">
              {activePlayer.name}
            </span>
            {!activePlayer.hasEntered && (
              <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 uppercase">
                需 {state.inRule} IN 起鏢
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs font-mono text-slate-300">
            <span>
              ROUND{' '}
              <strong className="text-white">
                {state.round}
                {state.maxRounds > 0 ? ` / ${state.maxRounds}` : ''}
              </strong>
            </span>
            <span className="uppercase text-slate-400">
              {state.outRule} OUT • {state.fatBull ? '50/50' : '25/50'}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-baseline gap-4">
            <div className="text-6xl sm:text-8xl font-black tabular-nums tracking-tighter text-white leading-none">
              {activePlayer.score}
            </div>
            {state.turnBusted && (
              <span className="rounded-xl bg-rose-500 px-3.5 py-1.5 text-lg sm:text-2xl font-black tracking-wider text-white animate-pulse">
                BUST!
              </span>
            )}
          </div>

          <div className="flex gap-4 text-right">
            <div>
              <div className="text-[11px] uppercase text-slate-400">PPD</div>
              <div className="text-xl font-bold font-mono text-cyan-300">
                {getZeroOnePPD(activePlayer).toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-slate-400">
                3-Dart Avg
              </div>
              <div className="text-xl font-bold font-mono text-emerald-300">
                {getZeroOnePPR(activePlayer).toFixed(1)}
              </div>
            </div>
          </div>
        </div>

        {/* Live Checkout Suggestion */}
        {checkout && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2">
            <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
            <span className="text-xs font-bold text-amber-200">結鏢建議：</span>
            <div className="flex items-center gap-1.5">
              {checkout.map((step, i) => (
                <span key={i} className="inline-flex items-center gap-1.5">
                  <span className="rounded-md bg-amber-400 px-2 py-0.5 text-xs font-black text-slate-950 font-mono">
                    {step}
                  </span>
                  {i < checkout.length - 1 && (
                    <ArrowRight className="h-3 w-3 text-amber-300" />
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 3-Dart Turn Slots */}
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="flex items-center justify-between mb-2 text-xs">
            <span className="text-slate-300 font-semibold">本輪飛鏢</span>
            <span className="text-slate-300">
              本輪得分：
              <strong className="ml-1 text-base font-black text-emerald-300 tabular-nums">
                {state.turnBusted ? 'BUST (0)' : roundTotal}
              </strong>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((slot) => {
              const dart = state.turnDarts[slot]
              return (
                <div
                  key={slot}
                  className={`rounded-xl border px-3 py-2 text-center ${
                    dart
                      ? 'border-white/25 bg-slate-950/75'
                      : 'border-white/10 bg-slate-950/35'
                  }`}
                >
                  <div className="text-[10px] text-slate-400">
                    DART {slot + 1}
                  </div>
                  <div className="text-lg font-black text-white">
                    {dart ? dart.shortLabel : '—'}
                  </div>
                  <div className="text-xs font-mono text-cyan-300">
                    {dart ? `-${getHitScore(dart, state.fatBull)}` : ''}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* All Players Strip */}
      <div
        className={`grid gap-2.5 ${
          state.players.length <= 2
            ? 'grid-cols-2'
            : state.players.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-4'
        }`}
      >
        {state.players.map((p, idx) => {
          const isCurrent = idx === state.currentPlayerIndex
          const accent = PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length]
          return (
            <div
              key={idx}
              className={`rounded-xl border p-3 transition ${
                isCurrent
                  ? `${accent.border} bg-slate-900 ring-2 ${accent.ring}`
                  : 'border-slate-800 bg-slate-900/50 opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-200 truncate">
                  {p.name}
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  PPD {getZeroOnePPD(p).toFixed(1)}
                </span>
              </div>
              <div className="mt-1 text-3xl font-black tabular-nums text-white">
                {p.score}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function CricketScoreboard({ state }: { state: CricketState }) {
  const activePlayer = state.players[state.currentPlayerIndex]
  const activeAccent =
    PLAYER_ACCENTS[state.currentPlayerIndex % PLAYER_ACCENTS.length]

  return (
    <div className="space-y-4">
      {/* Top Status + 3-Dart Turn Strip */}
      <div
        className={`rounded-2xl border-2 ${activeAccent.border} bg-gradient-to-br ${activeAccent.bg} p-4`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-lg px-2.5 py-0.5 text-xs font-black ${activeAccent.badge}`}
            >
              P{state.currentPlayerIndex + 1}
            </span>
            <span className="text-base sm:text-lg font-bold text-white">
              {activePlayer.name}
            </span>
            <span className="rounded-full bg-slate-950/60 border border-white/15 px-2.5 py-0.5 text-[11px] font-mono text-emerald-300">
              MPR {getCricketMPR(activePlayer).toFixed(2)}
            </span>
          </div>
          <div className="text-xs font-mono text-slate-300">
            ROUND{' '}
            <strong className="text-white">
              {state.round}
              {state.maxRounds > 0 ? ` / ${state.maxRounds}` : ''}
            </strong>{' '}
            •{' '}
            <span className="uppercase text-emerald-300">
              {state.variant === 'standard'
                ? 'STANDARD'
                : state.variant === 'cutthroat'
                  ? 'CUT-THROAT'
                  : 'NO SCORE'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((slot) => {
            const dart = state.turnDarts[slot]
            return (
              <div
                key={slot}
                className={`rounded-xl border px-2.5 py-1.5 text-center ${
                  dart
                    ? 'border-white/25 bg-slate-950/75'
                    : 'border-white/10 bg-slate-950/35'
                }`}
              >
                <div className="text-[10px] text-slate-400">DART {slot + 1}</div>
                <div className="text-base font-black text-white">
                  {dart ? dart.shortLabel : '—'}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Classic DARTSLIVE Cricket Matrix */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden">
        {/* Player Column Headers */}
        <div
          className="grid border-b border-slate-800 bg-slate-950/80"
          style={{
            gridTemplateColumns: `80px repeat(${state.players.length}, minmax(0, 1fr))`,
          }}
        >
          <div className="p-3 flex items-center justify-center text-xs font-bold text-slate-400">
            TARGET
          </div>
          {state.players.map((p, idx) => {
            const isCurrent = idx === state.currentPlayerIndex
            const accent = PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length]
            return (
              <div
                key={idx}
                className={`p-3 text-center border-l border-slate-800 transition ${
                  isCurrent ? 'bg-slate-800/70' : ''
                }`}
              >
                <div
                  className={`text-xs font-bold truncate ${
                    isCurrent ? accent.text : 'text-slate-300'
                  }`}
                >
                  {p.name}
                </div>
                <div className="mt-0.5 text-2xl sm:text-3xl font-black tabular-nums text-white">
                  {state.variant === 'noscore' ? '—' : p.score}
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  MPR {getCricketMPR(p).toFixed(2)}
                </div>
              </div>
            )
          })}
        </div>

        {/* 7 Target Rows: 20, 19, 18, 17, 16, 15, BULL */}
        {CRICKET_TARGETS.map((target) => {
          const allClosed = isTargetClosedByAll(state.players, target)
          return (
            <div
              key={target}
              className={`grid items-center border-b last:border-b-0 border-slate-800/80 transition ${
                allClosed ? 'bg-slate-950/60 opacity-45' : 'hover:bg-slate-800/30'
              }`}
              style={{
                gridTemplateColumns: `80px repeat(${state.players.length}, minmax(0, 1fr))`,
              }}
            >
              <div className="py-2.5 px-2 text-center">
                <span
                  className={`inline-block font-black text-lg sm:text-xl font-mono ${
                    allClosed
                      ? 'line-through text-slate-600'
                      : target === 25
                        ? 'text-rose-400'
                        : 'text-white'
                  }`}
                >
                  {target === 25 ? 'BULL' : target}
                </span>
              </div>

              {state.players.map((p, idx) => {
                const isCurrent = idx === state.currentPlayerIndex
                const accent = PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length]
                return (
                  <div
                    key={idx}
                    className={`py-2 flex items-center justify-center border-l border-slate-800/80 ${
                      isCurrent && !allClosed ? 'bg-slate-800/35' : ''
                    }`}
                  >
                    <CricketMarkIcon
                      marks={p.marks[target]}
                      isClosedByAll={allClosed}
                      accentClass={accent.text}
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

function PracticeScoreboard({ state }: { state: PracticeState }) {
  const activePlayer = state.players[state.currentPlayerIndex]
  const activeAccent =
    PLAYER_ACCENTS[state.currentPlayerIndex % PLAYER_ACCENTS.length]
  const targetLabel = getPracticeRoundTargetLabel(state)

  return (
    <div className="space-y-4">
      {/* Active Player Hero Card */}
      <div
        className={`rounded-2xl border-2 ${activeAccent.border} bg-gradient-to-br ${activeAccent.bg} p-5 shadow-xl`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`rounded-lg px-2.5 py-1 text-xs font-black ${activeAccent.badge}`}
            >
              P{state.currentPlayerIndex + 1}
            </span>
            <span className="text-lg sm:text-xl font-bold text-white">
              {activePlayer.name}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono text-slate-300">
            <span>
              ROUND{' '}
              <strong className="text-white">
                {state.round} / {state.maxRounds}
              </strong>
            </span>
            <span className="text-emerald-300 font-bold">
              {getPracticeModeTitle(state.practiceMode)}
            </span>
          </div>
        </div>

        {/* Big Score + Current Target Banner */}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-baseline gap-4">
            <div className="text-6xl sm:text-8xl font-black tabular-nums tracking-tighter text-white leading-none">
              {state.practiceMode === 'around_the_clock'
                ? `${activePlayer.score}/21`
                : activePlayer.score}
            </div>
            {state.turnHalved && (
              <span className="rounded-xl bg-rose-500 px-3 py-1.5 text-base sm:text-xl font-black tracking-wider text-white animate-pulse">
                HALF-IT! 分數減半
              </span>
            )}
          </div>

          <div className="flex flex-col items-end gap-1.5">
            {state.practiceMode !== 'count_up' && (
              <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-1.5 text-right">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  TARGET
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono text-white">
                  {targetLabel}
                </div>
              </div>
            )}

            <div className="flex gap-4 text-right">
              {state.practiceMode === 'cricket_count_up' ? (
                <div>
                  <div className="text-[11px] uppercase text-slate-400">
                    MPR
                  </div>
                  <div className="text-xl font-bold font-mono text-sky-300">
                    {getPracticeMPR(activePlayer).toFixed(2)}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-[11px] uppercase text-slate-400">
                    {state.practiceMode === 'around_the_clock'
                      ? 'DARTS'
                      : '3-DART AVG'}
                  </div>
                  <div className="text-xl font-bold font-mono text-emerald-300">
                    {state.practiceMode === 'around_the_clock'
                      ? activePlayer.dartsThrown
                      : (getPracticePPD(activePlayer) * 3).toFixed(1)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 3-Dart Turn Slots */}
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="flex items-center justify-between mb-2 text-xs">
            <span className="text-slate-300 font-semibold">本輪飛鏢</span>
            <span className="text-slate-300">
              本輪得分：
              <strong className="ml-1 text-base font-black text-emerald-300 tabular-nums">
                {state.turnHalved ? 'HALVED!' : `+${state.turnPoints}`}
              </strong>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((slot) => {
              const dart = state.turnDarts[slot]
              return (
                <div
                  key={slot}
                  className={`rounded-xl border px-3 py-2 text-center ${
                    dart
                      ? 'border-white/25 bg-slate-950/75'
                      : 'border-white/10 bg-slate-950/35'
                  }`}
                >
                  <div className="text-[10px] text-slate-400">
                    DART {slot + 1}
                  </div>
                  <div className="text-lg font-black text-white">
                    {dart ? dart.shortLabel : '—'}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Mode-Specific Visual Progress Board */}
      {state.practiceMode === 'count_up' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="text-xs font-bold text-slate-400 uppercase mb-2.5">
            8 輪得分進度（ROUND SCORES）
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {Array.from({ length: 8 }, (_, idx) => {
              const val = activePlayer.roundScores[idx]
              const isCurrent = idx + 1 === state.round
              return (
                <div
                  key={idx}
                  className={`rounded-xl border py-2 px-1 text-center ${
                    isCurrent
                      ? 'border-emerald-400 bg-emerald-500/20'
                      : val !== undefined
                        ? 'border-slate-700 bg-slate-950'
                        : 'border-slate-800/70 bg-slate-950/40 opacity-50'
                  }`}
                >
                  <div className="text-[10px] font-mono text-slate-400">
                    R{idx + 1}
                  </div>
                  <div className="text-base font-black font-mono text-white">
                    {val !== undefined ? val : isCurrent ? state.turnPoints : '—'}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {state.practiceMode === 'cricket_count_up' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="text-xs font-bold text-slate-400 uppercase mb-2.5">
            CRICKET COUNT-UP 目標進度（20 → 15 → BULL → ALL）
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {CRICKET_COUNT_UP_TARGETS.map((entry, idx) => {
              const val = activePlayer.roundScores[idx]
              const isCurrent = entry.round === state.round
              return (
                <div
                  key={entry.round}
                  className={`rounded-xl border py-2 px-1 text-center ${
                    isCurrent
                      ? 'border-sky-400 bg-sky-500/25 shadow shadow-sky-500/20'
                      : val !== undefined
                        ? 'border-slate-700 bg-slate-950'
                        : 'border-slate-800/70 bg-slate-950/40 opacity-55'
                  }`}
                >
                  <div className="text-[10px] font-bold text-sky-300">
                    {entry.targetNumber === 'ALL' ? 'ALL' : entry.label}
                  </div>
                  <div className="text-base font-black font-mono text-white">
                    {val !== undefined ? val : isCurrent ? state.turnPoints : '—'}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {state.practiceMode === 'shoot_out' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold text-slate-400 uppercase">
              SHOOT OUT 目標盤（亮色為已擊破，下次倍率 ×
              {activePlayer.hitTargets.length + 1}）
            </span>
            <span className="text-xs font-mono text-emerald-300">
              {activePlayer.hitTargets.length} / 21
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {[...Array.from({ length: 20 }, (_, i) => i + 1), 25].map((num) => {
              const hit = activePlayer.hitTargets.includes(num)
              return (
                <div
                  key={num}
                  className={`rounded-lg border py-1.5 text-center text-xs font-black font-mono transition ${
                    hit
                      ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 line-through opacity-60'
                      : 'border-slate-700 bg-slate-950 text-white'
                  }`}
                >
                  {num === 25 ? 'BULL' : num}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {state.practiceMode === 'half_it' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="text-xs font-bold text-slate-400 uppercase mb-2.5">
            HALF-IT 9 輪關卡（3 鏢全空分數直接砍半！）
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
            {HALF_IT_ROUNDS.map((t, idx) => {
              const val = activePlayer.roundScores[idx]
              const isCurrent = idx + 1 === state.round
              return (
                <div
                  key={idx}
                  className={`rounded-xl border py-2 px-1 text-center ${
                    isCurrent
                      ? 'border-orange-400 bg-orange-500/25'
                      : val !== undefined
                        ? 'border-slate-700 bg-slate-950'
                        : 'border-slate-800/70 bg-slate-950/40 opacity-55'
                  }`}
                >
                  <div className="text-[10px] font-bold text-orange-300 truncate">
                    {t.type === 'double'
                      ? 'DBL'
                      : t.type === 'triple'
                        ? 'TPL'
                        : t.label}
                  </div>
                  <div className="text-sm font-black font-mono text-white">
                    {val !== undefined ? `+${val}` : isCurrent ? 'NOW' : '—'}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {state.practiceMode === 'around_the_clock' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="text-xs font-bold text-slate-400 uppercase mb-2.5">
            AROUND THE CLOCK 進度（1 → 20 → BULL）
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {[...Array.from({ length: 20 }, (_, i) => i + 1), 25].map((num) => {
              const cleared =
                activePlayer.clockTarget === 26 ||
                (num === 25 ? false : num < activePlayer.clockTarget)
              const isTarget = activePlayer.clockTarget === num
              return (
                <div
                  key={num}
                  className={`rounded-lg border py-1.5 text-center text-xs font-black font-mono transition ${
                    isTarget
                      ? 'border-cyan-400 bg-cyan-500/30 text-white ring-2 ring-cyan-400/50 animate-pulse'
                      : cleared
                        ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-800 bg-slate-950 text-slate-500'
                  }`}
                >
                  {num === 25 ? 'BULL' : num}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Multi-player strip if >1 player */}
      {state.players.length > 1 && (
        <div
          className={`grid gap-2.5 ${
            state.players.length === 2
              ? 'grid-cols-2'
              : state.players.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {state.players.map((p, idx) => {
            const isCurrent = idx === state.currentPlayerIndex
            const accent = PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length]
            return (
              <div
                key={idx}
                className={`rounded-xl border p-3 transition ${
                  isCurrent
                    ? `${accent.border} bg-slate-900 ring-2 ${accent.ring}`
                    : 'border-slate-800 bg-slate-900/50 opacity-80'
                }`}
              >
                <div className="text-xs font-bold text-slate-200 truncate">
                  {p.name}
                </div>
                <div className="mt-1 text-3xl font-black tabular-nums text-white">
                  {state.practiceMode === 'around_the_clock'
                    ? `${p.score}/21`
                    : p.score}
                </div>
              </div>
            )
          })}
        </div>
      )}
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
  const [showBoard, setShowBoard] = useState(true)

  const isMultiLeg = match.legPlan.length > 1
  const leg = match.activeLeg
  const turnDarts = leg?.turnDarts ?? []
  const waitingForChange = leg?.waitingForChange ?? false
  const fatBull =
    leg?.kind === '01' || leg?.kind === 'practice'
      ? leg.fatBull
      : match.config.fatBull

  const currentLegTitle = !leg
    ? 'DECIDER CHOICE'
    : leg.kind === '01'
      ? `${leg.startScore} GAME`
      : leg.kind === 'cricket'
        ? 'CRICKET'
        : getPracticeModeTitle(leg.practiceMode)

  return (
    <div className="space-y-4">
      {/* Match & Controls Top Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            {isMultiLeg ? (
              <Swords className="h-4 w-4 text-amber-400" />
            ) : (
              <Target className="h-4 w-4 text-cyan-400" />
            )}
            <span className="text-sm font-black tracking-wide text-white">
              {isMultiLeg
                ? `LEG ${match.currentLegIndex + 1} / ${match.legPlan.length} • ${currentLegTitle}`
                : currentLegTitle}
            </span>
          </div>

          {/* Leg Score Pips for 3-Leg / 5-Leg Match */}
          {isMultiLeg && (
            <div className="flex flex-wrap items-center gap-2.5 pl-2 border-l border-slate-700">
              {match.config.players.map((name, idx) => {
                const accent = PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length]
                const wins = match.legWins[idx]
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1"
                  >
                    <span className="text-xs font-bold text-slate-300">
                      {name}
                    </span>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: match.legsToWin }).map((_, pipIdx) => (
                        <span
                          key={pipIdx}
                          className={`h-2.5 w-2.5 rounded-full ${
                            pipIdx < wins ? accent.pip : 'bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo 悔鏢
          </button>

          {leg && match.legWinnerIndex === null && (
            <button
              type="button"
              onClick={() => onThrowDart(createDartHit(0, 'MISS'))}
              disabled={waitingForChange}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition"
            >
              MISS (0)
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowBoard((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
          >
            {showBoard ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                隱藏靶盤
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                顯示靶盤
              </>
            )}
          </button>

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

      {/* Waiting for CHANGE Banner with Auto-Next Countdown */}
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
            <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Timer className="h-5 w-5 text-amber-300 shrink-0" />
                <span className="text-sm sm:text-base font-black text-amber-100">
                  {leg?.kind === '01' && leg.turnBusted
                    ? 'BUST 爆分！請拔鏢'
                    : leg?.kind === 'practice' && leg.turnHalved
                      ? 'HALF-IT 分數減半！請拔鏢'
                      : '3 鏢已投完！請拔鏢'}
                  {countdownActive ? (
                    autoAdvancePaused ? (
                      <span className="ml-2 text-amber-300 font-mono">
                        （已暫停自動下一輪）
                      </span>
                    ) : (
                      <span className="ml-2 text-amber-300 font-mono">
                        — {remainingSec}s 後自動下一輪
                      </span>
                    )
                  ) : (
                    <span className="ml-2 text-amber-200/80 text-xs sm:text-sm font-semibold">
                      （按靶上 CHANGE 鍵或點右側換人）
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {autoAdvanceSec > 0 && (
                  <button
                    type="button"
                    onClick={onTogglePauseAutoAdvance}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300/40 bg-slate-950/60 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-slate-900 transition"
                  >
                    {autoAdvancePaused ? (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        繼續
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        暫停
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onNextPlayer}
                  className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs sm:text-sm font-black text-slate-950 hover:bg-amber-300 active:scale-95 transition"
                >
                  立即下一輪 →
                </button>
              </div>
            </div>

            {/* Shrinking countdown progress bar */}
            {countdownActive && (
              <div className="h-1.5 w-full bg-slate-950/60">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-100 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>
        )
      })()}

      {/* Decider Choice Modal Card (for Leg 3 of BO3 or Leg 5 of BO5 Medley) */}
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
              className="rounded-2xl border-2 border-cyan-400 bg-cyan-500/20 p-5 text-center hover:bg-cyan-500/30 transition"
            >
              <div className="text-2xl font-black text-cyan-200">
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
              className="rounded-2xl border-2 border-emerald-400 bg-emerald-500/20 p-5 text-center hover:bg-emerald-500/30 transition"
            >
              <div className="text-2xl font-black text-emerald-200">CRICKET</div>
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
              ? `${getPracticeModeTitle(leg.practiceMode)} 完成！總分 ${
                  leg.practiceMode === 'around_the_clock'
                    ? `${leg.players[0].dartsThrown} 鏢通關`
                    : leg.players[0].score
                }`
              : `${match.config.players[match.legWinnerIndex]} 獲勝！`}
          </h2>

          {isMultiLeg && (
            <div className="flex items-center justify-center gap-4 text-sm font-mono text-slate-200">
              {match.config.players.map((name, i) => (
                <span key={i} className="rounded-lg bg-slate-950/70 px-3 py-1">
                  {name}: <strong className="text-amber-300">{match.legWins[i]}</strong>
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

      {/* Main Content Grid: Scoreboard + Optional Live Animated Dartboard */}
      {leg && (
        <div
          className={`grid grid-cols-1 gap-5 items-start ${
            showBoard ? 'lg:grid-cols-12' : ''
          }`}
        >
          <div className={showBoard ? 'lg:col-span-7' : ''}>
            {leg.kind === '01' ? (
              <ZeroOneScoreboard state={leg} />
            ) : leg.kind === 'cricket' ? (
              <CricketScoreboard state={leg} />
            ) : (
              <PracticeScoreboard state={leg} />
            )}

            {/* Quick Early Change Button (for e.g. missed dart / skip remaining) */}
            {!waitingForChange && match.legWinnerIndex === null && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={onNextPlayer}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
                >
                  提早換下一位 (Change)
                </button>
              </div>
            )}
          </div>

          {showBoard && (
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-slate-200">
                  即時飛鏢落點動畫（也可點擊補分）
                </span>
                <span className="font-mono">
                  {waitingForChange ? '等待 CHANGE' : `${turnDarts.length}/3 鏢`}
                </span>
              </div>
              <InteractiveDartboard
                activeHit={activeHit}
                roundDarts={turnDarts}
                hitPulseKey={hitPulseKey}
                fatBull={fatBull}
                testedSegmentKeys={testedSegmentKeys}
                onSimulateHit={onThrowDart}
                onSimulateChange={onNextPlayer}
                interactive={match.legWinnerIndex === null}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
