export type FlightCode = 'C' | 'CC' | 'B' | 'BB' | 'A' | 'AA' | 'SA'
export type RatingStatsMode = '80' | '100'

export interface FlightInfo {
  code: FlightCode
  label: string
  /** Primary ring stroke hex */
  strokeColor: string
  /** Tailwind gradient / badge classes */
  ribbonBg: string
  textClass: string
  glowClass: string
}

const FLIGHT_TABLE: Record<FlightCode, FlightInfo> = {
  C: {
    code: 'C',
    label: 'C FLIGHT',
    strokeColor: '#94a3b8',
    ribbonBg: 'bg-slate-600 text-white border-slate-400',
    textClass: 'text-slate-300',
    glowClass: 'shadow-slate-500/20',
  },
  CC: {
    code: 'CC',
    label: 'CC FLIGHT',
    strokeColor: '#10b981',
    ribbonBg: 'bg-emerald-600 text-white border-emerald-400',
    textClass: 'text-emerald-300',
    glowClass: 'shadow-emerald-500/25',
  },
  B: {
    code: 'B',
    label: 'B FLIGHT',
    strokeColor: '#8b5cf6',
    ribbonBg: 'bg-violet-600 text-white border-violet-400',
    textClass: 'text-violet-300',
    glowClass: 'shadow-violet-500/30',
  },
  BB: {
    code: 'BB',
    label: 'BB FLIGHT',
    strokeColor: '#3b82f6',
    ribbonBg: 'bg-blue-600 text-white border-blue-400',
    textClass: 'text-blue-300',
    glowClass: 'shadow-blue-500/30',
  },
  A: {
    code: 'A',
    label: 'A FLIGHT',
    strokeColor: '#ef4444',
    ribbonBg: 'bg-red-600 text-white border-red-400',
    textClass: 'text-red-300',
    glowClass: 'shadow-red-500/30',
  },
  AA: {
    code: 'AA',
    label: 'AA FLIGHT',
    strokeColor: '#f59e0b',
    ribbonBg: 'bg-amber-500 text-slate-950 border-amber-300',
    textClass: 'text-amber-300',
    glowClass: 'shadow-amber-500/35',
  },
  SA: {
    code: 'SA',
    label: 'SA FLIGHT',
    strokeColor: '#22d3ee',
    ribbonBg:
      'bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-amber-300 text-slate-950 border-white',
    textClass: 'text-cyan-300',
    glowClass: 'shadow-cyan-400/40',
  },
}

/**
 * Official DARTSLIVE 01 Stats -> Rating (1.00 - 18.00):
 *
 * 80% STATS (PPR = 3-dart average):
 * - Rt 1:  0.00 - 39.99
 * - Rt 2:  40.00 - 44.99  (+5.0 PPR per rating up to Rt 12)
 * - Rt 13: 95.00 - 101.99 (+7.0 PPR per rating from Rt 13 to Rt 18)
 * - Rt 18: 130.00+
 *
 * 100% STATS (Official DARTSLIVE 100% Rating table, PPD = PPR / 3):
 * - Rt 1:  0.00 - 11.66 PPD (0.00 - 34.99 PPR)
 * - Rt 2:  11.67 PPD (35.00 PPR), +5/3 PPD (+5.0 PPR) per rating up to Rt 12
 * - Rt 13: 30.00 PPD (90.00 PPR), +7/3 PPD (+7.0 PPR) per rating up to Rt 18
 * - Rt 18: 41.67+ PPD (125.00+ PPR)
 */
export function calculateZeroOneRating(
  ppr: number,
  mode: RatingStatsMode = '80',
): number {
  if (!Number.isFinite(ppr) || ppr <= 0) return 1.0
  const rt2Min = mode === '100' ? 35 : 40
  const rt13Min = mode === '100' ? 90 : 95
  const rt18Min = mode === '100' ? 125 : 130

  if (ppr >= rt18Min) return 18.0
  if (ppr >= rt13Min) {
    return clampRating(13 + (ppr - rt13Min) / 7)
  }
  if (ppr >= rt2Min) {
    return clampRating(2 + (ppr - rt2Min) / 5)
  }
  // 0..rt2Min maps smoothly across Rt 1.00..1.99
  return clampRating(1 + (ppr / rt2Min) * 0.99)
}

