import { Sparkles, Trophy } from 'lucide-react'
import type { DartAward } from '../game/awards'

interface AwardOverlayProps {
  award: DartAward | null
  score?: number
  pulseKey: number
}

const TUNNEL_AWARD_IDS = new Set([
  'LOW_TON',
  'HIGH_TON',
  'TON_80',
  'HAT_TRICK',
  'THREE_IN_THE_BLACK',
])

const CORE_CUBES = [
  { x: -58, y: -52, s: 24, red: true },
  { x: -24, y: -56, s: 26, red: false },
  { x: 10, y: -54, s: 22, red: true },
  { x: 44, y: -48, s: 26, red: true },
  { x: -64, y: -16, s: 26, red: false },
  { x: -28, y: -18, s: 28, red: true },
  { x: 12, y: -20, s: 28, red: true },
  { x: 50, y: -14, s: 24, red: false },
  { x: -56, y: 20, s: 26, red: true },
  { x: -18, y: 18, s: 28, red: false },
  { x: 20, y: 20, s: 26, red: true },
  { x: 52, y: 22, s: 24, red: true },
  { x: -46, y: 54, s: 22, red: false },
  { x: -10, y: 54, s: 24, red: true },
  { x: 28, y: 52, s: 24, red: false },
]

/**
 * DARTSLIVE3 / DARTSLIVE Home-style 3D perspective red & white cube corridor
 * (matches the iconic geometric tunnel award movie).
 */
function GeometricCubeTunnel({ isGold }: { isGold: boolean }) {
  const wallCls = isGold ? 'dl-tunnel-wall-gold' : 'dl-tunnel-wall-red'
  const cubePrimary = isGold ? '#eab308' : '#dc2626'
  const cubeSecondary = isGold ? '#fef08a' : '#f8fafc'

  return (
    <div className="dl-tunnel-stage absolute inset-0 overflow-hidden bg-black/80">
      <div className="dl-tunnel-world relative w-full h-full">
        {/* Top corridor ceiling */}
        <div
          className={`${wallCls} absolute left-[-20%] top-[-25%] w-[140%] h-[55%] opacity-85`}
          style={{
            transform: 'rotateX(-68deg) translateZ(120px)',
            transformOrigin: 'center bottom',
          }}
        />
        {/* Bottom corridor floor */}
        <div
          className={`${wallCls} absolute left-[-20%] bottom-[-25%] w-[140%] h-[55%] opacity-85`}
          style={{
            transform: 'rotateX(68deg) translateZ(120px)',
            transformOrigin: 'center top',
          }}
        />
        {/* Left corridor wall */}
        <div
          className={`${wallCls} absolute left-[-24%] top-[-20%] w-[52%] h-[140%] opacity-85`}
          style={{
            transform: 'rotateY(68deg) translateZ(120px)',
            transformOrigin: 'right center',
          }}
        />
        {/* Right corridor wall */}
        <div
          className={`${wallCls} absolute right-[-24%] top-[-20%] w-[52%] h-[140%] opacity-85`}
          style={{
            transform: 'rotateY(-68deg) translateZ(120px)',
            transformOrigin: 'left center',
          }}
        />
      </div>

      {/* Vanishing-point 3D cube burst core */}
      <div className="dl-tunnel-core absolute left-1/2 top-1/2 w-56 h-56 pointer-events-none">
        {CORE_CUBES.map((cube, idx) => (
          <div
            key={idx}
            className="absolute rounded-[3px] shadow-[0_6px_18px_rgba(0,0,0,0.55)] border border-black/25"
            style={{
              left: `calc(50% + ${cube.x}px)`,
              top: `calc(50% + ${cube.y}px)`,
              width: `${cube.s}px`,
              height: `${cube.s}px`,
              backgroundColor: cube.red ? cubePrimary : cubeSecondary,
              transform: 'translate(-50%, -50%)',
            }}
          />
        ))}
      </div>

      {/* Dark radial vignette to keep award typography razor-sharp */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(5,5,7,0.45)_0%,rgba(5,5,7,0.78)_68%,rgba(5,5,7,0.92)_100%)]" />
    </div>
  )
}

/**
 * DARTSLIVE Home tilted neon yellow & crimson dartboard wedge burst over square tile grid.
 */
