import type { CSSProperties } from 'react'
import { Bomb, Flame, Heart, Swords, Zap } from 'lucide-react'
import { BOARD_NUMBERS_CLOCKWISE } from '../board/dartsliveProtocol'
import { PIRATE_MAX_HP, WALL_BRICK_HEIGHT } from '../game/partyEngine'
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
  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-3 px-4 sm:px-52 md:px-56 text-center">
      {/* Ship HP Bars (300 Max HP) */}
      <div className="w-full max-w-xl flex flex-wrap items-center justify-center gap-2 mb-1.5">
        {state.players.map((p, idx) => {
          const pct = Math.max(0, Math.min(100, (p.score / PIRATE_MAX_HP) * 100))
          const isCurrent = idx === state.currentPlayerIndex
          const hpBarCls =
            pct <= 25
              ? 'from-rose-600 to-red-500'
              : pct <= 55
                ? 'from-amber-400 to-orange-500'
                : 'from-emerald-400 to-cyan-400'

          return (
            <div
              key={idx}
              className={`flex-1 min-w-[130px] max-w-[230px] rounded-xl border px-3 py-1.5 text-left transition ${
                isCurrent
                  ? 'border-amber-400/70 bg-amber-500/10 shadow'
                  : 'border-white/10 bg-black/50 opacity-85'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-xs font-black">
                <span className="truncate text-white">{p.name}</span>
                <span className="font-mono text-amber-200">
                  {p.score}/{PIRATE_MAX_HP}
                </span>
              </div>
              <div className="mt-1 h-2 w-full rounded-full bg-slate-900 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${hpBarCls} transition-all duration-300`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* Legend Pills: 3 Attack + 1 Heal */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-1.5 text-[11px] sm:text-xs font-bold">
        <span className="inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-500/20 px-2.5 py-0.5 text-rose-200">
          <Swords className="h-3.5 w-3.5 text-rose-300" />
          扣對手 3 區：{state.pirateAttackNumbers.map((n) => `#${n}`).join(' ')} (-30×)
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-emerald-200">
          <Heart className="h-3.5 w-3.5 text-emerald-300" />
          加分補血 1 區：#{state.pirateHealNumber} (+20×)
        </span>
      </div>

      {/* Circular 20-Wedge Pirate Ship Battle Dartboard */}
      <div
        className={`w-[min(80vw,54vh,450px)] aspect-square shrink-0 ${
          state.triggeredBoom ? 'animate-board-shake' : ''
        }`}
      >
        <svg viewBox="0 0 500 500" className="w-full h-full drop-shadow-2xl">
          {/* Ocean & Wooden Ship Rim */}
          <circle
            cx={CX}
            cy={CY}
            r={244}
            fill="#070d19"
            stroke="#b45309"
            strokeWidth="5"
          />
          <circle
            cx={CX}
            cy={CY}
            r={196}
            fill="#0b1324"
            stroke="#334155"
            strokeWidth="2"
          />

          {/* 20 Physical Dartboard Wedges */}
          {BOARD_NUMBERS_CLOCKWISE.map((num, idx) => {
            const centerAngle = idx * 18
            const startAngle = centerAngle - 8.4
            const endAngle = centerAngle + 8.4
            const isAttack = state.pirateAttackNumbers.includes(num)
            const isHeal = num === state.pirateHealNumber
            const justHit = state.pirateLastHitNumber === num

            const fill = isAttack
              ? '#dc2626'
              : isHeal
                ? '#059669'
                : idx % 2 === 0
                  ? '#0f172a'
                  : '#142038'

            const stroke = justHit
              ? '#ffffff'
              : isAttack
                ? '#fca5a5'
                : isHeal
                  ? '#6ee7b7'
                  : '#1e293b'

            const iconPos = polarToCartesian(CX, CY, 134, centerAngle)
            const numPos = polarToCartesian(CX, CY, 219, centerAngle)

            return (
              <g key={num}>
                <path
                  d={describeSectorPath(CX, CY, 64, 192, startAngle, endAngle)}
                  fill={fill}
                  fillOpacity={isAttack ? 0.85 : isHeal ? 0.85 : 0.9}
                  stroke={stroke}
                  strokeWidth={justHit ? 3.5 : isAttack || isHeal ? 2.2 : 1}
                />

                {(isAttack || isHeal) && (
                  <text
                    x={iconPos.x}
                    y={iconPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="20"
                    fontWeight="900"
                    fill="#ffffff"
                  >
                    {isAttack ? '⚔' : '💚'}
                  </text>
                )}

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
                    justHit
                      ? '#ffffff'
                      : isAttack
                        ? '#fca5a5'
                        : isHeal
                          ? '#6ee7b7'
                          : '#64748b'
                  }
                >
                  {num}
                </text>
              </g>
            )
          })}

          {/* Center BULL Cannon Hub */}
          <circle
            cx={CX}
            cy={CY}
            r={56}
            fill={state.triggeredBoom ? '#991b1b' : '#1e1b4b'}
            stroke={
              state.pirateLastHitNumber === 25
                ? '#ffffff'
                : state.triggeredBoom
                  ? '#f87171'
                  : '#fbbf24'
            }
            strokeWidth="4"
          />
          <text
            x={CX}
            y={CY - 10}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="28"
          >
            {state.triggeredBoom ? '💥' : '🏴‍☠️'}
          </text>
          <text
            x={CX}
            y={CY + 22}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="12"
            fontWeight="900"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fill="#fde68a"
          >
            BULL -40/-70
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

const BRICK_TERRACOTTA_SHADES: Array<{
  fill: string
  top: string
  shadow: string
  stroke: string
}> = [
  { fill: '#c84b26', top: '#ea7c4e', shadow: '#7c2410', stroke: '#4a1509' },
  { fill: '#d85c2a', top: '#f2905c', shadow: '#8c2e12', stroke: '#54190a' },
  { fill: '#b83f1f', top: '#dc6a42', shadow: '#6d1d0d', stroke: '#421107' },
  { fill: '#cf5224', top: '#eb8552', shadow: '#842910', stroke: '#4c1609' },
]

function BrickBreakerStage({ state }: { state: PartyState }) {
  const intactCount = state.bricks.filter((b) => b.status === 'intact').length
  const wallRiseCount = state.wallRiseCount ?? 0
  const lastWallRiseRows = state.lastWallRiseRows ?? 0
  const risePx = lastWallRiseRows * WALL_BRICK_HEIGHT
  const animKey = `${state.round}-${state.currentPlayerIndex}-${state.turnDarts.length}-${state.wallsCleared}-${wallRiseCount}`

  const smashedBricks = state.bricks.filter((b) =>
    state.lastSmashedBrickIds.includes(b.id),
  )
  const collapsedBricks = state.bricks.filter((b) =>
    state.lastCollapsedBrickIds.includes(b.id),
  )
  const maxCollapsedRow = collapsedBricks.reduce(
    (m, b) => Math.max(m, b.row),
    0,
  )
  const bombBonus = state.triggeredWallBomb ? 250 : 0
  const lastDartPoints =
    smashedBricks.length * 100 + collapsedBricks.length * 150 + bombBonus
  const hasHitEffect = smashedBricks.length > 0 || collapsedBricks.length > 0

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center -translate-y-2 sm:-translate-y-3 px-4 sm:px-52 md:px-56 text-center">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-1.5">
        <span className="rounded-xl border border-orange-400/50 bg-orange-500/15 px-3.5 py-1 text-xs sm:text-sm font-black font-mono text-orange-200">
          現存磚塊 <strong className="text-white">{intactCount}</strong> 塊
        </span>
        {wallRiseCount > 0 && (
          <span className="rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-3 py-1 text-xs sm:text-sm font-black font-mono text-cyan-200">
            ⬆️ 已補長 <strong className="text-white">{wallRiseCount}</strong> 層
          </span>
        )}
        <span className="inline-flex items-center gap-1 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-1 text-xs sm:text-sm font-bold text-amber-200">
          <Zap className="h-3.5 w-3.5 text-amber-300" />
          低於 D20 會由底自動補長｜引爆 💀 爆彈享連鎖垮塌 +150/磚！
        </span>
      </div>

      {/* Freestanding Castle Brick Wall + Prominent High-Contrast Circular Dartboard Overlay */}
      <div
        key={hasHitEffect ? `shake-${animKey}` : 'idle'}
        className={`w-[min(88vw,65vh,530px)] aspect-square shrink-0 ${
          hasHitEffect ? 'animate-board-shake' : ''
        }`}
      >
        <svg
          viewBox="0 0 500 500"
          className="w-full h-full drop-shadow-2xl overflow-visible"
        >
          <defs>
            <linearGradient id="wall-sky-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e3a5f" />
              <stop offset="55%" stopColor="#264b6e" />
              <stop offset="100%" stopColor="#1b2a3d" />
            </linearGradient>
            <linearGradient id="steel-girder-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94a3b8" />
              <stop offset="45%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <clipPath id="wall-stage-frame">
              <rect x="10" y="10" width="480" height="480" rx="26" />
            </clipPath>
            <clipPath id="wall-above-floor">
              <rect x="10" y="10" width="480" height="444" rx="22" />
            </clipPath>
          </defs>

          {/* STAGE BACKDROP: Stylized Castle Courtyard Sky + Battlement Towers + Solid Stone Ground */}
          <g clipPath="url(#wall-stage-frame)">
            <rect x="10" y="10" width="480" height="480" fill="url(#wall-sky-bg)" />

            {/* Distant castle keep silhouettes (left, center, right) */}
            <path
              d="M 10 155 L 42 155 L 42 174 L 62 174 L 62 155 L 92 155 L 92 454 L 10 454 Z"
              fill="#334155"
              opacity="0.5"
            />
            <path
              d="M 408 135 L 434 135 L 434 156 L 456 156 L 456 135 L 490 135 L 490 454 L 408 454 Z"
              fill="#334155"
              opacity="0.55"
            />
            <path
              d="M 190 70 L 214 70 L 214 88 L 236 88 L 236 70 L 264 70 L 264 88 L 286 88 L 286 70 L 310 70 L 310 454 L 190 454 Z"
              fill="#1e293b"
              opacity="0.45"
            />

            {/* Subtle ground courtyard floor + dark foundation platform */}
            <rect x="10" y="420" width="480" height="70" fill="#1e293b" />
            <rect
              x="10"
              y="454"
              width="480"
              height="36"
              fill="#0f172a"
              stroke="#475569"
              strokeWidth="2"
            />
            {/* Decorative dark iron wall spikes on platform sides */}
            <polygon points="24,454 33,441 42,454" fill="#334155" />
            <polygon points="458,454 467,441 476,454" fill="#334155" />
          </g>

          {/* Crisp Outer Stage Border */}
          <rect
            x="10"
            y="10"
            width="480"
            height="480"
            rx="26"
            fill="none"
            stroke="#38bdf8"
            strokeOpacity="0.35"
            strokeWidth="2.5"
          />

          {/* LAYER 1: Freestanding Rectangular Castle Brick Wall (clipped cleanly at stone platform y=454 so new rows emerge from below!) */}
          <g clipPath="url(#wall-above-floor)">
            <g
              key={lastWallRiseRows > 0 ? `rise-${animKey}` : 'steady-wall'}
              className={lastWallRiseRows > 0 ? 'animate-brick-rise' : ''}
              style={
                lastWallRiseRows > 0
                  ? ({
                      '--rise-y': `${risePx}px`,
                      '--rise-delay': `${collapsedBricks.length > 0 ? 340 : 200}ms`,
                    } as CSSProperties)
                  : undefined
              }
            >
              {state.bricks.map((b) => {
                if (b.status !== 'intact') return null
                const bx = b.x - b.w / 2
                const by = b.y - b.h / 2

                // Steel Girder Block
                if (b.kind === 'steel') {
                  return (
                    <g key={b.id}>
                      <rect
                        x={bx}
                        y={by}
                        width={b.w}
                        height={b.h}
                        rx={4}
                        fill="url(#steel-girder-grad)"
                        stroke="#0f172a"
                        strokeWidth="2"
                      />
                      <rect
                        x={bx + 4}
                        y={by + 5}
                        width={b.w - 8}
                        height={b.h - 10}
                        rx={2}
                        fill="none"
                        stroke="#cbd5e1"
                        strokeOpacity="0.45"
                        strokeWidth="1.4"
                      />
                      {/* Truss diagonal ribs */}
                      <path
                        d={`M ${bx + 14} ${by + 8} L ${bx + 54} ${by + b.h - 8} M ${bx + 54} ${by + 8} L ${bx + 94} ${by + b.h - 8} M ${bx + 94} ${by + 8} L ${bx + 134} ${by + b.h - 8} M ${bx + 134} ${by + 8} L ${bx + b.w - 14} ${by + b.h - 8}`}
                        stroke="#1e293b"
                        strokeOpacity="0.55"
                        strokeWidth="3"
                      />
                      {/* Metallic rivets */}
                      {[0.08, 0.29, 0.5, 0.71, 0.92].map((t) => (
                        <circle
                          key={t}
                          cx={bx + b.w * t}
                          cy={b.y}
                          r={3}
                          fill="#e2e8f0"
                          stroke="#1e293b"
                          strokeWidth="1"
                        />
                      ))}
                    </g>
                  )
                }

                // Explosive Skull Bomb Brick
                if (b.kind === 'bomb') {
                  return (
                    <g key={b.id}>
                      <rect
                        x={bx}
                        y={by}
                        width={b.w}
                        height={b.h}
                        rx={4}
                        fill="#1e293b"
                        stroke="#fbbf24"
                        strokeWidth="2.4"
                      />
                      <rect
                        x={bx + 3}
                        y={by + 3}
                        width={b.w - 6}
                        height={b.h - 6}
                        rx={2}
                        fill="#0f172a"
                      />
                      {/* Glowing spark at top of bomb brick */}
                      <circle
                        cx={b.x}
                        cy={by + 2}
                        r={6}
                        fill="#fde047"
                        opacity="0.9"
                      />
                      <circle cx={b.x} cy={by + 2} r={3} fill="#ffffff" />
                      <text
                        x={b.x}
                        y={b.y + 1}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="24"
                      >
                        💀
                      </text>
                    </g>
                  )
                }

                // Standard Terracotta Masonry Brick with 3D Bevel + Bottom Shadow
                const shade =
                  BRICK_TERRACOTTA_SHADES[
                    b.tier % BRICK_TERRACOTTA_SHADES.length
                  ] ?? BRICK_TERRACOTTA_SHADES[0]
                return (
                  <g key={b.id}>
                    <rect
                      x={bx}
                      y={by}
                      width={b.w}
                      height={b.h}
                      rx={3.5}
                      fill={shade.fill}
                      stroke={shade.stroke}
                      strokeWidth="1.8"
                    />
                    {/* Top sunlit highlight bevel */}
                    <rect
                      x={bx + 2.5}
                      y={by + 2.5}
                      width={Math.max(4, b.w - 5)}
                      height={4.5}
                      rx={1.5}
                      fill={shade.top}
                      opacity="0.7"
                    />
                    {/* Bottom 3D shadow ledge */}
                    <rect
                      x={bx + 2}
                      y={by + b.h - 6.5}
                      width={Math.max(4, b.w - 4)}
                      height={4.5}
                      rx={1.5}
                      fill={shade.shadow}
                      opacity="0.75"
                    />
                  </g>
                )
              })}
            </g>
          </g>

          {/* LAYER 2: High-Contrast Prominent Circular Dartboard Wireframe Overlay for Crystal-Clear Aiming */}
          <g className="pointer-events-none">
            {/* Subtle translucent ring bands so Double / Triple / Bull zones pop immediately */}
            <circle
              cx={CX}
              cy={CY}
              r={185}
              fill="none"
              stroke="#38bdf8"
              strokeOpacity="0.18"
              strokeWidth="18"
            />
            <circle
              cx={CX}
              cy={CY}
              r={113}
              fill="none"
              stroke="#facc15"
              strokeOpacity="0.18"
              strokeWidth="18"
            />

            {/* PASS A: Dark contrast halo underneath all spider wires & concentric rings */}
            <g stroke="#020617" strokeOpacity="0.68" fill="none">
              <circle cx={CX} cy={CY} r={194} strokeWidth="5.4" />
              <circle cx={CX} cy={CY} r={176} strokeWidth="4.2" />
              <circle cx={CX} cy={CY} r={122} strokeWidth="4.4" />
              <circle cx={CX} cy={CY} r={104} strokeWidth="4.0" />
              <circle cx={CX} cy={CY} r={30} strokeWidth="4.4" />
              <circle cx={CX} cy={CY} r={13} strokeWidth="3.8" />
              {BOARD_NUMBERS_CLOCKWISE.map((num, idx) => {
                const wireAngle = idx * 18 - 9
                const pIn = polarToCartesian(CX, CY, 30, wireAngle)
                const pOut = polarToCartesian(CX, CY, 194, wireAngle)
                return (
                  <line
                    key={`halo-${num}`}
                    x1={pIn.x}
                    y1={pIn.y}
                    x2={pOut.x}
                    y2={pOut.y}
                    strokeWidth="3.4"
                  />
                )
              })}
            </g>

            {/* PASS B: Crisp luminous foreground wires & highlighted Double / Triple / Bull rings */}
            <circle
              cx={CX}
              cy={CY}
              r={194}
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.96"
              strokeWidth="2.8"
            />
            <circle
              cx={CX}
              cy={CY}
              r={176}
              fill="none"
              stroke="#bae6fd"
              strokeOpacity="0.9"
              strokeWidth="1.9"
            />
            <circle
              cx={CX}
              cy={CY}
              r={122}
              fill="none"
              stroke="#fef08a"
              strokeOpacity="0.95"
              strokeWidth="2.2"
            />
            <circle
              cx={CX}
              cy={CY}
              r={104}
              fill="none"
              stroke="#fef08a"
              strokeOpacity="0.88"
              strokeWidth="1.8"
            />
            <circle
              cx={CX}
              cy={CY}
              r={30}
              fill="rgba(239, 68, 68, 0.24)"
              stroke="#ffffff"
              strokeOpacity="0.96"
              strokeWidth="2.4"
            />
            <circle
              cx={CX}
              cy={CY}
              r={13}
              fill="rgba(15, 23, 42, 0.55)"
              stroke="#fde047"
              strokeWidth="2.2"
            />

            {BOARD_NUMBERS_CLOCKWISE.map((num, idx) => {
              const wireAngle = idx * 18 - 9
              const pIn = polarToCartesian(CX, CY, 30, wireAngle)
              const pOut = polarToCartesian(CX, CY, 194, wireAngle)
              const numPos = polarToCartesian(CX, CY, 214, idx * 18)
              return (
                <g key={num}>
                  <line
                    x1={pIn.x}
                    y1={pIn.y}
                    x2={pOut.x}
                    y2={pOut.y}
                    stroke="#ffffff"
                    strokeOpacity="0.88"
                    strokeWidth="1.7"
                  />
                  {/* High-contrast outlined dartboard numbers */}
                  <text
                    x={numPos.x}
                    y={numPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="21"
                    fontWeight="900"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fill="#ffffff"
                    stroke="#020617"
                    strokeWidth="6"
                    paintOrder="stroke"
                  >
                    {num}
                  </text>
                </g>
              )
            })}
          </g>

          {/* LAYER 3 (UNCLIPPED): Flying Shattered Brick Shards + Gravity-Tumbling Collapsed Bricks! */}
          <g className="pointer-events-none">
            {/* Directly smashed bricks explode into 4 spinning shards each! */}
            {smashedBricks.map((b) => {
              const fillColor =
                b.kind === 'steel'
                  ? '#64748b'
                  : b.kind === 'bomb'
                    ? '#f59e0b'
                    : (BRICK_TERRACOTTA_SHADES[
                        b.tier % BRICK_TERRACOTTA_SHADES.length
                      ]?.fill ?? '#c84b26')
              const sw = Math.min(34, b.w * 0.44)
              const sh = b.h * 0.44
              const shards = [
                { ox: -sw * 0.55, oy: -sh * 0.55, dx: -36, dy: -38, rot: -145 },
                { ox: sw * 0.55, oy: -sh * 0.55, dx: 38, dy: -34, rot: 155 },
                { ox: -sw * 0.55, oy: sh * 0.55, dx: -28, dy: -8, rot: -110 },
                { ox: sw * 0.55, oy: sh * 0.55, dx: 30, dy: -6, rot: 120 },
              ]
              return (
                <g key={`shards-${b.id}-${animKey}`}>
                  {shards.map((s, si) => (
                    <rect
                      key={si}
                      x={b.x + s.ox - sw / 2}
                      y={b.y + s.oy - sh / 2}
                      width={sw}
                      height={sh}
                      rx={3}
                      fill={fillColor}
                      stroke="#fef08a"
                      strokeWidth="1.5"
                      className="animate-brick-shard"
                      style={
                        {
                          '--shard-dx': `${s.dx}px`,
                          '--shard-dy': `${s.dy}px`,
                          '--shard-rot': `${s.rot}deg`,
                        } as CSSProperties
                      }
                    />
                  ))}
                </g>
              )
            })}

            {/* Structurally collapsed bricks wobble & tumble down row-by-row with gravity! */}
            {collapsedBricks.map((b) => {
              const fillColor =
                b.kind === 'steel'
                  ? '#64748b'
                  : b.kind === 'bomb'
                    ? '#1e293b'
                    : (BRICK_TERRACOTTA_SHADES[
                        b.tier % BRICK_TERRACOTTA_SHADES.length
                      ]?.fill ?? '#c84b26')
              const dir = (b.row + b.col) % 2 === 0 ? 1 : -1
              const dx = dir * (16 + ((b.col * 9) % 24))
              const rot = dir * (28 + ((b.row * 13 + b.col * 7) % 36))
              const delayMs = Math.max(0, maxCollapsedRow - b.row) * 75
              return (
                <g
                  key={`fall-${b.id}-${animKey}`}
                  className="animate-brick-fall"
                  style={
                    {
                      '--fall-dx': `${dx}px`,
                      '--fall-rot': `${rot}deg`,
                      '--fall-delay': `${delayMs}ms`,
                    } as CSSProperties
                  }
                >
                  <rect
                    x={b.x - b.w / 2}
                    y={b.y - b.h / 2}
                    width={b.w}
                    height={b.h}
                    rx={4}
                    fill={fillColor}
                    stroke="#fef08a"
                    strokeWidth="2.2"
                  />
                  {/* Crack lines on collapsing brick */}
                  <path
                    d={`M ${b.x - 8} ${b.y - b.h / 2 + 4} L ${b.x + 2} ${b.y} L ${b.x - 4} ${b.y + b.h / 2 - 4}`}
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity="0.75"
                    strokeWidth="1.8"
                  />
                </g>
              )
            })}

            {/* Impact Shockwave + Floating Score Pop */}
            {state.lastImpactPoint && (
              <g key={`impact-${animKey}`}>
                <circle
                  cx={state.lastImpactPoint.x}
                  cy={state.lastImpactPoint.y}
                  r={
                    state.triggeredWallBomb
                      ? 95
                      : state.lastImpactPoint.radius
                  }
                  fill={
                    state.triggeredWallBomb
                      ? 'rgba(249, 115, 22, 0.32)'
                      : 'rgba(251, 191, 36, 0.22)'
                  }
                  stroke={state.triggeredWallBomb ? '#fb923c' : '#fde047'}
                  strokeWidth={state.triggeredWallBomb ? '5' : '3.5'}
                  className="animate-shockwave"
                />
                <circle
                  cx={state.lastImpactPoint.x}
                  cy={state.lastImpactPoint.y}
                  r={6.5}
                  fill="#ffffff"
                  stroke="#ef4444"
                  strokeWidth="3"
                />
                {lastDartPoints > 0 && (
                  <g className="animate-score-float">
                    <text
                      x={state.lastImpactPoint.x}
                      y={Math.max(48, state.lastImpactPoint.y - 24)}
                      textAnchor="middle"
                      fontSize={
                        state.triggeredWallBomb || collapsedBricks.length > 0
                          ? '32'
                          : '24'
                      }
                      fontWeight="900"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      fill={
                        state.triggeredWallBomb
                          ? '#fb923c'
                          : collapsedBricks.length > 0
                            ? '#fde047'
                            : '#ffffff'
                      }
                      stroke="#0f172a"
                      strokeWidth="5.5"
                      paintOrder="stroke"
                    >
                      +{lastDartPoints}
                    </text>
                  </g>
                )}
              </g>
            )}
          </g>
        </svg>
      </div>

      <ActionBanner
        text={state.lastActionBanner}
        boom={Boolean(state.triggeredBoom || state.triggeredWallBomb)}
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
