import {
  ArrowRight,
  BarChart3,
  Bluetooth,
  Crown,
  Gamepad2,
  LogOut,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  Timer,
  Trophy,
  Undo2,
  User,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createDartHit } from '../board/dartsliveProtocol'
import { getHitScore, type DartHit } from '../board/types'
import { getCheckoutSuggestion } from '../game/checkout'
import { getCricketMPR, isTargetClosedByAll } from '../game/cricketEngine'
import {
  getVoiceVolume,
  setVoiceVolume,
  speakEnglish,
} from '../utils/announcer'
import { getSfxVolume, playSlotSound, setSfxVolume } from '../utils/sound'
import {
  getPartyModeChineseName,
  getPartyModeTitle,
} from '../game/partyEngine'
import {
  CRICKET_COUNT_UP_TARGETS,
  formatAroundTheClockTarget,
  getAroundTheClockTargets,
  getAroundTheClockTotalTargets,
  getAroundTheClockVariantMeta,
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
import { getFlightFromRating } from '../game/rating'
import {
  buildLegDetailSnapshot,
  type RatingStatsMode,
} from '../storage/userRecords'
import { CricketMarkIcon } from './CricketMarkIcon'
import { DeciderLegCard } from './DeciderLegCard'
import { InteractiveDartboard } from './InteractiveDartboard'
import { PartyCabinetStage } from './PartyCabinetStage'
import { PlayerAvatar } from './PlayerAvatar'
import { AnimatedCounter } from './ReactBitsUI'
import { SessionDetailModal } from './SessionDetailModal'

export interface GameSystemControls {
  connectionLabel: string
  connectionCls: string
  onConnectionClick: () => void
  soundEnabled: boolean
  onToggleSound: () => void
  onOpenSoundSettings: () => void
  voiceEnabled: boolean
  onToggleVoice: () => void
  onCycleAutoAdvance: () => void
  wakeLockSupported: boolean
  wakeLockEnabled: boolean
  wakeLockActive: boolean
  onToggleWakeLock: () => void
  fullscreenSupported: boolean
  fullscreenActive: boolean
  onToggleFullscreen: () => void
}

export interface TurnTransitionInfo {
  key: number
  playerIndex: number
  playerName: string
  avatarDataUrl?: string
  round: number
  maxRounds: number
  isFinalRound: boolean
  isSolo: boolean
}

export interface OnlineMatchHudInfo {
  roomCode: string
  localPlayerIndex: 0 | 1
  isMyTurn: boolean
  peerOnline: boolean
  isHost: boolean
  lockedNotice: string | null
}

interface GamePlayViewProps {
  match: MatchState
  playerAvatars?: Array<string | undefined>
  canUndo: boolean
  activeHit: DartHit | null
  hitPulseKey: number
  turnTransition?: TurnTransitionInfo | null
  deciderBullHits: DartHit[]
  onResetDeciderBullHits: () => void
  testedSegmentKeys: Set<string>
  autoAdvanceSec: number
  autoAdvanceRemainingMs: number | null
  autoAdvancePaused: boolean
  onTogglePauseAutoAdvance: () => void
  onThrowDart: (hit: DartHit) => void
  onNextPlayer: () => void
  onUndo: () => void
  onStartNextLeg: (chosenType?: LegGameType) => void
  onSelectDeciderGame: (gameType: LegGameType, starterIndex: number) => void
  onRematch: () => void
  onExitToLobby: () => void
  systemControls?: GameSystemControls
  onlineHud?: OnlineMatchHudInfo | null
  ratingStatsMode?: RatingStatsMode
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

const LONG_PRESS_UNDO_MS = 550

/** Official DARTSLIVE-style bold italic hit label & color for the 3-dart right rail */
function formatCabinetDartSlot(hit: DartHit): {
  text: string
  textCls: string
  borderCls: string
} {
  switch (hit.ring) {
    case 'INNER_BULL':
      return {
        text: 'D-BULL',
        textCls: 'text-amber-300',
        borderCls: 'border-amber-400/70 bg-amber-500/15',
      }
    case 'OUTER_BULL':
      return {
        text: 'BULL',
        textCls: 'text-amber-300',
        borderCls: 'border-amber-400/60 bg-amber-500/12',
      }
    case 'TRIPLE':
      return {
        text: `TRIPLE ${hit.number}`,
        textCls: 'text-yellow-300',
        borderCls: 'border-yellow-400/60 bg-yellow-500/12',
      }
    case 'DOUBLE':
      return {
        text: `DOUBLE ${hit.number}`,
        textCls: 'text-sky-300',
        borderCls: 'border-sky-400/60 bg-sky-500/12',
      }
    case 'INNER_SINGLE':
    case 'OUTER_SINGLE':
      return {
        text: `SINGLE ${hit.number}`,
        textCls: 'text-white',
        borderCls: 'border-white/30 bg-white/[0.08]',
      }
    case 'MISS':
      return {
        text: 'MISS',
        textCls: 'text-slate-400',
        borderCls: 'border-white/15 bg-black/60',
      }
  }
}

function InGameVolumeSliders() {
  const [voiceVol, setVoiceVol] = useState<number>(() =>
    Math.round(getVoiceVolume() * 100),
  )
  const [sfxVol, setSfxVol] = useState<number>(() =>
    Math.round(getSfxVolume() * 100),
  )

  return (
    <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950/80 p-3">
      <div className="flex items-center gap-2.5">
        <Mic className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] mb-0.5">
            <span className="font-bold text-slate-300">播報人聲音量</span>
            <span className="font-mono font-bold text-emerald-300">
              {voiceVol}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={voiceVol}
            onChange={(e) => {
              const v = Number(e.target.value)
              setVoiceVol(v)
              setVoiceVolume(v / 100)
            }}
            aria-label="播報人聲音量"
            className="w-full accent-emerald-400 cursor-pointer h-1.5"
          />
        </div>
        <button
          type="button"
          onClick={() => speakEnglish('One hundred')}
          className="shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25 transition"
        >
          試聽
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        <Volume2 className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] mb-0.5">
            <span className="font-bold text-slate-300">區塊特效音量</span>
            <span className="font-mono font-bold text-cyan-300">{sfxVol}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={sfxVol}
            onChange={(e) => {
              const v = Number(e.target.value)
              setSfxVol(v)
              setSfxVolume(v / 100)
            }}
            aria-label="區塊特效音量"
            className="w-full accent-cyan-400 cursor-pointer h-1.5"
          />
        </div>
        <button
          type="button"
          onClick={() => playSlotSound('triple')}
          className="shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
        >
          試聽
        </button>
      </div>
    </div>
  )
}

/**
 * Top-right 3-dart slots block.
 * Long-pressing (~0.55s) anywhere on this block triggers Undo with visual progress feedback.
 */
