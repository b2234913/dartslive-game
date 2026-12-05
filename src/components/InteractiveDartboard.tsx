import { useId, useState, type CSSProperties } from 'react'
import {
  BOARD_NUMBERS_CLOCKWISE,
  createDartHit,
  encodeSegmentCode,
} from '../board/dartsliveProtocol'
import {
  getHitScore,
  getSegmentKey,
  type DartHit,
  type SegmentRing,
} from '../board/types'

interface InteractiveDartboardProps {
  activeHit: DartHit | null
  roundDarts: DartHit[]
  hitPulseKey: number
  fatBull: boolean
  testedSegmentKeys: Set<string>
  onSimulateHit: (hit: DartHit) => void
  onSimulateChange: () => void
  interactive?: boolean
  hideControls?: boolean
  /** When set, zooms the SVG camera closely into the hit segment area */
  focusHit?: DartHit | null
  /** Compact glowing checkout-target preview mode (amber highlight + crosshair reticle) */
  compactTarget?: boolean
  /** Highlight border emphasis for the primary/next dart in a checkout sequence */
  primaryTarget?: boolean
}

const CX = 250
const CY = 250

// Soft-tip DARTSLIVE-style radii (in SVG units out of 500x500)
const R_INNER_BULL = 13
const R_OUTER_BULL = 30
const R_TRIPLE_INNER = 104
const R_TRIPLE_OUTER = 122
const R_DOUBLE_INNER = 176
const R_DOUBLE_OUTER = 194
const R_NUMBER_RING = 219
const R_BOARD_OUTER = 242

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeAnnularSector(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const outerStart = polarToCartesian(cx, cy, rOuter, startDeg)
  const outerEnd = polarToCartesian(cx, cy, rOuter, endDeg)
  const innerEnd = polarToCartesian(cx, cy, rInner, endDeg)
  const innerStart = polarToCartesian(cx, cy, rInner, startDeg)

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ')
}

/**
 * Computes the SVG (x, y) impact point for any dart hit.
 * When multiple darts hit the same segment in one round, applies a tiny
 * realistic cluster offset so all 3 darts remain clearly visible.
 */
function getHitPoint(
  hit: DartHit,
  sameSegmentIndex = 0,
): { x: number; y: number } | null {
  if (hit.ring === 'MISS') return null

  const offsets = [
    { dx: 0, dy: 0 },
    { dx: -6, dy: 5 },
    { dx: 6, dy: 4 },
  ]
  const off = offsets[sameSegmentIndex % offsets.length]

  if (hit.ring === 'INNER_BULL') {
    return { x: CX + off.dx * 0.7, y: CY + off.dy * 0.7 }
  }
  if (hit.ring === 'OUTER_BULL') {
    const bullAngles = [35, 155, 275]
    const pos = polarToCartesian(
      CX,
      CY,
      (R_INNER_BULL + R_OUTER_BULL) / 2,
      bullAngles[sameSegmentIndex % bullAngles.length],
    )
    return pos
  }

  const wedgeIndex = BOARD_NUMBERS_CLOCKWISE.indexOf(
    hit.number as (typeof BOARD_NUMBERS_CLOCKWISE)[number],
  )
  if (wedgeIndex < 0) return null

  const angleSpread = [0, -4.2, 4.2]
  const angle = wedgeIndex * 18 + angleSpread[sameSegmentIndex % angleSpread.length]

  let radius = 148
  switch (hit.ring) {
    case 'INNER_SINGLE':
      radius = (R_OUTER_BULL + R_TRIPLE_INNER) / 2
      break
    case 'TRIPLE':
      radius = (R_TRIPLE_INNER + R_TRIPLE_OUTER) / 2
      break
    case 'OUTER_SINGLE':
      radius = (R_TRIPLE_OUTER + R_DOUBLE_INNER) / 2
      break
    case 'DOUBLE':
      radius = (R_DOUBLE_INNER + R_DOUBLE_OUTER) / 2
      break
  }

  return polarToCartesian(CX, CY, radius, angle)
}

interface ImpactStyle {
  primary: string
  secondary: string
  ringCount: number
  sparkCount: number
  sparkDist: number
  shake: boolean
}