/**
 * Convenience helper to compute DARTSLIVE 01 Rating directly from PPD (Points Per Dart).
 */
export function calculateZeroOneRatingFromPPD(
  ppd: number,
  mode: RatingStatsMode = '100',
): number {
  return calculateZeroOneRating(ppd * 3, mode)
}

/**
 * Official DARTSLIVE Cricket Stats (MPR = Marks Per Round) -> Rating (1.00 - 18.00):
 *
 * 80% STATS:
 * - Rt 1:  0.00 - 1.29
 * - Rt 2:  1.30 - 1.49  (+0.20 MPR per rating up to Rt 12)
 * - Rt 13: 3.50 - 3.74  (+0.25 MPR per rating from Rt 13 to Rt 18)
 * - Rt 18: 4.75+
 *
 * 100% STATS (Official DARTSLIVE 100% Rating table, -0.25 MPR vs 80%):
 * - Rt 1:  0.00 - 1.04
 * - Rt 2:  1.05 - 1.24  (+0.20 MPR per rating up to Rt 12)
 * - Rt 13: 3.25 - 3.49  (+0.25 MPR per rating from Rt 13 to Rt 18)
 * - Rt 18: 4.50+
 */
export function calculateCricketRating(
  mpr: number,
  mode: RatingStatsMode = '80',
): number {
  if (!Number.isFinite(mpr) || mpr <= 0) return 1.0
  const rt2Min = mode === '100' ? 1.05 : 1.3
  const rt13Min = mode === '100' ? 3.25 : 3.5
  const rt18Min = mode === '100' ? 4.5 : 4.75

  if (mpr >= rt18Min) return 18.0
  if (mpr >= rt13Min) {
    return clampRating(13 + (mpr - rt13Min) / 0.25)
  }
  if (mpr >= rt2Min) {
    return clampRating(2 + (mpr - rt2Min) / 0.2)
  }
  return clampRating(1 + (mpr / rt2Min) * 0.99)
}

function clampRating(val: number): number {
  const clamped = Math.min(18, Math.max(1, val))
  return Math.round(clamped * 100) / 100
}

/**
 * Combines 01 PPR and Cricket MPR into a single DARTSLIVE Rating (1.00 - 18.00).
 * - Both present: average of 01 Rating and Cricket Rating.
 * - Only one present: returns that game's rating.
 * - Neither present: returns null (displays "-.--").
 */
export function calculateDartsliveRating(
  zeroOnePPR: number | null,
  cricketMPR: number | null,
  mode: RatingStatsMode = '80',
): number | null {
  if (zeroOnePPR !== null && cricketMPR !== null) {
    const rt01 = calculateZeroOneRating(zeroOnePPR, mode)
    const rtCrk = calculateCricketRating(cricketMPR, mode)
    return clampRating((rt01 + rtCrk) / 2)
  }
  if (zeroOnePPR !== null) return calculateZeroOneRating(zeroOnePPR, mode)
  if (cricketMPR !== null) return calculateCricketRating(cricketMPR, mode)
  return null
}

/**
 * Official DARTSLIVE Flight mapping:
 * C (1-3), CC (4-5), B (6-7), BB (8-9), A (10-12), AA (13-15), SA (16-18).
 */
export function getFlightFromRating(rating: number): FlightInfo {
  const floorRt = Math.floor(rating)
  if (floorRt >= 16) return FLIGHT_TABLE.SA
  if (floorRt >= 13) return FLIGHT_TABLE.AA
  if (floorRt >= 10) return FLIGHT_TABLE.A
  if (floorRt >= 8) return FLIGHT_TABLE.BB
  if (floorRt >= 6) return FLIGHT_TABLE.B
  if (floorRt >= 4) return FLIGHT_TABLE.CC
  return FLIGHT_TABLE.C
}

/**
 * Splits rating into integer and 2-digit decimal strings for DARTSLIVE hero display
 * (e.g. 6.92 -> { whole: "6", decimal: "92", progress: 0.92 }).
 */
export function splitRatingDisplay(rating: number): {
  whole: string
  decimal: string
  progress: number
} {
  const fixed = clampRating(rating).toFixed(2)
  const [whole, decimal] = fixed.split('.')
  const progress = rating >= 18 ? 1 : Number(`0.${decimal}`)
  return { whole, decimal, progress }
}
