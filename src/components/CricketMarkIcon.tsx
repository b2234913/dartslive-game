interface CricketMarkIconProps {
  marks: number
  isClosedByAll?: boolean
  accentClass?: string
}

export function CricketMarkIcon({
  marks,
  isClosedByAll = false,
  accentClass = 'text-cyan-400',
}: CricketMarkIconProps) {
  const clamped = Math.max(0, Math.min(3, marks))
  const strokeClass = isClosedByAll ? 'text-slate-600' : accentClass

  if (clamped === 0) {
    return (
      <div className="h-8 w-8 flex items-center justify-center">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-700" />
      </div>
    )
  }

  return (
    <svg
      viewBox="0 0 36 36"
      className={`h-8 w-8 ${strokeClass} transition-transform duration-200`}
      aria-label={`${clamped} marks`}
    >
      {/* Mark 1: "/" */}
      <line
        x1="9"
        y1="27"
        x2="27"
        y2="9"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Mark 2: "\" */}
      {clamped >= 2 && (
        <line
          x1="9"
          y1="9"
          x2="27"
          y2="27"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}
      {/* Mark 3: Circle */}
      {clamped >= 3 && (
        <circle
          cx="18"
          cy="18"
          r="13.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        />
      )}
    </svg>
  )
}
