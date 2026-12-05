import { Bomb, Flame, Shield, Skull, Sparkles, Swords, Zap } from 'lucide-react'
import { PARTY_NUMBERS } from '../game/partyEngine'
import type { PartyState } from '../game/types'

const TERRITORY_OWNER_STYLES = [
  {
    tile: 'border-red-400 bg-gradient-to-br from-red-500/40 to-rose-700/35 text-white shadow-red-500/20',
    badge: 'bg-red-500 text-white',
    dot: 'bg-red-400',
  },
  {
    tile: 'border-sky-400 bg-gradient-to-br from-sky-500/40 to-blue-700/35 text-white shadow-sky-500/20',
    badge: 'bg-sky-500 text-white',
    dot: 'bg-sky-400',
  },
  {
    tile: 'border-emerald-400 bg-gradient-to-br from-emerald-500/40 to-teal-700/35 text-white shadow-emerald-500/20',
    badge: 'bg-emerald-500 text-slate-950',
    dot: 'bg-emerald-400',
  },
  {
    tile: 'border-amber-400 bg-gradient-to-br from-amber-500/40 to-orange-700/35 text-white shadow-amber-500/20',
    badge: 'bg-amber-400 text-slate-950',
    dot: 'bg-amber-400',
  },
]

function ActionBanner({
  text,
  boom,
  smash,
}: {
  text: string | null
  boom: boolean
  smash: boolean
}) {
  if (!text) return null
  return (
    <div
      className={`mt-2 sm:mt-3 inline-flex items-center gap-2 rounded-2xl border-2 px-4 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-base font-black tracking-wide shadow-lg ${
        boom
          ? 'border-rose-400 bg-rose-600/90 text-white animate-pulse shadow-rose-500/40'
          : smash
            ? 'border-amber-300 bg-amber-500/25 text-amber-100 shadow-amber-500/20'
            : 'border-white/15 bg-black/65 text-slate-100'
      }`}
    >
      {text}
    </div>
  )
}

function PirateBarrelStage({ state }: { state: PartyState }) {
  const remainingUnstabbed = 20 - state.pirateStabbed.length
  const dangerPct =
    remainingUnstabbed > 0 ? Math.round((1 / remainingUnstabbed) * 100) : 100
  const isHighDanger = dangerPct >= 20

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-4 px-4 sm:px-52 md:px-56 text-center">
      {/* Pirate Captain Header + Danger Meter */}
      <div className="flex flex-wrap items-center justify-center gap-3 mb-3">
        <div
          className={`flex items-center gap-2.5 rounded-2xl border-2 px-4 py-1.5 shadow-lg ${
            state.triggeredBoom
              ? 'border-rose-400 bg-rose-600/30 text-rose-100 animate-board-shake'
              : 'border-amber-400/50 bg-amber-950/55 text-amber-200'
          }`}
        >
          <span className="text-2xl sm:text-3xl leading-none">
            {state.triggeredBoom ? '💥' : '🏴‍☠️'}
          </span>
          <div className="text-left">
            <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-300/80">
              PIRATE BARREL
            </div>
            <div className="text-sm sm:text-base font-black text-white">
              剩餘 {remainingUnstabbed} / 20 孔位
            </div>
          </div>
        </div>

        <div
          className={`rounded-2xl border-2 px-4 py-1.5 font-mono font-black ${
            isHighDanger
              ? 'border-rose-400 bg-rose-500/25 text-rose-200 animate-pulse'
              : 'border-cyan-400/40 bg-black/55 text-cyan-200'
          }`}
        >
          <div className="text-[10px] uppercase tracking-wider opacity-80">
            踩雷機率
          </div>
          <div className="text-base sm:text-xl leading-tight">{dangerPct}%</div>
        </div>

        <div className="hidden md:flex items-center gap-1.5 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
          <Sparkles className="h-4 w-4 text-emerald-300" />
          BULL = +300 並排除 2 個安全孔
        </div>
      </div>

      {/* 5x4 Pirate Barrel Slot Grid */}
      <div className="w-full max-w-xl grid grid-cols-5 gap-2 sm:gap-2.5">
        {PARTY_NUMBERS.map((num) => {
          const isStabbed = state.pirateStabbed.includes(num)
          const isBullSafe = state.pirateRevealedSafe.includes(num)
          const isRevealedBomb =
            state.triggeredBoom && num === state.pirateBombNumber

          return (
            <div
              key={num}
              className={`rounded-xl border-2 py-2 sm:py-3 flex flex-col items-center justify-center transition ${
                isRevealedBomb
                  ? 'border-rose-400 bg-rose-600 text-white scale-105 shadow-xl shadow-rose-500/50 animate-pulse'
                  : isStabbed
                    ? 'border-slate-800 bg-slate-950/65 text-slate-600 opacity-55'
                    : 'border-amber-500/45 bg-gradient-to-b from-amber-900/45 to-slate-950/90 text-amber-100 shadow-md'
              }`}
            >
              <span className="text-base sm:text-xl font-black font-mono leading-none">
                {num}
              </span>
              <span className="mt-1 text-xs leading-none">
                {isRevealedBomb ? (
                  <Skull className="h-4 w-4 text-white" />
                ) : isBullSafe ? (
                  <Shield className="h-3.5 w-3.5 text-emerald-400" />
                ) : isStabbed ? (
                  <Swords className="h-3.5 w-3.5 text-cyan-400" />
                ) : (
                  <span className="text-[10px] text-amber-300/70 font-bold">
                    SAFE?
                  </span>
                )}
              </span>
            </div>
          )
        })}
      </div>

      <ActionBanner
        text={state.lastActionBanner}
        boom={state.triggeredBoom}
        smash={state.triggeredSmash}
      />
    </div>
  )
}

