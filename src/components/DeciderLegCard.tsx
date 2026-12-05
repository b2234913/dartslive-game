import { ArrowLeft, Coins, RefreshCw, Swords, Target } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DartHit } from '../board/types'
import type { LegGameType, MatchState } from '../game/types'
import { playCoinFlipSound, playCoinResultSound } from '../utils/sound'

interface DeciderLegCardProps {
  match: MatchState
  bullHits: DartHit[]
  soundEnabled?: boolean
  onResetBullHits: () => void
  onSelectDeciderGame: (gameType: LegGameType, starterIndex: number) => void
}

type DeciderStep = 'cork' | 'attack_choice' | 'game_choice'

export function DeciderLegCard({
  match,
  bullHits,
  soundEnabled = true,
  onResetBullHits,
  onSelectDeciderGame,
}: DeciderLegCardProps) {
  const players = match.config.players
  const isTwoPlayer = players.length === 2

  const [step, setStep] = useState<DeciderStep>('cork')
  const [coinRound, setCoinRound] = useState(0)
  const [coinWinnerIdx, setCoinWinnerIdx] = useState<number>(() =>
    Math.floor(Math.random() * players.length),
  )
  const [coinFlipping, setCoinFlipping] = useState(true)

  // Index of player who won the Bull-Off (closest to bull)
  const [corkWinnerIdx, setCorkWinnerIdx] = useState<number>(
    match.legStarterIndex,
  )
  // Resolved starter & game chooser after attack_choice
  const [starterIdx, setStarterIdx] = useState<number>(match.legStarterIndex)
  const [gameChooserIdx, setGameChooserIdx] = useState<number>(
    (match.legStarterIndex + 1) % players.length,
  )

  useEffect(() => {
    if (step !== 'cork') return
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
  }, [step, coinRound, soundEnabled])

  const handleRethrowCoin = () => {
    setCoinWinnerIdx(Math.floor(Math.random() * players.length))
    setCoinFlipping(true)
    setCoinRound((r) => r + 1)
    onResetBullHits()
  }

  const handlePickCorkWinner = (winnerIdx: number) => {
    setCorkWinnerIdx(winnerIdx)
    if (isTwoPlayer) {
      setStep('attack_choice')
    } else {
      // 3-4 players: winner goes first, last player picks game (or group decides)
      setStarterIdx(winnerIdx)
      setGameChooserIdx((winnerIdx + 1) % players.length)
      setStep('game_choice')
    }
  }

  const handleChooseFirstOrSecond = (winnerGoesFirst: boolean) => {
    const otherIdx = corkWinnerIdx === 0 ? 1 : 0
    if (winnerGoesFirst) {
      // Closer to bull chose FIRST attack -> second thrower picks the game!
      setStarterIdx(corkWinnerIdx)
      setGameChooserIdx(otherIdx)
    } else {
      // Closer to bull chose SECOND attack -> closer player picks the game, opponent goes first!
      setStarterIdx(otherIdx)
      setGameChooserIdx(corkWinnerIdx)
    }
    setStep('game_choice')
  }

  const otherPlayerIdx = corkWinnerIdx === 0 ? 1 : 0
  const secondCorkIdx = (coinWinnerIdx + 1) % players.length
  const isFinalDecider = match.currentLegIndex === match.legPlan.length - 1

  return (
    <div className="rounded-3xl border-2 border-amber-400/70 bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-950 p-5 sm:p-8 text-center space-y-6 shadow-2xl shadow-amber-500/15">
      {/* Top Badge & Progress Pills */}
      <div className="flex flex-col items-center gap-2.5">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-400/15 px-3.5 py-1 text-xs font-black tracking-wider text-amber-200">
          <Swords className="h-4 w-4" />
          {isFinalDecider
            ? `FINAL DECIDER LEG • LEG ${match.currentLegIndex + 1}`
            : `CHOICE LEG • LEG ${match.currentLegIndex + 1} / ${match.legPlan.length}`}
        </div>

        <div className="flex items-center gap-2 text-[11px] font-bold">
          <span
            className={`rounded-full px-2.5 py-0.5 ${
              step === 'cork'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            1. 擲硬幣比紅心
          </span>
          {isTwoPlayer && (
            <span
              className={`rounded-full px-2.5 py-0.5 ${
                step === 'attack_choice'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              2. 選先攻 / 後攻
            </span>
          )}
          <span
            className={`rounded-full px-2.5 py-0.5 ${
              step === 'game_choice'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {isTwoPlayer ? '3.' : '2.'} 後攻選項目
          </span>
        </div>
      </div>

      {/* === STEP 1: COIN TOSS & BULL-OFF (CORK) === */}
      {step === 'cork' && (
        <div className="max-w-xl mx-auto space-y-5">
          <div className="rounded-2xl border border-amber-400/35 bg-slate-950/75 p-4 sm:p-5 space-y-3">
            <div className="flex justify-center">
              <div
                key={`decider-coin-${coinRound}`}
                className="animate-coin-spin h-14 w-14 rounded-full border-4 border-amber-300 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 text-slate-950 shadow-lg flex items-center justify-center"
              >
                <Coins className="h-7 w-7" />
              </div>
            </div>

            {coinFlipping ? (
              <div className="text-base font-black text-amber-200 animate-pulse">
                決勝局擲硬幣中，決定誰先射紅心…
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-xl sm:text-2xl font-black text-white">
                  決勝局比紅心！由{' '}
                  <span className="text-amber-300">
                    {players[coinWinnerIdx]}
                  </span>{' '}
                  先射！
                </div>
                <p className="text-xs text-slate-300">
                  {isTwoPlayer ? (
                    <>
                      射紅心順序：
                      <strong className="text-white mx-1">
                        ① {players[coinWinnerIdx]}
                      </strong>
                      →
                      <strong className="text-white mx-1">
                        ② {players[secondCorkIdx]}
                      </strong>
                      ，較靠近紅心者可選擇<strong>先攻</strong>或<strong>後攻（選項目）</strong>
                    </>
                  ) : (
                    <>由 {players[coinWinnerIdx]} 先射紅心，點擊最靠近紅心的玩家</>
                  )}
                </p>
              </div>
            )}

            {/* Live optional dart hits during decider cork */}
            {!coinFlipping && isTwoPlayer && (
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <div className="rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2">
                  <div className="text-[10px] text-slate-400">
                    ① {players[coinWinnerIdx]} 命中
                  </div>
                  <div className="text-base font-black font-mono text-cyan-300">
                    {bullHits[0] ? bullHits[0].label : '待投鏢…'}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2">
                  <div className="text-[10px] text-slate-400">
                    ② {players[secondCorkIdx]} 命中
                  </div>
                  <div className="text-base font-black font-mono text-rose-300">
                    {bullHits[1] ? bullHits[1].label : '待投鏢…'}
                  </div>
                </div>
              </div>
            )}
          </div>

          {!coinFlipping && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center justify-center gap-1.5">
                <Target className="h-3.5 w-3.5 text-amber-400" />
                目視確認誰較靠近紅心？
              </div>
              <div
                className={`grid gap-3 ${
                  players.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
                }`}
              >
                {players.map((name, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handlePickCorkWinner(idx)}
                    className={`rounded-2xl border-2 px-4 py-4 text-center transition active:scale-[0.98] ${
                      idx === 0
                        ? 'border-red-500/70 bg-red-500/15 hover:bg-red-500/25'
                        : idx === 1
                          ? 'border-blue-500/70 bg-blue-500/15 hover:bg-blue-500/25'
                          : 'border-emerald-500/70 bg-emerald-500/15 hover:bg-emerald-500/25'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-slate-300">
                      最靠近紅心
                    </div>
                    <div className="mt-1 text-lg sm:text-xl font-black text-white truncate">
                      {name}
                    </div>
                  </button>
                ))}
              </div>

              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={handleRethrowCoin}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  平手重比 / 重擲硬幣
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* === STEP 2: BULL WINNER CHOOSES FIRST ATTACK OR SECOND ATTACK (GAME CHOICE) === */}
      {step === 'attack_choice' && isTwoPlayer && (
        <div className="max-w-xl mx-auto space-y-5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              🎯 <span className="text-amber-300">{players[corkWinnerIdx]}</span>{' '}
              贏得比紅心！
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              請選擇要<strong>先攻</strong>，還是<strong>後攻（換取選擇遊戲項目權）</strong>？
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => handleChooseFirstOrSecond(true)}
              className="rounded-2xl border-2 border-cyan-400 bg-cyan-500/15 p-5 text-center hover:bg-cyan-500/25 active:scale-[0.98] transition space-y-1.5"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                FIRST ATTACK
              </div>
              <div className="text-2xl font-black text-white">我選先攻</div>
              <div className="text-xs text-slate-300">
                由 <strong className="text-cyan-200">{players[corkWinnerIdx]}</strong> 先攻
                <br />
                由後攻的 <strong className="text-amber-300">{players[otherPlayerIdx]}</strong> 選遊戲項目
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleChooseFirstOrSecond(false)}
              className="rounded-2xl border-2 border-amber-400 bg-amber-500/15 p-5 text-center hover:bg-amber-500/25 active:scale-[0.98] transition space-y-1.5"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                SECOND ATTACK + CHOICE
              </div>
              <div className="text-2xl font-black text-white">我選後攻</div>
              <div className="text-xs text-slate-300">
                讓 <strong className="text-cyan-200">{players[otherPlayerIdx]}</strong> 先攻
                <br />
                由後攻的 <strong className="text-amber-300">{players[corkWinnerIdx]}</strong> 選遊戲項目
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setStep('cork')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回重新選擇比紅心結果
          </button>
        </div>
      )}

      {/* === STEP 3: SECOND THROWER PICKS THE DECIDER GAME (01 vs CRICKET) === */}
      {step === 'game_choice' && (
        <div className="max-w-lg mx-auto space-y-5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              請{' '}
              <span className="text-amber-300">{players[gameChooserIdx]}</span>
              （後攻）選擇決勝局項目！
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              本局將由{' '}
              <strong className="text-cyan-300">{players[starterIdx]}</strong>{' '}
              先攻
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onSelectDeciderGame('01', starterIdx)}
              className="rounded-2xl border-2 border-red-500 bg-red-500/20 p-5 text-center hover:bg-red-500/30 active:scale-[0.98] transition"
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
              onClick={() => onSelectDeciderGame('cricket', starterIdx)}
              className="rounded-2xl border-2 border-blue-500 bg-blue-500/20 p-5 text-center hover:bg-blue-500/30 active:scale-[0.98] transition"
            >
              <div className="text-2xl font-black text-white">CRICKET</div>
              <div className="mt-1 text-xs text-slate-300">
                {match.config.cricketVariant.toUpperCase()}
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setStep(isTwoPlayer ? 'attack_choice' : 'cork')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回上一步
          </button>
        </div>
      )}
    </div>
  )
}