function getImpactStyle(hit: DartHit): ImpactStyle {
  switch (hit.ring) {
    case 'INNER_BULL':
      return {
        primary: '#fb7185',
        secondary: '#fbbf24',
        ringCount: 3,
        sparkCount: 12,
        sparkDist: 56,
        shake: true,
      }
    case 'OUTER_BULL':
      return {
        primary: '#fbbf24',
        secondary: '#38bdf8',
        ringCount: 2,
        sparkCount: 10,
        sparkDist: 46,
        shake: true,
      }
    case 'TRIPLE':
      return {
        primary: '#22d3ee',
        secondary: '#facc15',
        ringCount: 3,
        sparkCount: 10,
        sparkDist: 44,
        shake: true,
      }
    case 'DOUBLE':
      return {
        primary: '#34d399',
        secondary: '#22d3ee',
        ringCount: 2,
        sparkCount: 6,
        sparkDist: 34,
        shake: false,
      }
    default:
      return {
        primary: '#38bdf8',
        secondary: '#e0f2fe',
        ringCount: 1,
        sparkCount: 0,
        sparkDist: 0,
        shake: false,
      }
  }
}

export function InteractiveDartboard({
  activeHit,
  roundDarts,
  hitPulseKey,
  fatBull,
  testedSegmentKeys,
  onSimulateHit,
  onSimulateChange,
  interactive = true,
  hideControls = false,
  focusHit = null,
  compactTarget = false,
  primaryTarget = false,
}: InteractiveDartboardProps) {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null)
  const rawFilterId = useId().replace(/:/g, '')
  const glowFilterId = `hit-glow-${rawFilterId}`
  const pinShadowId = `pin-shadow-${rawFilterId}`

  const handleSegmentClick = (number: number, ring: SegmentRing) => {
    if (!interactive) return
    const code = encodeSegmentCode(number, ring)
    onSimulateHit(createDartHit(number, ring, code))
  }

  const isHighlighted = (number: number, ring: SegmentRing) => {
    if (!activeHit) return false
    if (activeHit.number === number && activeHit.ring === ring) return true
    if (compactTarget) {
      // In Fat Bull checkout ("BULL"), both Outer & Inner Bull score 50
      if (
        fatBull &&
        activeHit.number === 25 &&
        activeHit.ring === 'OUTER_BULL' &&
        number === 25 &&
        ring === 'INNER_BULL'
      ) {
        return true
      }
      // For Single checkout targets (e.g. "10"), highlight both inner & outer single areas
      if (
        activeHit.number === number &&
        activeHit.ring === 'OUTER_SINGLE' &&
        ring === 'INNER_SINGLE'
      ) {
        return true
      }
    }
    return false
  }

  // Compute pinned dart positions for all darts in the current round
  const pinnedDarts: Array<{
    hit: DartHit
    x: number
    y: number
    slotIndex: number
    isLatest: boolean
  }> = []
  const segCounts = new Map<string, number>()

  roundDarts.forEach((dart, idx) => {
    const key = getSegmentKey(dart.number, dart.ring)
    const count = segCounts.get(key) ?? 0
    segCounts.set(key, count + 1)
    const pt = getHitPoint(dart, count)
    if (pt) {
      pinnedDarts.push({
        hit: dart,
        x: pt.x,
        y: pt.y,
        slotIndex: idx,
        isLatest: idx === roundDarts.length - 1,
      })
    }
  })

  const latestPin = pinnedDarts.find((d) => d.isLatest) ?? null
  const impactPoint =
    latestPin ??
    (activeHit && activeHit.ring !== 'MISS'
      ? (() => {
          const p = getHitPoint(activeHit, 0)
          return p
            ? { hit: activeHit, x: p.x, y: p.y, slotIndex: 0, isLatest: true }
            : null
        })()
      : null)

  const impactStyle = impactPoint ? getImpactStyle(impactPoint.hit) : null
  const shouldShake = Boolean(impactStyle?.shake && hitPulseKey > 0)

  // Compute zoomed SVG viewBox centered tightly on the hit segment when focusHit is provided
  const computedViewBox = (() => {
    if (!focusHit || focusHit.ring === 'MISS') return '0 0 500 500'
    const pt =
      latestPin &&
      latestPin.hit.number === focusHit.number &&
      latestPin.hit.ring === focusHit.ring
        ? { x: latestPin.x, y: latestPin.y }
        : getHitPoint(focusHit, 0)
    if (!pt) return '0 0 500 500'

    // Tighter zoom for Bulls (~170x170), wedge zoom (~205x205) so number + rings are huge and crystal clear
    const zoomSize =
      focusHit.ring === 'INNER_BULL' || focusHit.ring === 'OUTER_BULL'
        ? 168
        : 204
    const half = zoomSize / 2
    const minX = Math.max(-18, Math.min(500 - zoomSize + 18, pt.x - half))
    const minY = Math.max(-18, Math.min(500 - zoomSize + 18, pt.y - half))
    return `${minX.toFixed(1)} ${minY.toFixed(1)} ${zoomSize} ${zoomSize}`
  })()

  const highlightColor = compactTarget ? '#fbbf24' : '#22d3ee'
  const glowUrl = `url(#${glowFilterId})`
  const pinShadowUrl = `url(#${pinShadowId})`

  return (
    <div
      className={
        compactTarget ? 'w-full' : 'flex flex-col items-center gap-3'
      }
    >
      <div
        key={shouldShake ? `shake-${hitPulseKey}` : 'steady'}
        className={`relative w-full ${
          compactTarget
            ? ''
            : focusHit
              ? 'max-w-[380px]'
              : 'max-w-[440px]'
        } aspect-square select-none ${shouldShake ? 'animate-board-shake' : ''}`}
      >
        <svg
          viewBox={computedViewBox}
          className={`w-full h-full ${
            compactTarget
              ? primaryTarget
                ? 'rounded-2xl border-2 border-amber-300 bg-slate-950 overflow-hidden shadow-[0_0_24px_rgba(251,191,36,0.45)]'
                : 'rounded-2xl border border-amber-400/50 bg-slate-950 overflow-hidden shadow-lg'
              : focusHit
                ? 'drop-shadow-[0_18px_38px_rgba(0,0,0,0.65)] rounded-3xl border-2 border-cyan-400/60 bg-slate-950 overflow-hidden shadow-[0_0_50px_rgba(34,211,238,0.3)]'
                : 'drop-shadow-[0_18px_38px_rgba(0,0,0,0.65)] overflow-visible'
          }`}
          role="img"
          aria-label="DARTSLIVE Home 互動式飛鏢靶盤"
        >
          <defs>
            <filter id={glowFilterId} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id={pinShadowId} x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="2" dy="4" stdDeviation="2.5" floodColor="#000" floodOpacity="0.65" />
            </filter>
          </defs>

          {/* Outer cabinet ring */}
          <circle
            cx={CX}
            cy={CY}
            r={R_BOARD_OUTER}
            fill="#0b1120"
            stroke="#1e293b"
            strokeWidth="4"
          />
          <circle
            cx={CX}
            cy={CY}
            r={R_DOUBLE_OUTER + 3}
            fill="#020617"
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* 20 numbered wedges */}
          {BOARD_NUMBERS_CLOCKWISE.map((num, idx) => {
            const centerAngle = idx * 18
            const startAngle = centerAngle - 9
            const endAngle = centerAngle + 9
            const isEven = idx % 2 === 0

            const singleFill = isEven ? '#111827' : '#e2e8f0'
            const accentFill = isEven ? '#dc2626' : '#2563eb'

            const rings: Array<{
              ring: SegmentRing
              rInner: number
              rOuter: number
              baseFill: string
              label: string
            }> = [
              {
                ring: 'INNER_SINGLE',
                rInner: R_OUTER_BULL,
                rOuter: R_TRIPLE_INNER,
                baseFill: singleFill,
                label: `S${num} (In)`,
              },
              {
                ring: 'TRIPLE',
                rInner: R_TRIPLE_INNER,
                rOuter: R_TRIPLE_OUTER,
                baseFill: accentFill,
                label: `T${num}`,
              },
              {
                ring: 'OUTER_SINGLE',
                rInner: R_TRIPLE_OUTER,
                rOuter: R_DOUBLE_INNER,
                baseFill: singleFill,
                label: `S${num} (Out)`,
              },
              {
                ring: 'DOUBLE',
                rInner: R_DOUBLE_INNER,
                rOuter: R_DOUBLE_OUTER,
                baseFill: accentFill,
                label: `D${num}`,
              },
            ]

            const numPos = polarToCartesian(CX, CY, R_NUMBER_RING, centerAngle)

            return (
              <g key={num}>
                {rings.map(({ ring, rInner, rOuter, baseFill, label }) => {
                  const active = isHighlighted(num, ring)
                  const tested = testedSegmentKeys.has(getSegmentKey(num, ring))
                  const fill = active ? highlightColor : baseFill

                  return (
                    <path
                      key={ring}
                      d={describeAnnularSector(
                        CX,
                        CY,
                        rInner,
                        rOuter,
                        startAngle,
                        endAngle,
                      )}
                      fill={fill}
                      stroke={active ? '#ffffff' : tested ? '#10b981' : '#334155'}
                      strokeWidth={active ? 2.6 : tested ? 1.4 : 0.9}
                      filter={active ? glowUrl : undefined}
                      className={
                        interactive
                          ? 'cursor-pointer transition-opacity hover:opacity-80'
                          : ''
                      }
                      onClick={() => handleSegmentClick(num, ring)}
                      onMouseEnter={() => setHoveredLabel(label)}
                      onMouseLeave={() => setHoveredLabel(null)}
                    />
                  )
                })}

                <text
                  x={numPos.x}
                  y={numPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={activeHit?.number === num ? highlightColor : '#cbd5e1'}
                  fontSize={compactTarget ? '20' : '16'}
                  fontWeight="900"
                  className="pointer-events-none select-none"
                >
                  {num}
                </text>
              </g>
            )
          })}

          {/* Outer Bull (S-BULL) */}
          <circle
            cx={CX}
            cy={CY}
            r={R_OUTER_BULL}
            fill={isHighlighted(25, 'OUTER_BULL') ? highlightColor : '#dc2626'}
            stroke={
              isHighlighted(25, 'OUTER_BULL')
                ? '#ffffff'
                : testedSegmentKeys.has(getSegmentKey(25, 'OUTER_BULL'))
                  ? '#10b981'
                  : '#475569'
            }
            strokeWidth={isHighlighted(25, 'OUTER_BULL') ? 2.6 : 1.5}
            filter={isHighlighted(25, 'OUTER_BULL') ? glowUrl : undefined}
            className={interactive ? 'cursor-pointer hover:opacity-85' : ''}
            onClick={() => handleSegmentClick(25, 'OUTER_BULL')}
            onMouseEnter={() => setHoveredLabel('S-BULL (外紅心)')}
            onMouseLeave={() => setHoveredLabel(null)}
          />

          {/* Inner Bull (D-BULL) */}
          <circle
            cx={CX}
            cy={CY}
            r={R_INNER_BULL}
            fill={isHighlighted(25, 'INNER_BULL') ? highlightColor : '#090d16'}
            stroke={
              isHighlighted(25, 'INNER_BULL')
                ? '#ffffff'
                : testedSegmentKeys.has(getSegmentKey(25, 'INNER_BULL'))
                  ? '#10b981'
                  : '#94a3b8'
            }
            strokeWidth={isHighlighted(25, 'INNER_BULL') ? 2.6 : 1.4}
            filter={isHighlighted(25, 'INNER_BULL') ? glowUrl : undefined}
            className={interactive ? 'cursor-pointer hover:opacity-85' : ''}
            onClick={() => handleSegmentClick(25, 'INNER_BULL')}
            onMouseEnter={() => setHoveredLabel('D-BULL (內紅心)')}
            onMouseLeave={() => setHoveredLabel(null)}
          />

          {/* === CHECKOUT AIMING TARGET RETICLE (compactTarget mode) === */}
          {compactTarget && impactPoint && (
            <g className="pointer-events-none">
              <circle
                cx={impactPoint.x}
                cy={impactPoint.y}
                r={15}
                fill="none"
                stroke="#020617"
                strokeWidth="5"
                strokeOpacity="0.7"
              />
              <circle
                cx={impactPoint.x}
                cy={impactPoint.y}
                r={15}
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.5"
                filter={glowUrl}
              />
              <line
                x1={impactPoint.x - 22}
                y1={impactPoint.y}
                x2={impactPoint.x - 9}
                y2={impactPoint.y}
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <line
                x1={impactPoint.x + 9}
                y1={impactPoint.y}
                x2={impactPoint.x + 22}
                y2={impactPoint.y}
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <line
                x1={impactPoint.x}
                y1={impactPoint.y - 22}
                x2={impactPoint.x}
                y2={impactPoint.y - 9}
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <line
                x1={impactPoint.x}
                y1={impactPoint.y + 9}
                x2={impactPoint.x}
                y2={impactPoint.y + 22}
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <circle
                cx={impactPoint.x}
                cy={impactPoint.y}
                r={4.2}
                fill="#ef4444"
                stroke="#ffffff"
                strokeWidth="2"
              />
            </g>
          )}

          {/* === IMPACT VFX LAYER (shockwaves + sparks + floating score) === */}
          {impactPoint && impactStyle && hitPulseKey > 0 && (
            <g
              key={`vfx-${hitPulseKey}`}
              className="pointer-events-none"
            >
              {/* Expanding concentric shockwave rings */}
              {Array.from({ length: impactStyle.ringCount }).map((_, idx) => (
                <circle
                  key={`ring-${idx}`}
                  cx={impactPoint.x}
                  cy={impactPoint.y}
                  r={18 + idx * 6}
                  fill="none"
                  stroke={idx % 2 === 0 ? impactStyle.primary : impactStyle.secondary}
                  strokeWidth={idx === 0 ? 4 : 2.5}
                  filter={glowUrl}
                  className="animate-shockwave"
                  style={{ animationDelay: `${idx * 75}ms` }}
                />
              ))}

              {/* Radial impact sparks */}
              {Array.from({ length: impactStyle.sparkCount }).map((_, idx) => {
                const angleRad =
                  ((idx * 360) / impactStyle.sparkCount) * (Math.PI / 180)
                const dist = impactStyle.sparkDist * (idx % 2 === 0 ? 1 : 0.72)
                const sx = Math.cos(angleRad) * dist
                const sy = Math.sin(angleRad) * dist
                const sparkStyle = {
                  '--spark-x': `${sx.toFixed(1)}px`,
                  '--spark-y': `${sy.toFixed(1)}px`,
                } as CSSProperties

                return (
                  <circle
                    key={`spark-${idx}`}
                    cx={impactPoint.x}
                    cy={impactPoint.y}
                    r={idx % 2 === 0 ? 3.5 : 2.4}
                    fill={idx % 2 === 0 ? impactStyle.secondary : impactStyle.primary}
                    filter={glowUrl}
                    className="animate-spark"
                    style={sparkStyle}
                  />
                )
              })}

              {/* Floating score callout at hit coordinates */}
              <g
                transform={`translate(${impactPoint.x.toFixed(1)}, ${(
                  impactPoint.y - 16
                ).toFixed(1)})`}
              >
                <g className="animate-score-float">
                  <text
                    x="0"
                    y="0"
                    textAnchor="middle"
                    fill="#020617"
                    stroke="#020617"
                    strokeWidth="5"
                    strokeLinejoin="round"
                    fontSize="20"
                    fontWeight="900"
                  >
                    +{getHitScore(impactPoint.hit, fatBull)}
                  </text>
                  <text
                    x="0"
                    y="0"
                    textAnchor="middle"
                    fill={impactStyle.secondary}
                    fontSize="20"
                    fontWeight="900"
                  >
                    +{getHitScore(impactPoint.hit, fatBull)}
                  </text>
                </g>
              </g>
            </g>
          )}

          {/* === STUCK DART PINS FOR CURRENT ROUND === */}
          <g className="pointer-events-none">
            {pinnedDarts.map((pin) => {
              const pinColor =
                pin.slotIndex === 0
                  ? '#38bdf8'
                  : pin.slotIndex === 1
                    ? '#34d399'
                    : '#f472b6'

              return (
                <g
                  key={`pin-${pin.slotIndex}-${pin.isLatest ? hitPulseKey : 'held'}`}
                  transform={`translate(${pin.x.toFixed(1)}, ${pin.y.toFixed(1)})`}
                >
                  <g
                    className={pin.isLatest ? 'animate-dart-fly' : ''}
                    filter={pinShadowUrl}
                  >
                    {/* Glowing tip impact point */}
                    <circle
                      cx="0"
                      cy="0"
                      r="4.2"
                      fill="#ffffff"
                      stroke={pinColor}
                      strokeWidth="2.2"
                    />
                    {/* Angled dart barrel */}
                    <line
                      x1="0"
                      y1="0"
                      x2="13"
                      y2="-19"
                      stroke="#e2e8f0"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    {/* Colored flight fins */}
                    <polygon
                      points="10,-15 22,-24 19,-32 12,-22"
                      fill={pinColor}
                      stroke="#0f172a"
                      strokeWidth="1"
                    />
                    <polygon
                      points="13,-19 26,-19 23,-28 15,-23"
                      fill={pinColor}
                      fillOpacity="0.85"
                      stroke="#0f172a"
                      strokeWidth="1"
                    />
                    {/* Small dart number badge (1 / 2 / 3) */}
                    <circle cx="19" cy="-25" r="6" fill="#090d16" stroke={pinColor} strokeWidth="1.4" />
                    <text
                      x="19"
                      y="-24.5"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#ffffff"
                      fontSize="8.5"
                      fontWeight="800"
                    >
                      {pin.slotIndex + 1}
                    </text>
                  </g>
                </g>
              )
            })}
          </g>
        </svg>

        {hoveredLabel && interactive && (
          <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-slate-900/90 border border-slate-700 px-2.5 py-1 text-xs font-mono text-cyan-300 shadow">
            點選模擬：{hoveredLabel}
          </div>
        )}
      </div>

      {/* Quick physical/mock controls below dartboard */}
      {!hideControls && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onSimulateHit(createDartHit(0, 'MISS'))}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white active:scale-95 transition"
          >
            模擬 MISS (0分)
          </button>
          <button
            type="button"
            onClick={onSimulateChange}
            className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 active:scale-95 transition"
          >
            模擬實體 CHANGE 換人鍵 (0x54)
          </button>
        </div>
      )}
    </div>
  )
}