function BrickBreakerStage({ state }: { state: PartyState }) {
  const remainingBricks = PARTY_NUMBERS.filter(
    (n) => (state.brickHp[n] ?? 0) > 0,
  ).length

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-4 px-4 sm:px-52 md:px-56 text-center">
      {/* Brick Counter + BULL Laser Tip */}
      <div className="flex flex-wrap items-center justify-center gap-3 mb-3">
        <div className="rounded-2xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-1.5 font-mono font-black text-cyan-200 text-sm sm:text-lg">
          剩餘磚塊 <strong className="text-white">{remainingBricks}</strong> / 20
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-400/45 bg-amber-500/15 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-amber-200">
          <Zap className="h-4 w-4 text-amber-300" />
          S/D/T = 1/2/3 傷 • BULL 雷射轟炸 3 磚
        </div>
      </div>

      {/* 5x4 Neon Arcade Brick Wall */}
      <div className="w-full max-w-xl grid grid-cols-5 gap-2 sm:gap-2.5">
        {PARTY_NUMBERS.map((num) => {
          const hp = state.brickHp[num] ?? 0
          const justHit = state.lastHitBricks.includes(num)

          const brickCls =
            hp === 3
              ? 'border-cyan-400/80 bg-gradient-to-b from-cyan-500/35 to-blue-700/45 text-white shadow-md shadow-cyan-500/15'
              : hp === 2
                ? 'border-amber-400/80 bg-gradient-to-b from-amber-500/35 to-orange-700/45 text-amber-100 shadow-md shadow-amber-500/15'
                : hp === 1
                  ? 'border-rose-400 bg-gradient-to-b from-rose-500/45 to-red-800/55 text-white shadow-md shadow-rose-500/25'
                  : 'border-slate-800/70 bg-slate-950/40 text-slate-700 opacity-35'

          return (
            <div
              key={num}
              className={`rounded-xl border-2 py-2 sm:py-3 px-1.5 flex flex-col items-center justify-center transition ${brickCls} ${
                justHit ? 'ring-2 ring-white animate-hit-pulse' : ''
              }`}
            >
              <span className="text-lg sm:text-2xl font-black font-mono leading-none">
                {num}
              </span>
              <div className="mt-1.5 flex items-center gap-1">
                {hp > 0 ? (
                  [1, 2, 3].map((pip) => (
                    <span
                      key={pip}
                      className={`h-1.5 w-3 rounded-full ${
                        pip <= hp ? 'bg-current' : 'bg-black/40'
                      }`}
                    />
                  ))
                ) : (
                  <span className="text-[10px] font-bold">破</span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <ActionBanner
        text={state.lastActionBanner}
        boom={state.triggeredBoom}
        smash={state.triggeredSmash}
      />
    </div>
  )
}

function TerritoryWarStage({ state }: { state: PartyState }) {
  const bullCell = state.territories[25]
  const bullStyle =
    bullCell && bullCell.ownerIndex !== null
      ? TERRITORY_OWNER_STYLES[bullCell.ownerIndex % TERRITORY_OWNER_STYLES.length]
      : null

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-3 px-4 sm:px-52 md:px-56 text-center">
      {/* Territory Count Chips */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-2.5">
        {state.players.map((p, idx) => {
          const st = TERRITORY_OWNER_STYLES[idx % TERRITORY_OWNER_STYLES.length]
          return (
            <span
              key={idx}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs sm:text-sm font-black ${
                idx === state.currentPlayerIndex
                  ? st.tile
                  : 'border-white/15 bg-black/50 text-slate-300'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full ${st.dot}`} />
              {p.name}: <strong className="font-mono">{p.specialCount} 塊</strong>
            </span>
          )
        })}
      </div>

      {/* 5x4 Territory Map + BULL Citadel */}
      <div className="w-full max-w-xl space-y-2">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {PARTY_NUMBERS.map((num) => {
            const cell = state.territories[num]
            const ownerIdx = cell?.ownerIndex ?? null
            const st =
              ownerIdx !== null
                ? TERRITORY_OWNER_STYLES[ownerIdx % TERRITORY_OWNER_STYLES.length]
                : null
            const justClaimed = state.lastClaimedTerritory === num

            return (
              <div
                key={num}
                className={`rounded-xl border-2 py-1.5 sm:py-2.5 flex flex-col items-center justify-center transition ${
                  st
                    ? `${st.tile} shadow-md`
                    : 'border-slate-800 bg-slate-950/70 text-slate-400'
                } ${justClaimed ? 'ring-2 ring-white animate-hit-pulse' : ''}`}
              >
                <span className="text-base sm:text-xl font-black font-mono leading-none">
                  {num}
                </span>
                <div className="mt-1 flex items-center gap-0.5 h-3">
                  {ownerIdx !== null ? (
                    Array.from({ length: cell.shields }, (_, i) => (
                      <Shield key={i} className="h-3 w-3 fill-current" />
                    ))
                  ) : (
                    <span className="text-[9px] text-slate-600">中立</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* BULL Citadel Bonus Tile */}
        <div
          className={`rounded-xl border-2 px-4 py-2 flex items-center justify-between transition ${
            bullStyle
              ? `${bullStyle.tile} shadow-lg`
              : 'border-rose-500/40 bg-rose-950/35 text-rose-200'
          } ${state.lastClaimedTerritory === 25 ? 'ring-2 ring-white animate-hit-pulse' : ''}`}
        >
          <span className="text-xs sm:text-sm font-black tracking-wider">
            🎯 BULL 要塞（D-BULL 額外掠奪敵方 1 塊領地！）
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-black">
            {bullCell?.ownerIndex !== null && bullCell?.ownerIndex !== undefined ? (
              <>
                {state.players[bullCell.ownerIndex]?.name}
                {Array.from({ length: bullCell.shields }, (_, i) => (
                  <Shield key={i} className="h-3.5 w-3.5 fill-current" />
                ))}
              </>
            ) : (
              '尚未佔領'
            )}
          </span>
        </div>
      </div>

      <ActionBanner
        text={state.lastActionBanner}
        boom={state.triggeredBoom}
        smash={state.triggeredSmash}
      />
    </div>
  )
}

function BombPanicStage({ state }: { state: PartyState }) {
  // Visual danger meter based on 0..300 scale (secret limit is hidden between 220..320!)
  const visualPct = state.triggeredBoom
    ? 100
    : Math.min(98, Math.round((state.bombPressure / 280) * 100))

  const heatLevel = state.triggeredBoom
    ? {
        label: '💥 BOOM!! 炸彈引爆！',
        color: 'text-rose-200',
        bar: 'from-rose-600 to-red-500',
        ring: 'border-rose-400 bg-rose-600/35 shadow-rose-500/50 animate-board-shake',
      }
    : state.bombPressure >= 200
      ? {
          label: '🔥 CRITICAL!! 隨時會爆！！',
          color: 'text-rose-300',
          bar: 'from-orange-500 via-rose-500 to-red-600',
          ring: 'border-rose-400 bg-rose-950/65 shadow-rose-500/40 animate-pulse',
        }
      : state.bombPressure >= 120
        ? {
            label: '⚠️ WARNING! 壓力快速升高',
            color: 'text-amber-300',
            bar: 'from-amber-400 to-orange-500',
            ring: 'border-amber-400/70 bg-amber-950/45 shadow-amber-500/25',
          }
        : {
            label: '😌 SAFE • 炸彈計時中',
            color: 'text-emerald-300',
            bar: 'from-emerald-400 to-cyan-400',
            ring: 'border-cyan-400/50 bg-slate-900/80 shadow-cyan-500/20',
          }

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-3 sm:-translate-y-5 px-4 sm:px-52 md:px-56 text-center">
      {/* Giant Ticking Bomb */}
      <div
        className={`relative h-36 w-36 sm:h-44 sm:w-44 rounded-full border-4 flex flex-col items-center justify-center shadow-2xl transition-all ${heatLevel.ring}`}
      >
        {state.triggeredBoom ? (
          <Flame className="h-14 w-14 sm:h-16 sm:w-16 text-amber-300" />
        ) : (
          <Bomb className="h-12 w-12 sm:h-14 sm:w-14 text-white mb-1" />
        )}
        <div className="text-3xl sm:text-4xl font-black font-mono tabular-nums text-white leading-none">
          {state.bombPressure}
        </div>
        <div className="text-[10px] sm:text-xs font-mono font-bold text-slate-300 mt-1">
          {state.triggeredBoom
            ? `LIMIT: ${state.bombLimit}`
            : 'LIMIT: ??? (220~320)'}
        </div>
      </div>

      {/* Heat Label & Pressure Bar */}
      <div className={`mt-4 text-base sm:text-xl font-black tracking-wide ${heatLevel.color}`}>
        {heatLevel.label}
      </div>

      <div className="mt-2.5 w-full max-w-md h-5 rounded-full bg-slate-900 border border-white/15 overflow-hidden p-0.5 shadow-inner">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${heatLevel.bar} transition-all duration-300`}
          style={{ width: `${Math.max(4, visualPct)}%` }}
        />
      </div>

      {/* Quick Party Rules Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-bold">
        <span className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1 text-cyan-200">
          ❄️ BULL 冷凍減壓 -25 / -40
        </span>
        <span className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-rose-200">
          ⚠️ MISS 懲罰 +25
        </span>
      </div>

      <ActionBanner
        text={state.lastActionBanner}
        boom={state.triggeredBoom}
        smash={state.triggeredSmash}
      />
    </div>
  )
}

export function PartyCabinetStage({ state }: { state: PartyState }) {
  switch (state.partyMode) {
    case 'pirate_barrel':
      return <PirateBarrelStage state={state} />
    case 'brick_breaker':
      return <BrickBreakerStage state={state} />
    case 'territory':
      return <TerritoryWarStage state={state} />
    case 'bomb_panic':
      return <BombPanicStage state={state} />
  }
}
