import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
} from 'react'

export type AuroraVariant = 'lobby' | '01' | 'cricket' | 'party' | 'practice'

const AURORA_PALETTES: Record<
  AuroraVariant,
  { orbA: string; orbB: string; orbC: string }
> = {
  lobby: {
    orbA: 'rgba(34, 211, 238, 0.22)',
    orbB: 'rgba(139, 92, 246, 0.2)',
    orbC: 'rgba(59, 130, 246, 0.16)',
  },
  '01': {
    orbA: 'rgba(239, 68, 68, 0.25)',
    orbB: 'rgba(249, 115, 22, 0.16)',
    orbC: 'rgba(56, 189, 248, 0.12)',
  },
  cricket: {
    orbA: 'rgba(14, 165, 233, 0.26)',
    orbB: 'rgba(99, 102, 241, 0.2)',
    orbC: 'rgba(34, 211, 238, 0.14)',
  },
  party: {
    orbA: 'rgba(217, 70, 239, 0.26)',
    orbB: 'rgba(244, 63, 94, 0.18)',
    orbC: 'rgba(139, 92, 246, 0.18)',
  },
  practice: {
    orbA: 'rgba(16, 185, 129, 0.24)',
    orbB: 'rgba(6, 182, 212, 0.18)',
    orbC: 'rgba(52, 211, 153, 0.14)',
  },
}

/**
 * React Bits-inspired animated Aurora + radial dot-grid atmospheric backdrop.
 * Uses GPU-composited transforms only for smooth 60fps rendering on tablets.
 */
export function AuroraBackdrop({
  variant = 'lobby',
  fixed = true,
  subtle = false,
}: {
  variant?: AuroraVariant
  fixed?: boolean
  subtle?: boolean
}) {
  const pal = AURORA_PALETTES[variant]
  const opacityClass = subtle ? 'opacity-65' : 'opacity-100'

  return (
    <div
      aria-hidden="true"
      className={`${
        fixed ? 'fixed' : 'absolute'
      } inset-0 pointer-events-none overflow-hidden z-0 ${opacityClass}`}
    >
      {/* Subtle radial dot matrix */}
      <div className="rb-dot-grid absolute inset-0 opacity-70" />

      {/* Drifting Aurora Light Orbs */}
      <div
        className="rb-aurora-orb-a absolute -top-32 -left-24 h-[460px] w-[460px] rounded-full blur-[110px]"
        style={{ background: pal.orbA }}
      />
      <div
        className="rb-aurora-orb-b absolute -bottom-36 -right-24 h-[500px] w-[500px] rounded-full blur-[120px]"
        style={{ background: pal.orbB }}
      />
      <div
        className="rb-aurora-orb-c absolute top-1/3 left-1/2 -translate-x-1/2 h-[340px] w-[540px] rounded-full blur-[120px]"
        style={{ background: pal.orbC }}
      />

      {/* Soft top edge ambient vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_35%,rgba(5,6,11,0.72)_100%)]" />
    </div>
  )
}

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  spotlightColor?: string
  activeBeam?: boolean
  beamFrom?: string
  beamTo?: string
}

/**
 * React Bits SpotlightCard: frosted obsidian glass container with pointer-tracked
 * specular spotlight aura and optional rotating Border Beam glow.
 */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(34, 211, 238, 0.16)',
  activeBeam = false,
  beamFrom = '#22d3ee',
  beamTo = '#a855f7',
  style,
  onPointerMove,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current
    if (el) {
      const rect = el.getBoundingClientRect()
      el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`)
      el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`)
    }
    onPointerMove?.(e)
  }

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      className={`rb-spotlight-card ${className}`}
      style={
        {
          '--spot-color': spotlightColor,
          ...style,
        } as CSSProperties
      }
      {...rest}
    >
      <div className="rb-spotlight-overlay" />
      {activeBeam && (
        <div
          className="rb-border-beam"
          style={
            {
              '--beam-from': beamFrom,
              '--beam-to': beamTo,
            } as CSSProperties
          }
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  )
}

/**
 * React Bits ShinyText: animated metallic light shimmer sweep over headings & badges.
 */
export function ShinyText({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <span className={`rb-shiny-text ${className}`}>{children}</span>
}

/**
 * Smooth spring-eased numeric ticker (React Bits / Magic UI Number Ticker)
 * for large live dart scores (01 countdown & Practice score climb).
 */
export function AnimatedCounter({
  value,
  durationMs = 260,
  className = '',
}: {
  value: number
  durationMs?: number
  className?: string
}) {
  const [display, setDisplay] = useState(value)
  const fromRef = useRef(value)

  useEffect(() => {
    const startVal = fromRef.current
    const endVal = value
    if (startVal === endVal) return

    let rafId = 0
    const startTime = performance.now()

    const tick = (now: number) => {
      const elapsed = now - startTime
      const t = Math.min(1, elapsed / durationMs)
      // Cubic ease-out for snappy arcade score roll
      const eased = 1 - (1 - t) * (1 - t) * (1 - t)
      const current = Math.round(startVal + (endVal - startVal) * eased)
      setDisplay(current)
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        fromRef.current = endVal
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
      fromRef.current = endVal
    }
  }, [value, durationMs])

  return <span className={className}>{display}</span>
}
