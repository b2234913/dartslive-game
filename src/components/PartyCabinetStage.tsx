import { Bomb, Flame, Sparkles, Zap } from 'lucide-react'
import { BOARD_NUMBERS_CLOCKWISE } from '../board/dartsliveProtocol'
import { PARTY_NUMBERS } from '../game/partyEngine'
import type { PartyState } from '../game/types'

const CX = 250
const CY = 250

const TERRITORY_PALETTE = [
  {
    fill: '#ef4444',
    fillSoft: 'rgba(239, 68, 68, 0.28)',
    stroke: '#fca5a5',
    text: '#fecaca',
    chip: 'border-red-400 bg-red-500/25 text-white',
    dot: 'bg-red-400',
  },
  {
    fill: '#0ea5e9',
    fillSoft: 'rgba(14, 165, 233, 0.28)',
    stroke: '#7dd3fc',
    text: '#bae6fd',
    chip: 'border-sky-400 bg-sky-500/25 text-white',
    dot: 'bg-sky-400',
  },
  {
    fill: '#10b981',
    fillSoft: 'rgba(16, 185, 129, 0.28)',
    stroke: '#6ee7b7',
    text: '#a7f3d0',
    chip: 'border-emerald-400 bg-emerald-500/25 text-white',
    dot: 'bg-emerald-400',
  },
  {
    fill: '#f59e0b',
    fillSoft: 'rgba(245, 158, 11, 0.28)',
    stroke: '#fcd34d',
    text: '#fde68a',
    chip: 'border-amber-400 bg-amber-500/25 text-white',
    dot: 'bg-amber-400',
  },
]

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeSectorPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startAngle: number,
  endAngle: number,
): string {
  const outerStart = polarToCartesian(cx, cy, rOuter, startAngle)
  const outerEnd = polarToCartesian(cx, cy, rOuter, endAngle)
  const innerEnd = polarToCartesian(cx, cy, rInner, endAngle)
  const innerStart = polarToCartesian(cx, cy, rInner, startAngle)
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1'

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ')
}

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
      className={`mt-1.5 sm:mt-2 inline-flex items-center gap-2 rounded-2xl border-2 px-4 sm:px-5 py-1 sm:py-1.5 text-xs sm:text-base font-black tracking-wide shadow-lg ${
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
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-3 px-4 sm:px-52 md:px-56 text-center">
      {/* Compact Top Status Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-1.5">
        <span className="rounded-xl border border-amber-400/50 bg-amber-950/60 px-3 py-1 text-xs sm:text-sm font-black text-amber-200">
          剩餘 <strong className="text-white font-mono">{remainingUnstabbed}</strong> / 20 孔
        </span>
        <span
          className={`rounded-xl border px-3 py-1 text-xs sm:text-sm font-black font-mono ${
            isHighDanger
              ? 'border-rose-400 bg-rose-500/25 text-rose-200 animate-pulse'
              : 'border-cyan-400/40 bg-black/55 text-cyan-200'
          }`}
        >
          踩雷率 {dangerPct}%
        </span>
        <span className="hidden md:inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200">
          <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
          BULL 排除 2 安全孔 +300
        </span>
      </div>

      {/* Circular 20-Wedge Pirate Barrel Dartboard */}
      <div
        className={`w-[min(82vw,58vh,470px)] aspect-square shrink-0 ${
          state.triggeredBoom ? 'animate-board-shake' : ''
        }`}
      >
        <svg viewBox="0 0 500 500" className="w-full h-full drop-shadow-2xl">
          {/* Outer Wooden Barrel Rim */}
          <circle
            cx={CX}
            cy={CY}
            r={244}
            fill="#0b101d"
            stroke="#b45309"
            strokeWidth="5"
          />
          <circle
            cx={CX}
            cy={CY}
            r={196}
            fill="#111827"
            stroke="#f59e0b"
            strokeOpacity="0.45"
            strokeWidth="2"
          />

          {/* 20 Physical Dartboard Wedges */}
          {BOARD_NUMBERS_CLOCKWISE.map((num, idx) => {
            const centerAngle = idx * 18
            const startAngle = centerAngle - 8.4
            const endAngle = centerAngle + 8.4
            const isStabbed = state.pirateStabbed.includes(num)
            const isBullSafe = state.pirateRevealedSafe.includes(num)
            const isRevealedBomb =
              state.triggeredBoom && num === state.pirateBombNumber

            const fill = isRevealedBomb
              ? '#ef4444'
              : isBullSafe
                ? 'rgba(16, 185, 129, 0.22)'
                : isStabbed
                  ? '#0f172a'
                  : idx % 2 === 0
                    ? '#78350f'
                    : '#92400e'

            const stroke = isRevealedBomb
              ? '#ffffff'
              : isBullSafe
                ? '#34d399'
                : isStabbed
                  ? '#1e293b'
                  : '#fbbf24'

            const iconPos = polarToCartesian(CX, CY, 130, centerAngle)
            const numPos = polarToCartesian(CX, CY, 219, centerAngle)

            return (
              <g key={num}>
                <path
                  d={describeSectorPath(CX, CY, 64, 192, startAngle, endAngle)}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isRevealedBomb ? 3.5 : isStabbed ? 1 : 1.5}
                  strokeOpacity={isStabbed && !isBullSafe ? 0.6 : 0.9}
                />

                {/* Inner wedge status icon */}
                <text
                  x={iconPos.x}
                  y={iconPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={isRevealedBomb ? 26 : isStabbed ? 18 : 15}
                  fontWeight="900"
                  fill={
                    isRevealedBomb
                      ? '#ffffff'
                      : isBullSafe
                        ? '#6ee7b7'
                        : isStabbed
                          ? '#38bdf8'
                          : '#fde68a'
                  }
                  opacity={isStabbed && !isBullSafe ? 0.65 : 1}
                >
                  {isRevealedBomb
                    ? '💥'
                    : isBullSafe
                      ? '🛡'
                      : isStabbed
                        ? '⚔'
                        : '?'}
                </text>

                {/* Real Dartboard Number Ring */}
                <text
                  x={numPos.x}
                  y={numPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="19"
                  fontWeight="900"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fill={
                    isRevealedBomb
                      ? '#fca5a5'
                      : isStabbed
                        ? '#475569'
                        : '#fef3c7'
                  }
                >
                  {num}
                </text>
              </g>
            )
          })}

          {/* Center BULL Pirate Captain Hub */}
          <circle
            cx={CX}
            cy={CY}
            r={56}
            fill={state.triggeredBoom ? '#991b1b' : '#1e1b4b'}
            stroke={state.triggeredBoom ? '#f87171' : '#fbbf24'}
            strokeWidth="4"
          />
          <text
            x={CX}
            y={CY - 10}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="30"
          >
            {state.triggeredBoom ? '💥' : '🏴‍☠️'}
          </text>
          <text
            x={CX}
            y={CY + 24}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="13"
            fontWeight="900"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fill={isHighDanger ? '#fca5a5' : '#fde68a'}
          >
            {state.triggeredBoom ? 'BOOM!' : 'BULL 🛡'}
          </text>
        </svg>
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

  const rings = [
    { tier: 1, rIn: 64, rOut: 103 },
    { tier: 2, rIn: 107, rOut: 146 },
    { tier: 3, rIn: 150, rOut: 190 },
  ]

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-3 px-4 sm:px-52 md:px-56 text-center">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-1.5">
        <span className="rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-3.5 py-1 text-xs sm:text-sm font-black font-mono text-cyan-200">
          剩餘磚區 <strong className="text-white">{remainingBricks}</strong> / 20
        </span>
        <span className="inline-flex items-center gap-1 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-1 text-xs sm:text-sm font-bold text-amber-200">
          <Zap className="h-3.5 w-3.5 text-amber-300" />
          3 層扇形磚牆 • BULL 雷射轟 3 區
        </span>
      </div>

      {/* Circular 20-Wedge Concentric 3-Layer Neon Brick Dartboard */}
      <div className="w-[min(82vw,58vh,470px)] aspect-square shrink-0">
        <svg viewBox="0 0 500 500" className="w-full h-full drop-shadow-2xl">
          <circle
            cx={CX}
            cy={CY}
            r={244}
            fill="#070b14"
            stroke="#22d3ee"
            strokeOpacity="0.65"
            strokeWidth="4"
          />
          <circle
            cx={CX}
            cy={CY}
            r={196}
            fill="#0b1120"
            stroke="#334155"
            strokeWidth="1.5"
          />

          {BOARD_NUMBERS_CLOCKWISE.map((num, idx) => {
            const centerAngle = idx * 18
            const startAngle = centerAngle - 8.2
            const endAngle = centerAngle + 8.2
            const hp = state.brickHp[num] ?? 0
            const justHit = state.lastHitBricks.includes(num)
            const numPos = polarToCartesian(CX, CY, 219, centerAngle)

            const activeColor =
              hp === 3 ? '#06b6d4' : hp === 2 ? '#f59e0b' : '#f43f5e'
            const activeStroke =
              hp === 3 ? '#67e8f9' : hp === 2 ? '#fde68a' : '#fda4af'

            return (
              <g key={num}>
                {rings.map((ring) => {
                  const intact = hp >= ring.tier
                  return (
                    <path
                      key={ring.tier}
                      d={describeSectorPath(
                        CX,
                        CY,
                        ring.rIn,
                        ring.rOut,
                        startAngle,
                        endAngle,
                      )}
                      fill={intact ? activeColor : '#0f172a'}
                      fillOpacity={
                        intact
                          ? ring.tier === 3
                            ? 0.92
                            : ring.tier === 2
                              ? 0.78
                              : 0.68
                          : 0.35
                      }
                      stroke={
                        justHit && intact
                          ? '#ffffff'
                          : intact
                            ? activeStroke
                            : '#1e293b'
                      }
                      strokeWidth={justHit && intact ? 2.8 : intact ? 1.4 : 0.8}
                    />
                  )
                })}

                <text
                  x={numPos.x}
                  y={numPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="19"
                  fontWeight="900"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fill={hp === 0 ? '#334155' : justHit ? '#ffffff' : activeStroke}
                >
                  {num}
                </text>
              </g>
            )
          })}

          {/* Center BULL Laser Core */}
          <circle
            cx={CX}
            cy={CY}
            r={55}
            fill="#1e1b4b"
            stroke="#fbbf24"
            strokeWidth="3.5"
          />
          <text
            x={CX}
            y={CY - 10}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="24"
          >
            ⚡
          </text>
          <text
            x={CX}
            y={CY + 16}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="14"
            fontWeight="900"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fill="#fde68a"
          >
            BULL
          </text>
        </svg>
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
  const bullOwnerIdx = bullCell?.ownerIndex ?? null
  const bullPal =
    bullOwnerIdx !== null
      ? TERRITORY_PALETTE[bullOwnerIdx % TERRITORY_PALETTE.length]
      : null

  const shieldRings = [
    { level: 1, rIn: 64, rOut: 103 },
    { level: 2, rIn: 106, rOut: 146 },
    { level: 3, rIn: 149, rOut: 190 },
  ]

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-3 px-4 sm:px-52 md:px-56 text-center">
      {/* Territory Count Chips */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-1.5">
        {state.players.map((p, idx) => {
          const pal = TERRITORY_PALETTE[idx % TERRITORY_PALETTE.length]
          return (
            <span
              key={idx}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs sm:text-sm font-black ${
                idx === state.currentPlayerIndex
                  ? pal.chip
                  : 'border-white/15 bg-black/50 text-slate-300'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full ${pal.dot}`} />
              {p.name}: <strong className="font-mono">{p.specialCount} 塊</strong>
            </span>
          )
        })}
      </div>

      {/* Circular 20-Wedge Territory Dartboard + Center BULL Citadel */}
      <div className="w-[min(82vw,58vh,470px)] aspect-square shrink-0">
        <svg viewBox="0 0 500 500" className="w-full h-full drop-shadow-2xl">
          {/* Outer Board Rim */}
          <circle
            cx={CX}
            cy={CY}
            r={244}
            fill="#070b14"
            stroke="#475569"
            strokeWidth="4"
          />
          <circle
            cx={CX}
            cy={CY}
            r={196}
            fill="#0b1120"
            stroke="#334155"
            strokeWidth="2"
          />

          {/* 20 Pie-Slice Territory Wedges (3 concentric shield layers each!) */}
          {BOARD_NUMBERS_CLOCKWISE.map((num, idx) => {
            const centerAngle = idx * 18
            const startAngle = centerAngle - 8.4
            const endAngle = centerAngle + 8.4
            const cell = state.territories[num]
            const ownerIdx = cell?.ownerIndex ?? null
            const shields = cell?.shields ?? 0
            const pal =
              ownerIdx !== null
                ? TERRITORY_PALETTE[ownerIdx % TERRITORY_PALETTE.length]
                : null
            const justClaimed = state.lastClaimedTerritory === num
            const numPos = polarToCartesian(CX, CY, 219, centerAngle)
            const badgePos = polarToCartesian(CX, CY, 126, centerAngle)

            return (
              <g key={num}>
                {/* Base sector backdrop */}
                <path
                  d={describeSectorPath(CX, CY, 63, 191, startAngle, endAngle)}
                  fill={
                    pal
                      ? pal.fillSoft
                      : idx % 2 === 0
                        ? '#0f172a'
                        : '#162033'
                  }
                  stroke={justClaimed ? '#ffffff' : pal ? pal.stroke : '#334155'}
                  strokeWidth={justClaimed ? 3.5 : pal ? 1.5 : 1}
                />

                {/* Concentric shield bands (1 = inner, 2 = inner+mid, 3 = full glowing wedge!) */}
                {pal &&
                  shieldRings.map((ring) => {
                    if (shields < ring.level) return null
                    return (
                      <path
                        key={ring.level}
                        d={describeSectorPath(
                          CX,
                          CY,
                          ring.rIn,
                          ring.rOut,
                          startAngle + 0.5,
                          endAngle - 0.5,
                        )}
                        fill={pal.fill}
                        fillOpacity={
                          ring.level === 3
                            ? 0.9
                            : ring.level === 2
                              ? 0.72
                              : 0.56
                        }
                        stroke={pal.stroke}
                        strokeOpacity="0.65"
                        strokeWidth="1"
                      />
                    )
                  })}

                {/* Shield count indicator on owned sectors */}
                {pal && shields > 0 && (
                  <text
                    x={badgePos.x}
                    y={badgePos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="12"
                    fontWeight="900"
                    fill="#ffffff"
                    style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}
                  >
                    {'★'.repeat(shields)}
                  </text>
                )}

                {/* Real Dartboard Outer Number Ring */}
                <text
                  x={numPos.x}
                  y={numPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="19"
                  fontWeight="900"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fill={justClaimed ? '#ffffff' : pal ? pal.text : '#94a3b8'}
                >
                  {num}
                </text>
              </g>
            )
          })}

          {/* Center BULL Citadel */}
          <circle
            cx={CX}
            cy={CY}
            r={55}
            fill={bullPal ? bullPal.fill : '#1f1024'}
            fillOpacity={bullPal ? 0.85 : 1}
            stroke={
              state.lastClaimedTerritory === 25
                ? '#ffffff'
                : bullPal
                  ? bullPal.stroke
                  : '#f43f5e'
            }
            strokeWidth={state.lastClaimedTerritory === 25 ? 4.5 : 3.5}
          />
          <text
            x={CX}
            y={CY - 8}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="16"
            fontWeight="900"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fill="#ffffff"
          >
            BULL
          </text>
          <text
            x={CX}
            y={CY + 14}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="12"
            fontWeight="900"
            fill={bullPal ? '#ffffff' : '#fda4af'}
          >
            {bullOwnerIdx !== null
              ? '★'.repeat(bullCell.shields)
              : 'D50 掠奪!'}
          </text>
        </svg>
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
  const visualPct = state.triggeredBoom
    ? 100
    : Math.min(98, Math.round((state.bombPressure / 280) * 100))
  const litSegments = Math.round((visualPct / 100) * 20)

  const heatLevel = state.triggeredBoom
    ? {
        label: '💥 BOOM!! 炸彈引爆！',
        color: 'text-rose-200',
        segFill: '#ef4444',
        ring: 'border-rose-400 bg-rose-600/35 shadow-rose-500/50 animate-board-shake',
      }
    : state.bombPressure >= 200
      ? {
          label: '🔥 CRITICAL!! 隨時會爆！！',
          color: 'text-rose-300',
          segFill: '#f43f5e',
          ring: 'border-rose-400 bg-rose-950/65 shadow-rose-500/40 animate-pulse',
        }
      : state.bombPressure >= 120
        ? {
            label: '⚠️ WARNING! 壓力快速升高',
            color: 'text-amber-300',
            segFill: '#f59e0b',
            ring: 'border-amber-400/70 bg-amber-950/45 shadow-amber-500/25',
          }
        : {
            label: '😌 SAFE • 炸彈計時中',
            color: 'text-emerald-300',
            segFill: '#10b981',
            ring: 'border-cyan-400/50 bg-slate-900/80 shadow-cyan-500/20',
          }

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-4 px-4 sm:px-52 md:px-56 text-center">
      {/* Circular 20-Segment Bomb Pressure Dial */}
      <div className="relative w-[min(74vw,46vh,360px)] aspect-square flex items-center justify-center">
        <svg viewBox="0 0 500 500" className="absolute inset-0 w-full h-full">
          {BOARD_NUMBERS_CLOCKWISE.map((num, idx) => {
            const centerAngle = idx * 18
            const lit = idx < litSegments
            return (
              <path
                key={num}
                d={describeSectorPath(
                  CX,
                  CY,
                  184,
                  224,
                  centerAngle - 7.4,
                  centerAngle + 7.4,
                )}
                fill={lit ? heatLevel.segFill : '#1e293b'}
                fillOpacity={lit ? 0.92 : 0.45}
                stroke={lit ? '#ffffff' : '#334155'}
                strokeOpacity={lit ? 0.45 : 0.5}
                strokeWidth="1.2"
              />
            )
          })}
        </svg>

        <div
          className={`relative z-10 h-[58%] w-[58%] rounded-full border-4 flex flex-col items-center justify-center shadow-2xl transition-all ${heatLevel.ring}`}
        >
          {state.triggeredBoom ? (
            <Flame className="h-12 w-12 sm:h-14 sm:w-14 text-amber-300" />
          ) : (
            <Bomb className="h-10 w-10 sm:h-12 sm:w-12 text-white mb-1" />
          )}
          <div className="text-3xl sm:text-5xl font-black font-mono tabular-nums text-white leading-none">
            {state.bombPressure}
          </div>
          <div className="text-[10px] sm:text-xs font-mono font-bold text-slate-300 mt-1">
            {state.triggeredBoom
              ? `LIMIT: ${state.bombLimit}`
              : 'LIMIT: ??? (220~320)'}
          </div>
        </div>
      </div>

      <div className={`mt-2 text-base sm:text-xl font-black tracking-wide ${heatLevel.color}`}>
        {heatLevel.label}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-bold">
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