function NeonWedgeBurstBackdrop() {
  return (
    <div className="dl-grid-bg absolute inset-0 overflow-hidden bg-black/82">
      {/* Crisp square grid matrix overlay */}
      <div
        className="absolute inset-0 opacity-65"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
          backgroundSize: '68px 68px',
        }}
      />

      {/* Tilted zoomed neon wireframe dartboard slice */}
      <svg
        viewBox="0 0 800 500"
        preserveAspectRatio="xMidYMid slice"
        className="dl-neon-slice-burst absolute inset-0 w-full h-full opacity-90"
      >
        <defs>
          <filter id="dl-award-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g transform="translate(360, 210) rotate(-14)">
          {/* Subtle wireframe dartboard rings */}
          {[42, 165, 196, 300, 336].map((r) => (
            <circle
              key={r}
              cx="0"
              cy="0"
              r={r}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="2"
            />
          ))}
          {Array.from({ length: 20 }, (_, i) => {
            const rad = ((i * 18 - 9) * Math.PI) / 180
            return (
              <line
                key={i}
                x1="0"
                y1="0"
                x2={Math.cos(rad) * 360}
                y2={Math.sin(rad) * 360}
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="1.5"
              />
            )
          })}

          {/* Blazing neon yellow wedge slices */}
          <path
            d="M 0 0 L -340 -95 A 355 355 0 0 0 -350 28 Z"
            fill="#fde047"
            fillOpacity="0.82"
            stroke="#fef9c3"
            strokeWidth="3"
            filter="url(#dl-award-glow)"
          />
          <path
            d="M 0 0 L -305 160 A 355 355 0 0 0 -170 310 Z"
            fill="#facc15"
            fillOpacity="0.78"
            stroke="#fef9c3"
            strokeWidth="3"
            filter="url(#dl-award-glow)"
          />
          {/* Crimson red wedge slice */}
          <path
            d="M 0 0 L -32 348 A 355 355 0 0 0 92 338 Z"
            fill="#ef4444"
            fillOpacity="0.86"
            stroke="#fecaca"
            strokeWidth="3"
            filter="url(#dl-award-glow)"
          />
          {/* Electric blue counter wedge */}
          <path
            d="M 0 0 L 295 -185 A 355 355 0 0 1 348 -58 Z"
            fill="#2563eb"
            fillOpacity="0.65"
            stroke="#93c5fd"
            strokeWidth="2.5"
            filter="url(#dl-award-glow)"
          />

          {/* Glowing center Bull core */}
          <circle
            cx="0"
            cy="0"
            r="34"
            fill="#fde047"
            stroke="#ffffff"
            strokeWidth="4"
            filter="url(#dl-award-glow)"
          />
        </g>
      </svg>

      {/* Center legibility scrim */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(5,5,7,0.4)_0%,rgba(5,5,7,0.76)_72%,rgba(5,5,7,0.92)_100%)]" />
    </div>
  )
}

export function AwardOverlay({ award, score, pulseKey }: AwardOverlayProps) {
  if (!award) return null

  const useTunnel = TUNNEL_AWARD_IDS.has(award.id)
  const isLegendary = award.tier === 'legendary'

  const accentBar = isLegendary
    ? 'from-amber-400 via-yellow-300 to-red-500'
    : award.tier === 'epic'
      ? 'from-red-600 via-rose-500 to-amber-400'
      : award.tier === 'rare'
        ? 'from-blue-500 via-cyan-400 to-yellow-300'
        : 'from-red-600 via-red-500 to-white'

  const titleColor = isLegendary
    ? 'from-amber-200 via-yellow-300 to-white'
    : 'from-white via-slate-100 to-slate-200'

  return (
    <div
      key={pulseKey}
      className="dl-award-fade pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      {/* Full-viewport DARTSLIVE3 VFX backdrop */}
      {useTunnel ? (
        <GeometricCubeTunnel isGold={isLegendary} />
      ) : (
        <NeonWedgeBurstBackdrop />
      )}

      {/* Center Slammed Arcade Typography Ribbon */}
      <div className="dl-award-slam relative z-10 w-full max-w-4xl px-4 text-center">
        {/* Top slash accent bar */}
        <div
          className={`mx-auto mb-3 h-1.5 w-64 sm:w-96 bg-gradient-to-r ${accentBar} shadow-[0_0_24px_rgba(239,68,68,0.85)]`}
        />

        <div className="inline-flex items-center gap-2 bg-black/85 border border-white/25 px-4 py-1 mb-2 shadow-xl">
          {award.tier === 'legendary' || award.tier === 'epic' ? (
            <Trophy className="h-4 w-4 text-amber-300" />
          ) : (
            <Sparkles className="h-4 w-4 text-red-400" />
          )}
          <span className="text-xs sm:text-sm font-black tracking-[0.28em] uppercase text-white">
            DARTSLIVE AWARD • {award.subtitle}
          </span>
        </div>

        <div
          className={`bg-gradient-to-b ${titleColor} bg-clip-text text-transparent text-5xl sm:text-7xl md:text-8xl font-black italic tracking-tight uppercase leading-none drop-shadow-[0_10px_28px_rgba(0,0,0,0.95)]`}
        >
          {award.title}!
        </div>

        {score !== undefined && (
          <div className="mt-3 inline-flex items-center gap-2 bg-red-600 px-5 py-1.5 text-base sm:text-xl font-mono font-black tracking-wider text-white shadow-[0_0_28px_rgba(220,38,38,0.75)]">
            <span>ROUND SCORE</span>
            <span className="text-yellow-200">{score}</span>
          </div>
        )}

        {/* Bottom slash accent bar */}
        <div
          className={`mx-auto mt-3 h-1.5 w-64 sm:w-96 bg-gradient-to-r ${accentBar} shadow-[0_0_24px_rgba(239,68,68,0.85)]`}
        />
      </div>
    </div>
  )
}
