import {
  getFlightFromRating,
  splitRatingDisplay,
  type FlightInfo,
} from '../game/rating'

interface RatingGaugeProps {
  rating: number | null
  size?: 'sm' | 'lg'
  subtitle?: string
}

/**
 * DARTSLIVE-inspired 250° open-bottom circular Rating gauge with Flight ribbon.
 */
export function RatingGauge({
  rating,
  size = 'lg',
  subtitle,
}: RatingGaugeProps) {
  const flight: FlightInfo | null =
    rating !== null ? getFlightFromRating(rating) : null
  const split = rating !== null ? splitRatingDisplay(rating) : null

  const dim = size === 'lg' ? 210 : 136
  const strokeWidth = size === 'lg' ? 16 : 11
  const r = (dim - strokeWidth) / 2 - 4
  const cx = dim / 2
  const cy = dim / 2

  // 250-degree arc (from 145 deg to 395 deg)
  const circumference = 2 * Math.PI * r
  const arcFraction = 250 / 360
  const trackLen = circumference * arcFraction
  const progress = split ? Math.max(0.04, split.progress) : 0
  const fillLen = trackLen * progress

  return (
    <div className="flex flex-col items-center select-none">
      <div className="relative" style={{ width: dim, height: dim }}>
        <svg
          width={dim}
          height={dim}
          viewBox={`0 0 ${dim} ${dim}`}
          className="overflow-visible"
        >
          {/* Background track arc */}
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="#1e293b"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${trackLen} ${circumference}`}
            transform={`rotate(145 ${cx} ${cy})`}
          />

          {/* Progress arc colored by Flight */}
          {flight && (
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={flight.strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${fillLen} ${circumference}`}
              transform={`rotate(145 ${cx} ${cy})`}
              className="transition-all duration-700 ease-out"
              style={{
                filter: `drop-shadow(0 0 8px ${flight.strokeColor}80)`,
              }}
            />
          )}
        </svg>

        {/* Center Rating Number */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {split ? (
            <div className="flex items-baseline leading-none font-black tracking-tight text-white tabular-nums">
              <span className={size === 'lg' ? 'text-6xl' : 'text-4xl'}>
                {split.whole}
              </span>
              <span
                className={
                  size === 'lg'
                    ? 'text-3xl text-slate-200 ml-0.5'
                    : 'text-xl text-slate-200 ml-0.5'
                }
              >
                .{split.decimal}
              </span>
            </div>
          ) : (
            <div
              className={`font-black font-mono text-slate-500 ${
                size === 'lg' ? 'text-4xl' : 'text-2xl'
              }`}
            >
              -.--
            </div>
          )}

          {subtitle && (
            <div className="mt-1 text-[10px] font-bold tracking-widest uppercase text-slate-400">
              {subtitle}
            </div>
          )}
        </div>

        {/* DARTSLIVE-style pointed Flight Ribbon Badge at bottom notch */}
        <div className="absolute inset-x-0 -bottom-1 flex justify-center">
          {flight ? (
            <div
              className={`px-3.5 py-1 rounded-md border text-xs sm:text-sm font-black tracking-wider shadow-lg ${flight.ribbonBg} ${flight.glowClass}`}
              style={{
                clipPath:
                  'polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)',
                paddingBottom: size === 'lg' ? '0.55rem' : '0.4rem',
              }}
            >
              {flight.code}
            </div>
          ) : (
            <div className="rounded-md border border-slate-700 bg-slate-800 px-3 py-0.5 text-[11px] font-bold text-slate-400">
              NEW
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