function DartSlotsColumn({
  darts,
  fatBull,
  isCricket,
  canUndo,
  onUndo,
}: {
  darts: DartHit[]
  fatBull: boolean
  isCricket: boolean
  canUndo: boolean
  onUndo: () => void
}) {
  const [holdProgress, setHoldProgress] = useState(0)
  const [justUndid, setJustUndid] = useState(false)
  const holdTimerRef = useRef<number | null>(null)
  const undoFlashRef = useRef<number | null>(null)

  const cancelHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current)
      holdTimerRef.current = null
    }
    setHoldProgress(0)
  }

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearInterval(holdTimerRef.current)
      }
      if (undoFlashRef.current !== null) {
        window.clearTimeout(undoFlashRef.current)
      }
    }
  }, [])

  const startHold = () => {
    if (!canUndo) return
    cancelHold()
    const startedAt = Date.now()
    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startedAt
      const pct = Math.min(100, (elapsed / LONG_PRESS_UNDO_MS) * 100)
      setHoldProgress(pct)
      if (elapsed >= LONG_PRESS_UNDO_MS) {
        cancelHold()
        onUndo()
        setJustUndid(true)
        if (undoFlashRef.current !== null) {
          window.clearTimeout(undoFlashRef.current)
        }
        undoFlashRef.current = window.setTimeout(() => {
          setJustUndid(false)
          undoFlashRef.current = null
        }, 700)
      }
    }, 30)
  }

  return (
    <div
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onContextMenu={(e) => e.preventDefault()}
      title={canUndo ? '長按此區塊觸發 Undo 悔鏢' : '尚無可悔鏢紀錄'}
      className={`relative select-none touch-none rounded-xl border p-2 transition w-full sm:w-52 md:w-60 shrink-0 ${
        holdProgress > 0
          ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/20'
          : justUndid
            ? 'border-emerald-400 bg-emerald-500/15'
            : canUndo
              ? 'border-white/15 bg-[#0a0b10]/92 cursor-pointer hover:border-red-500/60'
              : 'border-white/10 bg-[#0a0b10]/85'
      }`}
    >
      <div className="flex flex-row sm:flex-col gap-2">
        {[0, 1, 2].map((slot) => {
          const dart = darts[slot]
          const formatted = dart ? formatCabinetDartSlot(dart) : null
          return (
            <div
              key={slot}
              className={`flex-1 sm:flex-none rounded-lg border px-3 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2 transition ${
                formatted
                  ? `${formatted.borderCls} shadow-md`
                  : 'border-white/10 bg-black/60'
              }`}
            >
              {dart && formatted ? (
                <>
                  <span
                    className={`text-base sm:text-xl md:text-2xl font-black italic tracking-wide truncate ${formatted.textCls}`}
                  >
                    {formatted.text}
                  </span>
                  {!isCricket && (
                    <span className="shrink-0 text-sm sm:text-lg md:text-xl font-mono font-black tabular-nums text-slate-200">
                      {getHitScore(dart, fatBull)}
                    </span>
                  )}
                </>
              ) : (
                <span className="w-full text-center text-lg sm:text-2xl italic font-serif text-slate-500">
                  {slot + 1}
                </span>
              )}
            </div>
          )
        })}
      </div>

      {/* Long-press Undo hint & progress bar */}
      <div className="mt-1.5 flex items-center justify-center gap-1 text-[11px] font-bold">
        {justUndid ? (
          <span className="text-emerald-300">✓ 已悔鏢 Undo</span>
        ) : holdProgress > 0 ? (
          <span className="text-amber-300">持續按住觸發 Undo…</span>
        ) : (
          <span
            className={`inline-flex items-center gap-1 ${
              canUndo ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            <Undo2 className="h-3 w-3" />
            長按悔鏢 Undo
          </span>
        )}
      </div>

      {holdProgress > 0 && (
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
          <div
            className="h-full bg-amber-400 transition-[width] duration-30 ease-linear"
            style={{ width: `${holdProgress}%` }}
          />
        </div>
      )}
    </div>
  )
}

function RoundHistoryRail({ leg }: { leg: ActiveLegState }) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const activeIdx = leg.currentPlayerIndex
  const activePlayer = leg.players[activeIdx]
  const theme = CABINET_PLAYER_THEMES[activeIdx % CABINET_PLAYER_THEMES.length]

  const playerHistory = leg.history.filter((r) => r.playerIndex === activeIdx)
  const hasCurrentEntryInHistory = playerHistory.some(
    (r) => r.round === leg.round,
  )

  useEffect(() => {
    const el = scrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [playerHistory.length, leg.round, activeIdx, leg.turnDarts.length])

  const liveValueText = (() => {
    if (leg.kind === '01') {
      if (leg.turnBusted) return 'BUST'
      if (leg.turnDarts.length === 0) return '—'
      const sum = leg.turnDarts.reduce(
        (acc, d) => acc + getHitScore(d, leg.fatBull),
        0,
      )
      return String(sum)
    }
    if (leg.kind === 'cricket') {
      if (leg.turnDarts.length === 0) return '—'
      return leg.turnPoints > 0
        ? `${leg.turnMarks}M (+${leg.turnPoints})`
        : `${leg.turnMarks}M`
    }
    if (leg.kind === 'party') {
      if (leg.triggeredBoom) return 'BOOM!'
      if (leg.turnDarts.length === 0) return '—'
      return `+${leg.turnPoints}`
    }
    if (leg.turnHalved) return 'HALF'
    if (leg.turnDarts.length === 0) return '—'
    if (leg.practiceMode === 'cricket_count_up') return `${leg.turnMarks}M`
    return String(leg.turnPoints)
  })()

  return (
    <div className="dl-panel pointer-events-auto hidden sm:flex flex-col w-[206px] md:w-[244px] flex-1 min-h-0 max-h-[66vh] rounded-xl overflow-hidden shadow-xl">
      <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/12 bg-white/[0.05]">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${theme.bar}`} />
          <span className="text-sm md:text-base font-black tracking-wide text-white truncate">
            {activePlayer.name}
          </span>
        </div>
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300 shrink-0">
          ROUNDS
        </span>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2 space-y-1.5"
      >
        {playerHistory.map((rec, i) => {
          const valText =
            leg.kind === '01'
              ? rec.busted
                ? 'BUST'
                : String(rec.pointsDelta)
              : leg.kind === 'cricket'
                ? rec.pointsDelta > 0
                  ? `${rec.marksDelta}M +${rec.pointsDelta}`
                  : `${rec.marksDelta}M`
                : leg.kind === 'party'
                  ? rec.busted
                    ? 'BOOM!'
                    : `+${rec.pointsDelta}`
                  : rec.busted
                    ? 'HALF'
                    : leg.practiceMode === 'cricket_count_up'
                      ? `${rec.marksDelta}M`
                      : String(rec.pointsDelta)

          return (
            <div
              key={`${rec.round}-${i}`}
              className="rounded-lg border border-white/12 bg-black/70 px-3 py-2 flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-mono font-extrabold text-slate-300">
                  R{rec.round}
                </span>
                <span
                  className={`text-lg sm:text-xl font-black font-mono tabular-nums leading-none ${
                    rec.busted
                      ? 'text-rose-400'
                      : rec.award
                        ? 'text-amber-300'
                        : 'text-white'
                  }`}
                >
                  {valText}
                </span>
              </div>
              {rec.darts.length > 0 && (
                <div className="flex items-center justify-between gap-1 text-xs sm:text-sm font-mono font-bold text-slate-200">
                  <span className="truncate">
                    {rec.darts.map((d) => d.shortLabel).join(' · ')}
                  </span>
                  {rec.award && (
                    <span className="shrink-0 text-xs font-black text-amber-300 uppercase">
                      ★
                    </span>
                  )}
                </div>
              )}
            </div>
          )
        })}

        {!hasCurrentEntryInHistory && leg.winnerIndex === null && (
          <div
            className={`rounded-lg border-2 px-3 py-2 flex flex-col gap-1 bg-white/[0.07] ${theme.border}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-mono font-black text-cyan-300">
                R{leg.round}
              </span>
              <span
                className={`text-lg sm:text-xl font-black font-mono tabular-nums leading-none ${
                  (leg.kind === '01' && leg.turnBusted) ||
                  (leg.kind === 'practice' && leg.turnHalved)
                    ? 'text-rose-400'
                    : 'text-emerald-300'
                }`}
              >
                {liveValueText}
              </span>
            </div>
            {leg.turnDarts.length > 0 && (
              <div className="text-xs sm:text-sm font-mono font-bold text-white truncate">
                {leg.turnDarts.map((d) => d.shortLabel).join(' · ')}
              </div>
            )}
          </div>
        )}
      </div>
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
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-4 px-4 sm:px-56 md:px-64 text-center">
      {!activePlayer.hasEntered && (
        <div className="mb-2 rounded-full border-2 border-amber-400/80 bg-amber-500/20 px-5 py-1 text-base sm:text-xl font-black tracking-wider text-amber-200 uppercase">
          NEED {state.inRule} IN
        </div>
      )}

      {/* Giant official-DARTSLIVE-scale viewport-adaptive 3D Center Remaining Score */}
      <div className="relative flex flex-col items-center">
        <div
          className={`dartslive-3d-score font-black leading-none tracking-tight text-white tabular-nums select-none transition-all ${
            checkout
              ? 'text-[clamp(5.6rem,30vh,18rem)]'
              : 'text-[clamp(6.2rem,34vh,21rem)]'
          }`}
        >
          <AnimatedCounter value={activePlayer.score} />
        </div>

        {state.turnBusted && (
          <div className="mt-2 rounded-xl bg-rose-600 px-7 py-2 text-2xl sm:text-4xl font-black tracking-widest text-white shadow-lg shadow-rose-600/40 animate-pulse">
            BUST!
          </div>
        )}
      </div>

      {/* Large, far-readable Round Score + PPD + PPR pills */}
      <div
        className={`${
          checkout ? 'mt-2' : 'mt-4'
        } flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-base sm:text-xl md:text-2xl font-mono font-extrabold text-slate-100`}
      >
        {state.turnDarts.length > 0 && !state.turnBusted && (
          <span className="rounded-xl border border-emerald-400/50 bg-emerald-500/18 px-4 py-1.5">
            ROUND{' '}
            <strong className="text-emerald-300 font-black">
              +{roundTotal}
            </strong>
          </span>
        )}
        <span className="rounded-xl border border-white/15 bg-black/65 px-4 py-1.5">
          <span className="text-slate-400 mr-2">PPD</span>
          <strong className="text-cyan-300 font-black">
            {getZeroOnePPD(activePlayer).toFixed(1)}
          </strong>
        </span>
        <span className="rounded-xl border border-white/15 bg-black/65 px-4 py-1.5">
          <span className="text-slate-400 mr-2">PPR</span>
          <strong className="text-white font-black">
            {getZeroOnePPR(activePlayer).toFixed(1)}
          </strong>
        </span>
      </div>

      {/* Clean, giant far-readable text-only REQUIRE CHECKOUT strip (e.g., D-BULL → T7) */}
      {checkout && (
        <div className="dl-panel mt-4 sm:mt-5 inline-flex flex-col items-center gap-2.5 rounded-2xl border-2 border-amber-400/85 px-6 sm:px-8 py-3 sm:py-4 shadow-[0_0_40px_rgba(251,191,36,0.28)]">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm md:text-base font-black tracking-[0.22em] text-amber-300 uppercase">
            <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
            <span>REQUIRE CHECKOUT</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            {checkout.map((step, i) => {
              const isPrimary = i === 0
              return (
                <div
                  key={`${step}-${i}`}
                  className="flex items-center gap-3 sm:gap-4"
                >
                  <span
                    className={`rounded-xl px-4 sm:px-6 py-1.5 sm:py-2 text-2xl sm:text-4xl md:text-5xl font-black font-mono tracking-wide leading-none shadow-lg ${
                      isPrimary
                        ? 'bg-amber-400 text-slate-950 shadow-amber-400/35'
                        : 'bg-amber-500/20 border-2 border-amber-400/65 text-amber-200'
                    }`}
                  >
                    {step}
                  </span>

                  {i < checkout.length - 1 && (
                    <ArrowRight className="h-6 w-6 sm:h-8 sm:w-8 text-amber-300 shrink-0" />
                  )}
                </div>
              )
            })}
          </div>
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
      return {
        text: 'CLOSE',
        cls: 'bg-slate-800 text-slate-500 border-slate-700',
      }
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

  // 2-Player Symmetric DARTSLIVE Center-Spine Layout (scales cleanly to viewport height!)
  if (isTwoPlayer) {
    const p0Active = state.currentPlayerIndex === 0
    const p1Active = state.currentPlayerIndex === 1
    const t0 = CABINET_PLAYER_THEMES[0]
    const t1 = CABINET_PLAYER_THEMES[1]

    return (
      <div className="flex-1 min-h-0 flex items-center justify-center py-3 sm:py-4 px-3 sm:px-56 md:px-64 pb-14 sm:pb-6 -translate-y-1 sm:-translate-y-2">
        <div className="w-full max-w-3xl h-full max-h-[560px] grid grid-cols-[1fr_144px_1fr] sm:grid-cols-[1fr_196px_1fr] gap-2 sm:gap-3 items-stretch">
          {/* Player 1 Mark Column */}
          <div
            className={`rounded-xl border-2 bg-gradient-to-b ${t0.colBg} grid grid-rows-7 divide-y divide-white/10 transition ${
              p0Active ? `${t0.border} ${t0.glow}` : 'border-white/10 opacity-75'
            }`}
          >
            {CRICKET_TARGETS.map((target) => {
              const allClosed = isTargetClosedByAll(state.players, target)
              return (
                <div
                  key={target}
                  className="flex items-center justify-center min-h-0"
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
          <div className="rounded-xl border border-white/15 bg-black/80 grid grid-rows-7 divide-y divide-white/10 shadow-xl">
            {CRICKET_TARGETS.map((target) => {
              const allClosed = isTargetClosedByAll(state.players, target)
              const status = getTargetStatusBadge(target)
              return (
                <div
                  key={target}
                  className={`px-2.5 flex items-center justify-center gap-2 min-h-0 transition ${
                    allClosed ? 'opacity-40' : ''
                  }`}
                >
                  <span
                    className={`font-black font-mono text-3xl sm:text-4xl md:text-5xl tracking-tight ${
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
                      className={`rounded border px-1.5 py-0.5 text-[11px] sm:text-xs font-black tracking-wider ${status.cls}`}
                    >
                      {status.text}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {/* Player 2 Mark Column */}
          <div
            className={`rounded-xl border-2 bg-gradient-to-b ${t1.colBg} grid grid-rows-7 divide-y divide-white/10 transition ${
              p1Active ? `${t1.border} ${t1.glow}` : 'border-white/10 opacity-75'
            }`}
          >
            {CRICKET_TARGETS.map((target) => {
              const allClosed = isTargetClosedByAll(state.players, target)
              return (
                <div
                  key={target}
                  className="flex items-center justify-center min-h-0"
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
    <div className="flex-1 min-h-0 flex items-center justify-center py-3 sm:py-4 px-3 sm:px-56 md:px-64 pb-14 sm:pb-6 -translate-y-1 sm:-translate-y-2">
      <div className="w-full max-w-3xl h-full max-h-[560px] rounded-xl border border-white/15 bg-black/70 grid grid-rows-7 overflow-hidden shadow-xl">
        {CRICKET_TARGETS.map((target) => {
          const allClosed = isTargetClosedByAll(state.players, target)
          const status = getTargetStatusBadge(target)
          return (
            <div
              key={target}
              className={`grid items-center border-b last:border-b-0 border-white/10 min-h-0 ${
                allClosed ? 'opacity-40 bg-slate-950/60' : ''
              }`}
              style={{
                gridTemplateColumns: `168px repeat(${state.players.length}, minmax(0, 1fr))`,
              }}
            >
              <div className="h-full px-3.5 flex items-center justify-between border-r border-white/10 bg-black/55">
                <span
                  className={`font-black font-mono text-3xl sm:text-4xl ${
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
                    className={`rounded border px-1.5 py-0.5 text-[10px] sm:text-xs font-black ${status.cls}`}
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
                    className={`h-full flex items-center justify-center border-r last:border-r-0 border-white/10 ${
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
  const clockVariantMeta =
    state.practiceMode === 'around_the_clock'
      ? getAroundTheClockVariantMeta(state.aroundTheClockVariant)
      : null
  const clockTotalTargets =
    state.practiceMode === 'around_the_clock'
      ? getAroundTheClockTotalTargets(state.aroundTheClockVariant)
      : 21
  const gridTargets =
    state.practiceMode === 'around_the_clock'
      ? getAroundTheClockTargets(state.aroundTheClockVariant)
      : [...Array.from({ length: 20 }, (_, i) => i + 1), 25]

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-1 sm:-translate-y-3 px-4 sm:px-56 md:px-64 text-center">
      {state.practiceMode === 'around_the_clock' ? (
        <>
          {/* Around the Clock: Giant REQUIRED TARGET Hero */}
          <div className="mb-1 flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-full border-2 border-emerald-400/75 bg-emerald-500/20 px-4 py-1 text-xs sm:text-base font-black tracking-[0.18em] text-emerald-200 uppercase">
              REQUIRED TARGET
            </span>
            {clockVariantMeta && (
              <span className="rounded-full border border-white/20 bg-black/75 px-3.5 py-1 text-xs sm:text-sm font-mono font-black text-amber-300">
                {clockVariantMeta.shortLabel}
              </span>
            )}
          </div>

          <div className="dartslive-3d-score text-[clamp(5.2rem,25vh,14.5rem)] font-black leading-none tracking-tight text-white tabular-nums select-none">
            {targetLabel}
          </div>

          {/* Large far-readable progress + darts metrics */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-base sm:text-xl md:text-2xl font-mono font-extrabold text-slate-100">
            <span className="rounded-xl border border-emerald-400/50 bg-emerald-500/18 px-4 py-1.5">
              <span className="text-emerald-200 mr-2">進度</span>
              <strong className="text-white font-black">
                {activePlayer.score} / {clockTotalTargets}
              </strong>
            </span>
            <span className="rounded-xl border border-white/20 bg-black/70 px-4 py-1.5">
              <span className="text-slate-400 mr-2">DARTS</span>
              <strong className="text-cyan-300 font-black">
                {activePlayer.dartsThrown}
              </strong>
            </span>
          </div>
        </>
      ) : (
        <>
          {state.practiceMode !== 'count_up' && (
            <div className="mb-2 inline-flex items-center gap-3 rounded-full border-2 border-emerald-400/75 bg-emerald-500/20 px-6 py-1.5 text-base sm:text-xl md:text-2xl font-black tracking-wider text-emerald-200">
              <span>TARGET:</span>
              <span className="font-mono text-white text-xl sm:text-3xl">
                {targetLabel}
              </span>
            </div>
          )}

          {/* Giant viewport-adaptive 3D Center Score */}
          <div className="dartslive-3d-score text-[clamp(5.8rem,29vh,17rem)] font-black leading-none tracking-tight text-white tabular-nums select-none">
            <AnimatedCounter value={activePlayer.score} />
          </div>

          {state.turnHalved && (
            <div className="mt-2 rounded-xl bg-rose-600 px-6 py-1.5 text-xl sm:text-3xl font-black tracking-wider text-white animate-pulse">
              HALF-IT! 分數減半
            </div>
          )}

          {/* Larger Live Metric Pills */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-base sm:text-xl md:text-2xl font-mono font-extrabold text-slate-100">
            {state.turnDarts.length > 0 && !state.turnHalved && (
              <span className="rounded-xl border border-emerald-400/50 bg-emerald-500/18 px-4 py-1.5">
                ROUND{' '}
                <strong className="text-emerald-300 font-black">
                  +{state.turnPoints}
                </strong>
              </span>
            )}
            {state.practiceMode === 'cricket_count_up' ? (
              <span className="rounded-xl border border-white/15 bg-black/65 px-4 py-1.5">
                <span className="text-slate-400 mr-2">MPR</span>
                <strong className="text-sky-300 font-black">
                  {getPracticeMPR(activePlayer).toFixed(2)}
                </strong>
              </span>
            ) : (
              <span className="rounded-xl border border-white/15 bg-black/65 px-4 py-1.5">
                <span className="text-slate-400 mr-2">3-DART AVG</span>
                <strong className="text-emerald-300 font-black">
                  {(getPracticePPD(activePlayer) * 3).toFixed(1)}
                </strong>
              </span>
            )}
          </div>
        </>
      )}

      {/* Compact Mode Progress Strip */}
      {state.practiceMode === 'count_up' && (
        <div className="mt-4 w-full max-w-2xl grid grid-cols-8 gap-2">
          {Array.from({ length: 8 }, (_, idx) => {
            const val = activePlayer.roundScores[idx]
            const isCurrent = idx + 1 === state.round
            return (
              <div
                key={idx}
                className={`rounded-lg border py-1.5 sm:py-2 text-center ${
                  isCurrent
                    ? 'border-emerald-400 bg-emerald-500/25 shadow-[0_0_16px_rgba(16,185,129,0.25)]'
                    : val !== undefined
                      ? 'border-white/20 bg-black/65'
                      : 'border-white/10 bg-black/40 opacity-60'
                }`}
              >
                <div className="text-xs font-mono font-bold text-slate-300">
                  R{idx + 1}
                </div>
                <div className="text-base sm:text-xl font-black font-mono text-white">
                  {val !== undefined ? val : isCurrent ? state.turnPoints : '—'}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {state.practiceMode === 'cricket_count_up' && (
        <div className="mt-4 w-full max-w-2xl grid grid-cols-8 gap-2">
          {CRICKET_COUNT_UP_TARGETS.map((entry, idx) => {
            const val = activePlayer.roundScores[idx]
            const isCurrent = entry.round === state.round
            return (
              <div
                key={entry.round}
                className={`rounded-lg border py-1.5 sm:py-2 text-center ${
                  isCurrent
                    ? 'border-sky-400 bg-sky-500/30 shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                    : val !== undefined
                      ? 'border-white/20 bg-black/65'
                      : 'border-white/10 bg-black/40 opacity-60'
                }`}
              >
                <div className="text-xs font-bold text-sky-300">
                  {entry.targetNumber === 'ALL' ? 'ALL' : entry.label}
                </div>
                <div className="text-base sm:text-xl font-black font-mono text-white">
                  {val !== undefined ? val : isCurrent ? state.turnPoints : '—'}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {state.practiceMode === 'half_it' && (
        <div className="mt-4 w-full max-w-3xl grid grid-cols-9 gap-1.5">
          {HALF_IT_ROUNDS.map((t, idx) => {
            const val = activePlayer.roundScores[idx]
            const isCurrent = idx + 1 === state.round
            return (
              <div
                key={idx}
                className={`rounded-lg border py-1.5 sm:py-2 text-center ${
                  isCurrent
                    ? 'border-orange-400 bg-orange-500/30 shadow-[0_0_16px_rgba(251,146,60,0.3)]'
                    : val !== undefined
                      ? 'border-white/20 bg-black/65'
                      : 'border-white/10 bg-black/40 opacity-60'
                }`}
              >
                <div className="text-xs font-bold text-orange-300">
                  {t.type === 'double'
                    ? 'DBL'
                    : t.type === 'triple'
                      ? 'TPL'
                      : t.label}
                </div>
                <div className="text-sm sm:text-lg font-black font-mono text-white">
                  {val !== undefined ? `+${val}` : isCurrent ? 'NOW' : '—'}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {(state.practiceMode === 'shoot_out' ||
        state.practiceMode === 'around_the_clock') && (
        <div
          className={`mt-4 w-full max-w-2xl grid gap-2 ${
            gridTargets.length === 20 ? 'grid-cols-5' : 'grid-cols-7'
          }`}
        >
          {gridTargets.map((num) => {
            const isShootOut = state.practiceMode === 'shoot_out'
            const hit = isShootOut
              ? activePlayer.hitTargets.includes(num)
              : activePlayer.clockTarget === 26 ||
                (num === 25 ? false : num < activePlayer.clockTarget)
            const isNext = !isShootOut && activePlayer.clockTarget === num
            const cellLabel = isShootOut
              ? num === 25
                ? 'BULL'
                : String(num)
              : formatAroundTheClockTarget(num, state.aroundTheClockVariant)
            return (
              <div
                key={num}
                className={`rounded-lg border py-2 sm:py-2.5 text-center text-sm sm:text-lg md:text-xl font-black font-mono transition ${
                  isNext
                    ? 'border-white bg-emerald-400 text-slate-950 shadow-[0_0_22px_rgba(52,211,153,0.65)] scale-[1.04]'
                    : hit
                      ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-200'
                      : 'border-white/15 bg-white/[0.06] text-slate-200'
                }`}
              >
                {cellLabel}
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
  playerAvatars,
}: {
  leg: ActiveLegState
  match: MatchState
  playerAvatars?: Array<string | undefined>
}) {
  const isMultiLeg = match.legPlan.length > 1
  const count = leg.players.length

  return (
    <div className="relative z-10 shrink-0 bg-[#090a0e] border-t border-white/12 px-3 sm:px-5 py-2.5 shadow-[0_-10px_32px_rgba(0,0,0,0.7)]">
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
              : leg.kind === 'practice' &&
                  leg.practiceMode === 'around_the_clock'
                ? `${player.score}/${getAroundTheClockTotalTargets(leg.aroundTheClockVariant)}`
                : leg.kind === 'party' && leg.partyMode === 'territory'
                  ? `${leg.players[idx].specialCount} 塊`
                  : String(player.score)

          const statLabel =
            leg.kind === '01'
              ? `PPD ${getZeroOnePPD(leg.players[idx]).toFixed(1)}`
              : leg.kind === 'cricket'
                ? `MPR ${getCricketMPR(leg.players[idx]).toFixed(2)}`
                : leg.kind === 'party'
                  ? leg.partyMode === 'pirate_barrel'
                    ? `總傷害 ${leg.players[idx].specialCount}`
                    : leg.partyMode === 'brick_breaker'
                      ? `破磚 ${leg.players[idx].specialCount} 塊`
                      : leg.partyMode === 'territory'
                        ? `總分 ${leg.players[idx].score}`
                        : `降溫 ${leg.players[idx].specialCount}`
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
              <div
                className={`h-1.5 rounded-full mb-2 transition-all ${
                  isCurrent ? theme.bar : 'bg-slate-800'
                }`}
              />

              <div
                className={`flex items-center justify-between gap-3 ${
                  isRightAligned ? 'flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`flex items-center gap-2.5 min-w-0 ${
                    isRightAligned ? 'flex-row-reverse text-right' : ''
                  }`}
                >
                  {playerAvatars?.[idx] ? (
                    <PlayerAvatar
                      name={player.name}
                      avatarDataUrl={playerAvatars[idx]}
                      size="md"
                      shape="rounded"
                      className="h-9 w-9 sm:h-11 sm:w-11 border-2 border-white/25"
                    />
                  ) : (
                    <div className="h-9 w-9 sm:h-11 sm:w-11 shrink-0 rounded-md bg-slate-200 text-slate-900 flex items-center justify-center">
                      <User className="h-5 w-5 sm:h-6 sm:w-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div
                      className={`rounded-sm px-3 py-0.5 text-base sm:text-xl font-black tracking-wide truncate ${
                        isCurrent
                          ? 'bg-white text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {player.name}
                    </div>
                    <div
                      className={`mt-1 flex items-center gap-2 text-xs sm:text-base font-mono font-bold text-slate-200 ${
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
                                className={`h-3 w-3 rounded-full ${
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

                <div className="text-5xl sm:text-6xl font-black tabular-nums tracking-tight text-white leading-none">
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
  playerAvatars,
  canUndo,
  activeHit,
  hitPulseKey,
  turnTransition,
  deciderBullHits,
  onResetDeciderBullHits,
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
  systemControls,
  onlineHud = null,
  ratingStatsMode = '80',
}: GamePlayViewProps) {
  const [manualBoardOpen, setManualBoardOpen] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [expiredHitKey, setExpiredHitKey] = useState<number>(0)
  const [summaryStatsOverride, setSummaryStatsOverride] =
    useState<RatingStatsMode | null>(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)

  const summaryStatsMode = summaryStatsOverride ?? ratingStatsMode

  // Show 1.1s zoomed dartboard hit animation in 01 / Cricket / Practice.
  // In Party mode, the circular dartboard IS the main stage, so keep it unobstructed
  // to show live brick-fall physics, pirate blasts, and territory captures!
  const shouldShowHitPopup =
    !manualBoardOpen &&
    activeHit !== null &&
    hitPulseKey > 0 &&
    hitPulseKey !== expiredHitKey &&
    match.activeLeg !== null &&
    match.activeLeg.kind !== 'party'

  useEffect(() => {
    if (!shouldShowHitPopup) return
    const timer = window.setTimeout(() => {
      setExpiredHitKey(hitPulseKey)
    }, 1100)
    return () => window.clearTimeout(timer)
  }, [shouldShowHitPopup, hitPulseKey])

  const isMultiLeg = match.legPlan.length > 1
  const leg = match.activeLeg
  const legSummarySnapshot = useMemo(
    () =>
      leg && match.legWinnerIndex !== null ? buildLegDetailSnapshot(leg) : null,
    [leg, match.legWinnerIndex],
  )
  const turnDarts = leg?.turnDarts ?? []
  const waitingForChange = leg?.waitingForChange ?? false
  const fatBull =
    leg?.kind === '01' || leg?.kind === 'practice' || leg?.kind === 'party'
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
        : leg.kind === 'party'
          ? {
              bg: 'bg-gradient-to-r from-fuchsia-600 to-pink-600 text-white',
              title: getPartyModeTitle(leg.partyMode),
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
        : leg.kind === 'party'
          ? 'from-fuchsia-950/40 via-slate-950 to-black'
          : 'from-emerald-950/35 via-slate-950 to-black'

  const countdownActive =
    waitingForChange &&
    match.legWinnerIndex === null &&
    autoAdvanceSec > 0 &&
    autoAdvanceRemainingMs !== null
  const remainingSec = countdownActive
    ? Math.ceil(autoAdvanceRemainingMs / 1000)
    : 0
  const countdownPct = countdownActive
    ? Math.max(
        0,
        Math.min(100, (autoAdvanceRemainingMs / (autoAdvanceSec * 1000)) * 100),
      )
    : 0

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      {/* Decider Choice Card (full scrollable center if needed on tiny phones) */}
      {leg === null && match.matchWinnerIndex === null && (
        <div className="relative flex-1 min-h-0 overflow-y-auto flex items-center justify-center p-4 bg-gradient-to-b from-slate-900 via-slate-950 to-black">
          <button
            type="button"
            onClick={() => setOptionsOpen(true)}
            className="absolute right-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/85 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-200 hover:border-cyan-400/60 hover:text-white transition shadow-lg"
          >
            <Settings className="h-4 w-4 text-cyan-400" />
            OPTION
          </button>

          <div className="w-full max-w-2xl">
            <DeciderLegCard
              match={match}
              bullHits={deciderBullHits}
              soundEnabled={systemControls?.soundEnabled ?? true}
              onResetBullHits={onResetDeciderBullHits}
              onSelectDeciderGame={onSelectDeciderGame}
            />
          </div>
        </div>
      )}

      {/* === PURE FULL-VIEWPORT DARTSLIVE HOME OFFICIAL CABINET STAGE === */}
      {leg && (
        <section className="relative flex-1 min-h-0 overflow-hidden dl-grid-bg flex flex-col">
          {/* Crisp mode-colored radial corner glow over dark square tile matrix */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-0 bg-gradient-to-b ${stageBgClass}`}
          />

          {/* Full-Height Center Scoreboard Stage + Floating Left/Right Arcade HUD */}
          <div className="relative z-10 flex-1 min-h-0 flex flex-col">
            {/* Top-Left Official DARTSLIVE Angled Mode Ribbon + Round Counter + Left Round History */}
            <div className="pointer-events-none absolute left-3 sm:left-4 top-3 sm:top-4 bottom-3 z-10 flex flex-col items-start gap-2.5 max-w-[235px] sm:max-w-[280px]">
              <div className="inline-flex flex-col items-start shrink-0">
                <div
                  className={`dl-ribbon-cut pl-4 pr-8 py-1.5 text-xl sm:text-3xl font-black italic tracking-tight leading-tight shadow-lg ${ribbonStyle.bg}`}
                >
                  {ribbonStyle.title}
                </div>
                <div className="bg-black/85 border border-white/15 px-3.5 py-1.5 text-sm sm:text-lg font-mono font-black tracking-wider text-white flex flex-wrap items-center gap-2">
                  <span
                    className={
                      leg.maxRounds > 0 && leg.round === leg.maxRounds
                        ? 'text-amber-300'
                        : ''
                    }
                  >
                    {leg.maxRounds > 0 && leg.round === leg.maxRounds
                      ? `FINAL ROUND (${leg.round}/${leg.maxRounds})`
                      : `${leg.round}${leg.maxRounds > 0 ? ` / ${leg.maxRounds}` : ''} ROUND`}
                  </span>
                  {isMultiLeg && (
                    <span className="text-amber-300">
                      • LEG {match.currentLegIndex + 1}/{match.legPlan.length}
                    </span>
                  )}
                  {leg.kind === '01' && (
                    <span className="text-cyan-300 uppercase">
                      • {leg.outRule} OUT
                    </span>
                  )}
                  {leg.kind === 'practice' &&
                    leg.practiceMode === 'around_the_clock' && (
                      <span className="text-emerald-300 uppercase">
                        •{' '}
                        {
                          getAroundTheClockVariantMeta(
                            leg.aroundTheClockVariant,
                          ).shortLabel
                        }
                      </span>
                    )}
                </div>
              </div>

              <RoundHistoryRail leg={leg} />
            </div>

            {/* Top-Center Compact Online 1v1 Turn & Peer Status Pill */}
            {onlineHud && (
              <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5">
                <div
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-1 text-xs sm:text-sm font-black tracking-wide shadow-lg backdrop-blur-sm ${
                    !onlineHud.peerOnline
                      ? 'border-rose-400/75 bg-rose-600/25 text-rose-100 animate-pulse'
                      : onlineHud.isMyTurn
                        ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-100'
                        : 'border-blue-400/60 bg-black/80 text-blue-200'
                  }`}
                >
                  {onlineHud.peerOnline ? (
                    <Wifi className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="font-mono">{onlineHud.roomCode}</span>
                  <span className="opacity-50">•</span>
                  <span>
                    {!onlineHud.peerOnline
                      ? '對手斷線重連中…'
                      : onlineHud.isMyTurn
                        ? '輪到你投鏢'
                        : '對手回合（本機靶鎖定）'}
                  </span>
                </div>
                {onlineHud.lockedNotice && (
                  <div className="rounded-full border border-amber-400/70 bg-amber-500/25 px-3.5 py-0.5 text-xs font-bold text-amber-100 shadow">
                    {onlineHud.lockedNotice}
                  </div>
                )}
              </div>
            )}

            {/* Top-Right OPTION + 3-Dart Slots */}
            <div className="absolute right-3 sm:right-4 top-3 sm:top-4 z-20 flex flex-col items-end gap-1.5">
              <button
                type="button"
                onClick={() => setOptionsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/80 px-3 py-1.5 text-xs sm:text-sm font-bold tracking-wide text-slate-300 hover:border-cyan-400/60 hover:bg-slate-900 hover:text-white active:scale-95 transition shadow-md backdrop-blur-sm"
                title="開啟遊戲選單（重新開始、回大廳、手動靶盤與系統設定）"
              >
                <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400" />
                <span>OPTION</span>
              </button>

              <DartSlotsColumn
                darts={turnDarts}
                fatBull={fatBull}
                isCricket={leg.kind === 'cricket'}
                canUndo={
                  canUndo &&
                  (!onlineHud || onlineHud.isMyTurn || onlineHud.isHost)
                }
                onUndo={onUndo}
              />
            </div>

            {leg.kind === '01' ? (
              <ZeroOneCabinetStage state={leg} />
            ) : leg.kind === 'cricket' ? (
              <CricketCabinetStage state={leg} />
            ) : leg.kind === 'party' ? (
              <PartyCabinetStage state={leg} />
            ) : (
              <PracticeCabinetStage state={leg} />
            )}

            {/* === BOTTOM-RIGHT NEXT PLAYER / AUTO-COUNTDOWN BUTTON === */}
            {match.legWinnerIndex === null && (
              <div className="absolute right-3 sm:right-5 bottom-3 sm:bottom-4 z-20 flex items-center gap-2">
                {countdownActive && (
                  <button
                    type="button"
                    onClick={onTogglePauseAutoAdvance}
                    className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl border-2 border-amber-400/60 bg-slate-950/85 text-amber-300 hover:bg-slate-900 flex items-center justify-center shadow-lg transition"
                    title={autoAdvancePaused ? '繼續自動倒數' : '暫停自動倒數'}
                  >
                    {autoAdvancePaused ? (
                      <Play className="h-5 w-5" />
                    ) : (
                      <Pause className="h-5 w-5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={Boolean(onlineHud && !onlineHud.isMyTurn)}
                  onClick={onNextPlayer}
                  className={`relative overflow-hidden rounded-2xl border-2 px-5 sm:px-7 py-3 sm:py-3.5 text-base sm:text-lg font-black tracking-wide shadow-xl active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed transition flex items-center gap-2 ${
                    onlineHud && !onlineHud.isMyTurn
                      ? 'border-white/15 bg-black/75 text-slate-400'
                      : waitingForChange
                        ? 'border-amber-300 bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-amber-500/30'
                        : 'border-white/25 bg-slate-900/90 text-white hover:border-cyan-400 hover:bg-slate-800'
                  }`}
                >
                  {onlineHud && !onlineHud.isMyTurn ? (
                    <span>等待對手投鏢…</span>
                  ) : countdownActive ? (
                    <>
                      <Timer className="h-5 w-5 shrink-0" />
                      <span>
                        {autoAdvancePaused
                          ? '換下一位'
                          : `下一位 (${remainingSec}s)`}
                      </span>
                    </>
                  ) : (
                    <span>換下一位</span>
                  )}
                  {(!onlineHud || onlineHud.isMyTurn) && (
                    <ArrowRight className="h-5 w-5 shrink-0" />
                  )}

                  {countdownActive && (
                    <span
                      className="absolute bottom-0 left-0 h-1.5 bg-slate-950/45 transition-[width] duration-100 ease-linear"
                      style={{ width: `${countdownPct}%` }}
                    />
                  )}
                </button>
              </div>
            )}

            {/* === 1.45-SECOND PLAYER CHANGE / FINAL ROUND TRANSITION OVERLAY === */}
            {turnTransition && match.legWinnerIndex === null && (
              <div
                key={`turn-transition-${turnTransition.key}`}
                className="animate-turn-overlay pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-950/72 backdrop-blur-sm overflow-hidden"
              >
                <div
                  className={`animate-turn-stripe w-[115%] py-6 sm:py-8 px-6 border-y-2 shadow-2xl flex flex-col items-center justify-center gap-2.5 ${
                    turnTransition.isFinalRound
                      ? 'border-amber-400 bg-gradient-to-r from-red-950/95 via-amber-600/35 to-red-950/95 shadow-amber-500/30'
                      : 'border-cyan-400/70 bg-gradient-to-r from-slate-950/95 via-cyan-950/90 to-slate-950/95 shadow-cyan-500/25'
                  }`}
                >
                  <div className="skew-x-12 flex flex-col items-center gap-2.5 text-center">
                    <div
                      className={`inline-flex items-center gap-2 rounded-full px-4 py-1 text-xs sm:text-sm font-black tracking-[0.25em] uppercase ${
                        turnTransition.isFinalRound
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/40'
                          : 'bg-cyan-400/20 border border-cyan-400/50 text-cyan-200'
                      }`}
                    >
                      {turnTransition.isFinalRound
                        ? '⚡ FINAL ROUND ⚡'
                        : turnTransition.isSolo
                          ? 'NEXT ROUND'
                          : 'PLAYER CHANGE'}
                    </div>

                    <div className="flex items-center justify-center gap-3.5 sm:gap-5">
                      <PlayerAvatar
                        name={turnTransition.playerName}
                        avatarDataUrl={turnTransition.avatarDataUrl}
                        size="xl"
                        className={`ring-4 ${
                          turnTransition.isFinalRound
                            ? 'ring-amber-400/80 shadow-xl shadow-amber-500/30'
                            : 'ring-cyan-400/70 shadow-xl shadow-cyan-500/25'
                        }`}
                      />
                      <div className="text-left">
                        <div className="text-xs sm:text-sm font-mono font-bold tracking-widest text-slate-300 uppercase">
                          ROUND {turnTransition.round}
                          {turnTransition.maxRounds > 0
                            ? ` / ${turnTransition.maxRounds}`
                            : ''}
                        </div>
                        <div className="text-3xl sm:text-5xl font-black tracking-tight text-white drop-shadow-lg">
                          {turnTransition.playerName}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* === 1.1-SECOND DARTSLIVE HOME LED DARTBOARD + 3D STUCK DARTS HIT STAGE === */}
            {shouldShowHitPopup && activeHit && (
              <div
                key={`hit-popup-${hitPulseKey}`}
                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center dl-grid-bg bg-black/88 backdrop-blur-sm p-4 overflow-hidden"
              >
                {/* Dramatic neon LED halo behind board on high-value hits */}
                <div
                  aria-hidden="true"
                  className={`absolute h-[420px] w-[420px] rounded-full blur-[95px] opacity-40 ${
                    activeHit.ring === 'INNER_BULL' ||
                    activeHit.ring === 'OUTER_BULL'
                      ? 'bg-red-500'
                      : activeHit.ring === 'TRIPLE'
                        ? 'bg-amber-400'
                        : activeHit.ring === 'DOUBLE'
                          ? 'bg-blue-500'
                          : 'bg-sky-500/60'
                  }`}
                />

                <div className="animate-hit-stage relative z-10 flex flex-col items-center gap-3 w-full max-w-[440px]">
                  <div className="w-[min(320px,50vh)] sm:w-[min(400px,58vh)]">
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
                      ledMode
                    />
                  </div>
                  <div
                    className={`inline-flex items-center gap-3.5 px-7 py-2 border-2 shadow-2xl ${
                      activeHit.ring === 'INNER_BULL' ||
                      activeHit.ring === 'OUTER_BULL'
                        ? 'border-red-400 bg-gradient-to-r from-red-700 via-red-600 to-rose-700 shadow-red-600/45'
                        : activeHit.ring === 'TRIPLE'
                          ? 'border-amber-300 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 shadow-amber-400/45'
                          : activeHit.ring === 'DOUBLE'
                            ? 'border-blue-400 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 shadow-blue-600/45'
                            : 'border-white/25 bg-[#0b0c10]/95 shadow-black/80'
                    }`}
                  >
                    <span
                      className={`text-2xl sm:text-3xl font-black italic tracking-wide font-mono ${
                        activeHit.ring === 'TRIPLE'
                          ? 'text-slate-950'
                          : 'text-white'
                      }`}
                    >
                      {activeHit.label}
                    </span>
                    <span
                      className={`text-2xl sm:text-3xl font-black font-mono ${
                        activeHit.ring === 'TRIPLE'
                          ? 'text-slate-950'
                          : 'text-yellow-300'
                      }`}
                    >
                      +{getHitScore(activeHit, fatBull)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* === LEG WINNER / MATCH CHAMPION OVERLAY (Official DARTSLIVE Victory Frame + Post-Leg Stats Summary) === */}
            {match.legWinnerIndex !== null && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/88 backdrop-blur-sm p-3 sm:p-4">
                <div className="animate-award-pop dl-panel w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border-2 border-red-500/80 p-5 sm:p-7 text-center shadow-[0_0_70px_rgba(220,38,38,0.35)]">
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-2 bg-gradient-to-r from-red-600 to-amber-500 px-5 py-1 text-xs sm:text-sm font-black tracking-[0.18em] text-white uppercase shadow-lg">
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

                    {playerAvatars?.[match.legWinnerIndex] && (
                      <div className="flex justify-center">
                        <PlayerAvatar
                          name={match.config.players[match.legWinnerIndex] ?? ''}
                          avatarDataUrl={playerAvatars[match.legWinnerIndex]}
                          size="lg"
                          className="ring-4 ring-amber-400/80 shadow-xl shadow-amber-500/25"
                        />
                      </div>
                    )}

                    <h2 className="text-2xl sm:text-4xl font-black italic text-white drop-shadow">
                      {leg.kind === 'party' &&
                      leg.loserIndex !== null &&
                      match.config.players.length === 1
                        ? `💥 ${getPartyModeChineseName(leg.partyMode)} 挑戰結束！`
                        : leg.kind === 'practice' &&
                            match.config.players.length === 1
                          ? `🎉 ${getPracticeModeTitle(leg.practiceMode)} 完成！${
                              leg.practiceMode === 'around_the_clock'
                                ? `${leg.players[0].dartsThrown} 鏢通關`
                                : `總分 ${leg.players[0].score}`
                            }`
                          : `🎉 ${match.config.players[match.legWinnerIndex]} 獲勝！`}
                    </h2>

                    {leg.kind === 'party' && leg.lastActionBanner && (
                      <div className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/15 px-4 py-2 text-sm sm:text-base font-bold text-fuchsia-100">
                        {leg.lastActionBanner}
                      </div>
                    )}

                    {isMultiLeg && (
                      <div className="flex flex-wrap items-center justify-center gap-2.5 text-sm font-mono text-slate-200">
                        {match.config.players.map((name, i) => (
                          <span
                            key={i}
                            className="rounded-lg bg-black/75 border border-white/12 px-3.5 py-1"
                          >
                            {name}:{' '}
                            <strong className="text-amber-300 text-base">
                              {match.legWins[i]}
                            </strong>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* === POST-LEG PERFORMANCE SUMMARY (PPR / MPR / Single-Leg Rating) === */}
                    {legSummarySnapshot && (
                      <div className="rounded-xl border border-white/12 bg-slate-950/85 p-3.5 sm:p-4 text-left space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black uppercase tracking-[0.16em] text-slate-300">
                              本局數據總結 · {legSummarySnapshot.gameTitle}
                            </span>
                          </div>
                          {(leg.kind === '01' || leg.kind === 'cricket') && (
                            <div className="inline-flex rounded-full bg-slate-900 p-0.5 border border-white/10 text-[11px] font-black">
                              <button
                                type="button"
                                onClick={() => setSummaryStatsOverride('80')}
                                className={`rounded-full px-2.5 py-0.5 transition ${
                                  summaryStatsMode === '80'
                                    ? 'bg-red-600 text-white shadow'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                80% STATS
                              </button>
                              <button
                                type="button"
                                onClick={() => setSummaryStatsOverride('100')}
                                className={`rounded-full px-2.5 py-0.5 transition ${
                                  summaryStatsMode === '100'
                                    ? 'bg-indigo-500 text-white shadow'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                100% STATS
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="divide-y divide-white/8">
                          {legSummarySnapshot.participants.map((p) => {
                            const pIdx = match.config.players.findIndex(
                              (n) => n === p.name,
                            )
                            const avatarUrl =
                              pIdx >= 0 ? playerAvatars?.[pIdx] : undefined
                            const singleRating =
                              summaryStatsMode === '80'
                                ? p.rating80
                                : p.rating100
                            const flight =
                              singleRating != null
                                ? getFlightFromRating(singleRating)
                                : null
                            const totalMarks = p.rounds.reduce(
                              (sum, r) => sum + r.marksDelta,
                              0,
                            )
                            const displayPpr =
                              leg.kind === '01'
                                ? summaryStatsMode === '80'
                                  ? (p.ppr80 ?? p.ppr)
                                  : p.ppr
                                : p.ppr
                            const displayPpd =
                              leg.kind === '01'
                                ? summaryStatsMode === '80'
                                  ? (p.ppd80 ?? p.ppd)
                                  : p.ppd
                                : p.ppd
                            const displayMpr =
                              leg.kind === 'cricket'
                                ? summaryStatsMode === '80'
                                  ? (p.mpr80 ?? p.mpr)
                                  : p.mpr
                                : p.mpr

                            return (
                              <div
                                key={p.name}
                                className={`flex flex-wrap items-center justify-between gap-3 py-2.5 px-2 rounded-lg ${
                                  p.won ? 'bg-amber-500/[0.07]' : ''
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-6 shrink-0 flex justify-center">
                                    {p.won ? (
                                      <Crown className="h-4 w-4 text-amber-400" />
                                    ) : (
                                      <span className="text-xs font-black font-mono text-slate-500">
                                        #{p.rank}
                                      </span>
                                    )}
                                  </span>
                                  {avatarUrl && (
                                    <PlayerAvatar
                                      name={p.name}
                                      avatarDataUrl={avatarUrl}
                                      size="sm"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`truncate text-sm sm:text-base font-black ${
                                          p.won
                                            ? 'text-amber-300'
                                            : 'text-slate-100'
                                        }`}
                                      >
                                        {p.name}
                                      </span>
                                      {p.won && (
                                        <span className="rounded bg-emerald-500/20 border border-emerald-400/35 px-1.5 py-0.5 text-[10px] font-black text-emerald-300">
                                          WIN
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-400">
                                      {p.dartsThrown} 鏢
                                      {leg.kind === '01'
                                        ? ` · 剩餘 ${p.finalScore}`
                                        : leg.kind === 'cricket'
                                          ? ` · ${totalMarks} Marks`
                                          : leg.kind === 'practice' &&
                                              leg.practiceMode ===
                                                'around_the_clock'
                                            ? ` · 通關 ${p.finalScore} 關`
                                            : ` · 得分 ${p.finalScore}`}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2.5 sm:gap-3 font-mono ml-auto">
                                  {leg.kind === '01' &&
                                    (summaryStatsMode === '100' ? (
                                      <>
                                        <div className="text-right">
                                          <div className="text-[10px] font-bold text-slate-500">
                                            PPD
                                          </div>
                                          <div className="text-sm sm:text-base font-black text-rose-300 tabular-nums">
                                            {(displayPpd ?? 0).toFixed(2)}
                                          </div>
                                        </div>
                                        <div className="text-right hidden sm:block">
                                          <div className="text-[10px] font-bold text-slate-500">
                                            PPR
                                          </div>
                                          <div className="text-sm font-bold text-slate-200 tabular-nums">
                                            {(displayPpr ?? 0).toFixed(2)}
                                          </div>
                                        </div>
                                      </>
                                    ) : (
                                      <>
                                        <div className="text-right">
                                          <div className="text-[10px] font-bold text-slate-500">
                                            PPR
                                          </div>
                                          <div className="text-sm sm:text-base font-black text-rose-300 tabular-nums">
                                            {(displayPpr ?? 0).toFixed(2)}
                                          </div>
                                        </div>
                                        <div className="text-right hidden sm:block">
                                          <div className="text-[10px] font-bold text-slate-500">
                                            PPD
                                          </div>
                                          <div className="text-sm font-bold text-slate-200 tabular-nums">
                                            {(displayPpd ?? 0).toFixed(2)}
                                          </div>
                                        </div>
                                      </>
                                    ))}

                                  {(leg.kind === 'cricket' ||
                                    (leg.kind === 'practice' &&
                                      leg.practiceMode ===
                                        'cricket_count_up')) && (
                                    <div className="text-right">
                                      <div className="text-[10px] font-bold text-slate-500">
                                        MPR
                                      </div>
                                      <div className="text-sm sm:text-base font-black text-sky-300 tabular-nums">
                                        {(displayMpr ?? 0).toFixed(2)}
                                      </div>
                                    </div>
                                  )}

                                  {leg.kind === 'practice' &&
                                    leg.practiceMode !== 'cricket_count_up' &&
                                    leg.practiceMode !== 'around_the_clock' && (
                                      <div className="text-right">
                                        <div className="text-[10px] font-bold text-slate-500">
                                          PPR
                                        </div>
                                        <div className="text-sm sm:text-base font-black text-emerald-300 tabular-nums">
                                          {(p.ppr ?? 0).toFixed(1)}
                                        </div>
                                      </div>
                                    )}

                                  {leg.kind === 'party' && (
                                    <div className="text-right">
                                      <div className="text-[10px] font-bold text-slate-500">
                                        SCORE
                                      </div>
                                      <div className="text-sm sm:text-base font-black text-fuchsia-300 tabular-nums">
                                        {p.finalScore}
                                      </div>
                                    </div>
                                  )}

                                  {singleRating != null && flight && (
                                    <div className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-slate-900/90 px-2.5 py-1">
                                      <div className="text-right leading-tight">
                                        <div className="text-[9px] font-bold uppercase text-slate-400">
                                          單局 Rt
                                        </div>
                                        <div className="text-sm sm:text-base font-black text-white tabular-nums">
                                          {singleRating.toFixed(2)}
                                        </div>
                                      </div>
                                      <span
                                        className={`rounded border px-1.5 py-0.5 text-xs font-black shadow ${flight.ribbonBg}`}
                                      >
                                        {flight.code}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>

                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setDetailModalOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/12 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/22 transition"
                          >
                            <BarChart3 className="h-3.5 w-3.5" />
                            查看走勢圖與逐回合明細
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      {match.matchWinnerIndex === null ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDetailModalOpen(false)
                            onStartNextLeg()
                          }}
                          className="rb-cta-shimmer relative overflow-hidden inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-6 py-3 text-base font-black text-white shadow-[0_0_24px_rgba(220,38,38,0.45)] hover:brightness-110 transition"
                        >
                          進入第 {match.currentLegIndex + 2} 局 (Next Leg) →
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setDetailModalOpen(false)
                              onRematch()
                            }}
                            className="rb-cta-shimmer relative overflow-hidden inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-6 py-3 text-base font-black text-white shadow-[0_0_24px_rgba(220,38,38,0.45)] hover:brightness-110 transition"
                          >
                            <RotateCcw className="h-4 w-4" />
                            再戰一場 (Rematch)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDetailModalOpen(false)
                              onExitToLobby()
                            }}
                            className="rounded-xl border border-white/15 bg-white/[0.06] px-5 py-3 text-base font-bold text-slate-200 hover:bg-white/[0.12] transition"
                          >
                            回遊戲大廳
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* === LIVE POST-LEG GAME DETAIL MODAL === */}
            {detailModalOpen &&
              match.legWinnerIndex !== null &&
              legSummarySnapshot && (
                <SessionDetailModal
                  liveSnapshot={legSummarySnapshot}
                  focusPlayerName={
                    onlineHud
                      ? match.config.players[onlineHud.localPlayerIndex]
                      : match.config.players[match.legWinnerIndex]
                  }
                  defaultStatsMode={summaryStatsMode}
                  onClose={() => setDetailModalOpen(false)}
                />
              )}
          </div>

          {/* Bottom Official DARTSLIVE Player Bar */}
          <CabinetBottomPlayerBar
            leg={leg}
            match={match}
            playerAvatars={playerAvatars}
          />
        </section>
      )}

      {/* === IN-GAME OPTIONS MODAL === */}
      {optionsOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setOptionsOpen(false)}
        >
          <div
            className="dl-panel w-full max-w-md rounded-2xl border border-white/15 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-cyan-400" />
                <h3 className="text-base font-black tracking-wider text-white uppercase">
                  GAME OPTION
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOptionsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
                aria-label="關閉選單"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Primary Match Actions */}
            <div className="grid grid-cols-1 gap-2.5">
              {(!onlineHud || onlineHud.isHost) && (
                <button
                  type="button"
                  onClick={() => {
                    setOptionsOpen(false)
                    onRematch()
                  }}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-3 text-sm font-black text-cyan-200 hover:bg-cyan-500/25 transition"
                >
                  <RotateCcw className="h-4 w-4" />
                  重新開始此局遊戲
                </button>
              )}

              {leg && match.legWinnerIndex === null && (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={Boolean(onlineHud && !onlineHud.isMyTurn)}
                    onClick={() => {
                      setOptionsOpen(false)
                      setManualBoardOpen(true)
                    }}
                    className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-slate-700 bg-slate-950 px-2 py-2.5 text-xs font-bold text-slate-200 hover:border-cyan-400/50 hover:bg-slate-800 disabled:opacity-40 transition"
                  >
                    <Gamepad2 className="h-4 w-4 text-cyan-400" />
                    手動靶盤
                  </button>

                  <button
                    type="button"
                    disabled={
                      waitingForChange ||
                      Boolean(onlineHud && !onlineHud.isMyTurn)
                    }
                    onClick={() => {
                      setOptionsOpen(false)
                      onThrowDart(createDartHit(0, 'MISS'))
                    }}
                    className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-slate-700 bg-slate-950 px-2 py-2.5 text-xs font-bold text-slate-200 hover:border-amber-400/50 hover:bg-slate-800 disabled:opacity-40 transition"
                  >
                    <X className="h-4 w-4 text-amber-400" />
                    MISS (0)
                  </button>

                  <button
                    type="button"
                    disabled={
                      !canUndo ||
                      Boolean(
                        onlineHud && !onlineHud.isMyTurn && !onlineHud.isHost,
                      )
                    }
                    onClick={() => {
                      setOptionsOpen(false)
                      onUndo()
                    }}
                    className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-slate-700 bg-slate-950 px-2 py-2.5 text-xs font-bold text-slate-200 hover:border-amber-400/50 hover:bg-slate-800 disabled:opacity-40 transition"
                  >
                    <Undo2 className="h-4 w-4 text-amber-300" />
                    Undo 悔鏢
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setOptionsOpen(false)
                  onExitToLobby()
                }}
                className="flex items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-black text-rose-200 hover:bg-rose-500/25 transition"
              >
                <LogOut className="h-4 w-4" />
                {onlineHud ? '返回線上房間' : '返回遊戲大廳'}
              </button>
            </div>

            {/* System Quick Toggles */}
            {systemControls && (
              <div className="border-t border-slate-800 pt-3.5 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  系統快捷設定
                </div>

                <InGameVolumeSliders />

                <button
                  type="button"
                  onClick={() => {
                    setOptionsOpen(false)
                    systemControls.onConnectionClick()
                  }}
                  className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:brightness-110 ${systemControls.connectionCls}`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Bluetooth className="h-4 w-4" />
                    實靶連線狀態
                  </span>
                  <span>{systemControls.connectionLabel}</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={systemControls.onToggleSound}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      systemControls.soundEnabled
                        ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {systemControls.soundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                    {systemControls.soundEnabled ? '音效：開' : '音效：關'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOptionsOpen(false)
                      systemControls.onOpenSoundSettings()
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800 transition"
                  >
                    <Sliders className="h-3.5 w-3.5 text-cyan-400" />
                    全域音效設定
                  </button>

                  <button
                    type="button"
                    onClick={systemControls.onToggleVoice}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      systemControls.voiceEnabled
                        ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {systemControls.voiceEnabled ? (
                      <Mic className="h-3.5 w-3.5" />
                    ) : (
                      <MicOff className="h-3.5 w-3.5" />
                    )}
                    {systemControls.voiceEnabled ? '語音報分：開' : '語音報分：關'}
                  </button>

                  <button
                    type="button"
                    onClick={systemControls.onCycleAutoAdvance}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      autoAdvanceSec === 0
                        ? 'border-slate-700 bg-slate-950 text-slate-400'
                        : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                    }`}
                  >
                    <Timer className="h-3.5 w-3.5 text-amber-300" />
                    {autoAdvanceSec === 0
                      ? '自動換輪：關'
                      : `自動換輪：${autoAdvanceSec}s`}
                  </button>

                  {systemControls.wakeLockSupported && (
                    <button
                      type="button"
                      onClick={systemControls.onToggleWakeLock}
                      className={`${
                        systemControls.fullscreenSupported ? '' : 'col-span-2'
                      } flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        !systemControls.wakeLockEnabled
                          ? 'border-slate-700 bg-slate-950 text-slate-400'
                          : systemControls.wakeLockActive
                            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                            : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                      }`}
                    >
                      <Sun className="h-3.5 w-3.5" />
                      {systemControls.wakeLockEnabled
                        ? '螢幕常亮：開'
                        : '螢幕常亮：關'}
                    </button>
                  )}

                  {systemControls.fullscreenSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        systemControls.onToggleFullscreen()
                        setOptionsOpen(false)
                      }}
                      className={`${
                        systemControls.wakeLockSupported ? '' : 'col-span-2'
                      } flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        systemControls.fullscreenActive
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                          : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                      }`}
                    >
                      {systemControls.fullscreenActive ? (
                        <Minimize2 className="h-3.5 w-3.5" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" />
                      )}
                      {systemControls.fullscreenActive
                        ? '離開全螢幕'
                        : '切換全螢幕'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Optional Floating Manual Clickable Virtual Dartboard Modal (never stretches page height!) */}
      {manualBoardOpen && leg && match.legWinnerIndex === null && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="dl-panel w-full max-w-md rounded-2xl border border-red-500/45 p-4 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-cyan-300">
                手動點擊虛擬靶盤（點擊補分或模擬投鏢）
              </span>
              <button
                type="button"
                onClick={() => setManualBoardOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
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
        </div>
      )}
    </div>
  )
}
