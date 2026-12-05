import { Swords } from 'lucide-react'
import type { UserLiveRatingStats } from '../storage/userRecords'
import { PlayerAvatar } from './PlayerAvatar'
import { RatingGauge } from './RatingGauge'

export interface IntroSplashPlayer extends UserLiveRatingStats {
  tracked: boolean
  avatarDataUrl?: string
}

interface MatchIntroSplashProps {
  visible: boolean
  title: string
  subtitle: string
  players: IntroSplashPlayer[]
  onDismiss: () => void
}

export function MatchIntroSplash({
  visible,
  title,
  subtitle,
  players,
  onDismiss,
}: MatchIntroSplashProps) {
  if (!visible || players.length === 0) return null

  return (
    <div
      onClick={onDismiss}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          onDismiss()
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 cursor-pointer"
    >
      <div className="animate-award-pop w-full max-w-3xl rounded-3xl border-2 border-cyan-400/50 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-6 sm:p-8 shadow-[0_0_60px_rgba(34,211,238,0.22)] text-center space-y-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3 py-0.5 text-[11px] font-black tracking-widest uppercase text-cyan-300">
            <Swords className="h-3.5 w-3.5" />
            {subtitle}
          </div>
          <h2 className="text-3xl sm:text-4xl font-black italic tracking-wide text-white">
            {title}
          </h2>
        </div>

        {/* Player Rating Cards */}
        <div
          className={`grid gap-4 items-center justify-items-center ${
            players.length === 1
              ? 'grid-cols-1'
              : players.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {players.map((p, idx) => (
            <div
              key={`${p.userName}-${idx}`}
              className="w-full rounded-2xl border border-slate-800 bg-slate-900/75 p-4 flex flex-col items-center gap-3"
            >
              <div className="flex items-center gap-2 max-w-full">
                <PlayerAvatar
                  name={p.userName}
                  avatarDataUrl={p.tracked ? p.avatarDataUrl : undefined}
                  size="sm"
                />
                <span className="text-sm sm:text-base font-black text-white truncate">
                  {p.userName}
                </span>
                {!p.tracked && (
                  <span className="shrink-0 rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[9px] font-bold text-slate-400">
                    TMP
                  </span>
                )}
              </div>

              <RatingGauge rating={p.tracked ? p.rating : null} size="sm" />

              <div className="mt-1 grid grid-cols-2 gap-3 w-full pt-2 border-t border-slate-800/80 text-center">
                <div>
                  <div className="text-[10px] font-bold text-red-400">01</div>
                  <div className="text-sm font-black font-mono text-white">
                    {p.zeroOnePPR !== null ? p.zeroOnePPR.toFixed(1) : '--'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-sky-400">CRK</div>
                  <div className="text-sm font-black font-mono text-white">
                    {p.cricketMPR !== null ? p.cricketMPR.toFixed(2) : '--'}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="text-xs text-slate-400">
          GAME ON! 數秒後自動開始（點擊螢幕或直接投鏢可立即跳過）
        </div>
      </div>
    </div>
  )
}
