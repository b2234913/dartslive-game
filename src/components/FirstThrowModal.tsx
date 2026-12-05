import {
  ArrowDown,
  ArrowUp,
  Coins,
  Play,
  RefreshCw,
  Shuffle,
  Target,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DartHit } from '../board/types'
import type { GameConfig } from '../game/types'
import { playCoinFlipSound, playCoinResultSound } from '../utils/sound'

interface FirstThrowModalProps {
  pendingConfig: GameConfig | null
  bullOffHits: DartHit[]
  soundEnabled?: boolean
  onResetBullOffHits: () => void
  onConfirmOrder: (reorderedConfig: GameConfig) => void
  onCancel: () => void
}

interface IndexedPlayer {
  originalIndex: number
  name: string
  tracked: boolean
}

function buildIndexedPlayers(config: GameConfig): IndexedPlayer[] {
  return config.players.map((name, idx) => ({
    originalIndex: idx,
    name,
    tracked: config.playerTracked?.[idx] !== false,
  }))
}

function applyPlayerOrder(
  config: GameConfig,
  ordered: IndexedPlayer[],
): GameConfig {
  return {
    ...config,
    players: ordered.map((p) => p.name),
    playerTracked: ordered.map((p) => p.tracked),
  }
}

export function FirstThrowModal({
  pendingConfig,
  bullOffHits,
  soundEnabled = true,
  onResetBullOffHits,
  onConfirmOrder,
  onCancel,
}: FirstThrowModalProps) {
  const isTwoPlayer = pendingConfig?.players.length === 2

  // Coin toss state for 2-player Bull-Off (Cork)
  const [coinRound, setCoinRound] = useState(0)
  const [coinWinnerIdx, setCoinWinnerIdx] = useState<0 | 1>(() =>
    Math.random() < 0.5 ? 0 : 1,
  )
  const [coinFlipping, setCoinFlipping] = useState(true)

  // Multi-player (3-4) order state
  const [multiOrder, setMultiOrder] = useState<IndexedPlayer[]>(() =>
    pendingConfig ? buildIndexedPlayers(pendingConfig) : [],
  )

  // Trigger metallic coin-flip sound + animation whenever modal opens for 2 players or user re-flips
  useEffect(() => {
    if (!pendingConfig || !isTwoPlayer) return
    if (soundEnabled) {
      playCoinFlipSound()
    }
    const timer = window.setTimeout(() => {
      setCoinFlipping(false)
      if (soundEnabled) {
        playCoinResultSound()
      }
    }, 1050)
    return () => window.clearTimeout(timer)
  }, [pendingConfig, isTwoPlayer, coinRound, soundEnabled])

  if (!pendingConfig) return null

  const players = buildIndexedPlayers(pendingConfig)

  const handleRethrowCoin = () => {
    setCoinWinnerIdx(Math.random() < 0.5 ? 0 : 1)
    setCoinFlipping(true)
    setCoinRound((r) => r + 1)
    onResetBullOffHits()
  }

  const handlePickFirstTwoPlayer = (firstIndex: 0 | 1) => {
    const ordered =
      firstIndex === 0 ? [players[0], players[1]] : [players[1], players[0]]
    onConfirmOrder(applyPlayerOrder(pendingConfig, ordered))
  }

  const handleShuffleMulti = () => {
    const next = [...(multiOrder.length === players.length ? multiOrder : players)]
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const tmp = next[i]
      next[i] = next[j]
      next[j] = tmp
    }
    setMultiOrder(next)
  }

  const moveMultiPlayer = (idx: number, delta: -1 | 1) => {
    const base = multiOrder.length === players.length ? multiOrder : players
    const target = idx + delta
    if (target < 0 || target >= base.length) return
    const next = [...base]
    const tmp = next[idx]
    next[idx] = next[target]
    next[target] = tmp
    setMultiOrder(next)
  }

  const activeMultiOrder =
    multiOrder.length === players.length ? multiOrder : players

  // === 2-PLAYER MODE: COIN TOSS + MANUAL BULL-OFF (CORK) ===
  if (isTwoPlayer) {
    const firstCorkPlayer = players[coinWinnerIdx]
    const secondCorkPlayer = players[coinWinnerIdx === 0 ? 1 : 0]
    const hit1 = bullOffHits[0]
    const hit2 = bullOffHits[1]

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
        <div className="w-full max-w-xl rounded-3xl border-2 border-amber-400/50 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-[0_0_55px_rgba(251,191,36,0.18)] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Target className="h-5 w-5 text-amber-400" />
              <div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  決定先攻 • 擲硬幣 & 比紅心 (Bull-Off)
                </h2>
                <p className="text-xs text-slate-400">
                  先由系統擲硬幣決定誰先射紅心，再由雙方目視距離決定誰先攻
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
              aria-label="取消"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Step 1: Coin Toss Result */}
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-center space-y-3">
              <div className="flex justify-center">
                <div
                  key={`coin-${coinRound}`}
                  className="animate-coin-spin h-16 w-16 rounded-full border-4 border-amber-300 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/30 flex items-center justify-center"
                >
                  <Coins className="h-8 w-8" />
                </div>
              </div>

              {coinFlipping ? (
                <div className="text-base font-black text-amber-200 animate-pulse">
                  正在擲硬幣決定誰先射紅心…
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    STEP 1 • 硬幣結果
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-white">
                    由{' '}
                    <span className="text-amber-300">
                      {firstCorkPlayer.name}
                    </span>{' '}
                    先射紅心！
                  </div>
                  <p className="text-xs text-slate-300">
                    射紅心順序：
                    <strong className="text-white mx-1">
                      ① {firstCorkPlayer.name}
                    </strong>
                    →
                    <strong className="text-white mx-1">
                      ② {secondCorkPlayer.name}
                    </strong>
                    （各投 1 鏢）
                  </p>
                </div>
              )}

              {/* Live optional board hit preview during Bull-Off */}
              {!coinFlipping && (
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <div className="rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2">
                    <div className="text-[10px] text-slate-400">
                      ① {firstCorkPlayer.name} 命中
                    </div>
                    <div className="text-base font-black font-mono text-cyan-300">
                      {hit1 ? hit1.label : '待投鏢…'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2">
                    <div className="text-[10px] text-slate-400">
                      ② {secondCorkPlayer.name} 命中
                    </div>
                    <div className="text-base font-black font-mono text-rose-300">
                      {hit2 ? hit2.label : '待投鏢…'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Players Judge Who Is Closer to Bull */}
            {!coinFlipping && (
              <div className="space-y-2.5">
                <div className="text-center text-xs font-bold uppercase tracking-wider text-slate-300">
                  STEP 2 • 雙方確認誰較靠近紅心，點擊選擇先攻玩家
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handlePickFirstTwoPlayer(0)}
                    className="rounded-2xl border-2 border-red-500/70 bg-red-500/15 px-4 py-4 text-center hover:bg-red-500/25 active:scale-[0.98] transition"
                  >
                    <div className="text-[11px] font-bold text-red-300">
                      離紅心較近
                    </div>
                    <div className="mt-1 text-lg sm:text-xl font-black text-white truncate">
                      {players[0].name}
                    </div>
                    <div className="mt-1 text-xs font-bold text-red-200">
                      設為先攻（P1）→
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePickFirstTwoPlayer(1)}
                    className="rounded-2xl border-2 border-blue-500/70 bg-blue-500/15 px-4 py-4 text-center hover:bg-blue-500/25 active:scale-[0.98] transition"
                  >
                    <div className="text-[11px] font-bold text-sky-300">
                      離紅心較近
                    </div>
                    <div className="mt-1 text-lg sm:text-xl font-black text-white truncate">
                      {players[1].name}
                    </div>
                    <div className="mt-1 text-xs font-bold text-sky-200">
                      設為先攻（P1）→
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Footer Utilities */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={handleRethrowCoin}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                平手重比 / 重擲硬幣
              </button>

              <button
                type="button"
                onClick={() => onConfirmOrder(pendingConfig)}
                className="text-xs font-semibold text-slate-400 hover:text-white underline underline-offset-4 transition"
              >
                略過比紅心，依原順序開打 →
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // === 3-4 PLAYER MODE: RANDOM DRAW / CUSTOM ORDER ===
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
      <div className="w-full max-w-lg rounded-3xl border-2 border-cyan-400/50 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Shuffle className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                決定多人出賽順序（{activeMultiOrder.length} 人）
              </h2>
              <p className="text-xs text-slate-400">
                可隨機抽籤，或比完紅心後手動上下調整順序
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
            aria-label="取消"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <button
            type="button"
            onClick={handleShuffleMulti}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 py-2.5 text-sm font-black text-amber-200 hover:bg-amber-500/25 active:scale-[0.99] transition"
          >
            <Shuffle className="h-4 w-4" />
            🎲 隨機抽籤決定順序
          </button>

          <div className="space-y-2">
            {activeMultiOrder.map((p, idx) => (
              <div
                key={`${p.originalIndex}-${p.name}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-7 w-7 shrink-0 rounded-lg bg-cyan-500 text-slate-950 text-xs font-black flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-white truncate">
                    {p.name}
                  </span>
                  {idx === 0 && (
                    <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      先攻
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveMultiPlayer(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:text-white disabled:opacity-30 transition"
                    title="往前調"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveMultiPlayer(idx, 1)}
                    disabled={idx === activeMultiOrder.length - 1}
                    className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:text-white disabled:opacity-30 transition"
                    title="往後調"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onConfirmOrder(applyPlayerOrder(pendingConfig, activeMultiOrder))
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 py-3.5 text-base font-black text-slate-950 shadow-lg shadow-cyan-500/20 hover:brightness-110 transition"
          >
            <Play className="h-5 w-5 fill-current" />
            確認順序・開始比賽！
          </button>
        </div>
      </div>
    </div>
  )
}
