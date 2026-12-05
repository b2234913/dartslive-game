import { Sparkles, Trophy } from 'lucide-react'
import type { DartAward } from '../game/awards'

interface AwardOverlayProps {
  award: DartAward | null
  score?: number
  pulseKey: number
}

const TIER_STYLES: Record<
  DartAward['tier'],
  { border: string; bg: string; title: string; badge: string }
> = {
  legendary: {
    border: 'border-amber-400/80 shadow-[0_0_50px_rgba(251,191,36,0.45)]',
    bg: 'from-amber-500/30 via-rose-600/30 to-purple-600/30',
    title:
      'bg-gradient-to-r from-amber-200 via-yellow-300 to-rose-300 bg-clip-text text-transparent',
    badge: 'bg-amber-400/20 text-amber-200 border-amber-300/50',
  },
  epic: {
    border: 'border-fuchsia-400/80 shadow-[0_0_45px_rgba(232,121,249,0.4)]',
    bg: 'from-fuchsia-600/30 via-purple-600/30 to-cyan-500/25',
    title:
      'bg-gradient-to-r from-fuchsia-200 via-pink-200 to-cyan-200 bg-clip-text text-transparent',
    badge: 'bg-fuchsia-400/20 text-fuchsia-200 border-fuchsia-300/50',
  },
  rare: {
    border: 'border-emerald-400/80 shadow-[0_0_40px_rgba(52,211,153,0.35)]',
    bg: 'from-emerald-600/30 via-cyan-600/25 to-blue-600/25',
    title:
      'bg-gradient-to-r from-emerald-200 via-teal-200 to-cyan-200 bg-clip-text text-transparent',
    badge: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/50',
  },
  common: {
    border: 'border-cyan-400/75 shadow-[0_0_36px_rgba(34,211,238,0.35)]',
    bg: 'from-cyan-600/30 via-blue-600/25 to-slate-900/80',
    title: 'text-cyan-200',
    badge: 'bg-cyan-400/20 text-cyan-200 border-cyan-300/50',
  },
}

export function AwardOverlay({ award, score, pulseKey }: AwardOverlayProps) {
  if (!award) return null
  const style = TIER_STYLES[award.tier]

  return (
    <div
      key={pulseKey}
      className="pointer-events-none fixed inset-x-0 top-16 sm:top-20 z-40 flex justify-center px-4"
    >
      <div
        className={`animate-award-pop max-w-lg w-full rounded-2xl border-2 bg-slate-950/90 bg-gradient-to-r ${style.bg} ${style.border} px-6 py-4 backdrop-blur-md text-center`}
      >
        <div className="flex items-center justify-center gap-2 mb-1">
          {award.tier === 'legendary' || award.tier === 'epic' ? (
            <Trophy className="h-5 w-5 text-amber-300" />
          ) : (
            <Sparkles className="h-4 w-4 text-cyan-300" />
          )}
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-widest uppercase ${style.badge}`}
          >
            AWARD • {award.subtitle}
          </span>
        </div>

        <div
          className={`text-3xl sm:text-4xl font-black italic tracking-wider uppercase ${style.title}`}
        >
          {award.title}!
        </div>

        {score !== undefined && (
          <div className="mt-1 text-sm font-mono font-bold text-white/90">
            ROUND SCORE: {score}
          </div>
        )}
      </div>
    </div>
  )
}
