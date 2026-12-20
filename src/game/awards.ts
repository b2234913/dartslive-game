import { getHitScore, type DartHit } from '../board/types'

export type AwardId =
  | 'THREE_IN_THE_BLACK'
  | 'TON_80'
  | 'WHITE_HORSE'
  | 'THREE_IN_A_BED'
  | 'HAT_TRICK'
  | 'HIGH_TON'
  | 'LOW_TON'
  | 'DOUBLE_BULL'
  | 'ONE_BULL'

export type AwardTier = 'common' | 'rare' | 'epic' | 'legendary'

export interface DartAward {
  id: AwardId
  title: string
  subtitle: string
  spokenText: string
  tier: AwardTier
}

const CRICKET_TRIPLES = new Set([15, 16, 17, 18, 19, 20])

const AWARDS: Record<AwardId, DartAward> = {
  THREE_IN_THE_BLACK: {
    id: 'THREE_IN_THE_BLACK',
    title: 'THREE IN THE BLACK',
    subtitle: '3 × INNER BULL',
    spokenText: 'Three in the black!',
    tier: 'legendary',
  },
  TON_80: {
    id: 'TON_80',
    title: 'TON 80',
    subtitle: 'MAXIMUM 180!',
    spokenText: 'One hundred eighty! Ton eighty!',
    tier: 'legendary',
  },
  WHITE_HORSE: {
    id: 'WHITE_HORSE',
    title: 'WHITE HORSE',
    subtitle: '3 DIFFERENT CRICKET TRIPLES',
    spokenText: 'White horse!',
    tier: 'legendary',
  },
  THREE_IN_A_BED: {
    id: 'THREE_IN_A_BED',
    title: 'THREE IN A BED',
    subtitle: '3 × SAME TRIPLE / DOUBLE',
    spokenText: 'Three in a bed!',
    tier: 'epic',
  },
  HAT_TRICK: {
    id: 'HAT_TRICK',
    title: 'HAT TRICK',
    subtitle: '3 × BULL',
    spokenText: 'Hat trick!',
    tier: 'epic',
  },
  HIGH_TON: {
    id: 'HIGH_TON',
    title: 'HIGH TON',
    subtitle: '151+ ROUND SCORE',
    spokenText: 'High ton!',
    tier: 'epic',
  },
  LOW_TON: {
    id: 'LOW_TON',
    title: 'LOW TON',
    subtitle: '100 - 150 ROUND SCORE',
    spokenText: 'Low ton!',
    tier: 'rare',
  },
  DOUBLE_BULL: {
    id: 'DOUBLE_BULL',
    title: 'NICE ONE',
    subtitle: 'DOUBLE BULL',
    spokenText: 'Nice one',
    tier: 'common',
  },
  ONE_BULL: {
    id: 'ONE_BULL',
    title: 'NICE ONE',
    subtitle: 'ONE BULL',
    spokenText: 'Nice one',
    tier: 'common',
  },
}

function isBull(hit: DartHit): boolean {
  return hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL'
}

/**
 * Evaluates a single dart hit (dart 1 or dart 2) for instant bull callouts.
 */
export function evaluateSingleDartAward(hit: DartHit): DartAward | null {
  if (hit.ring === 'INNER_BULL') return AWARDS.DOUBLE_BULL
  if (hit.ring === 'OUTER_BULL') return AWARDS.ONE_BULL
  return null
}

/**
 * Evaluates a completed 3-dart round for official DARTSLIVE-style awards,
 * ordered by prestige / priority.
 */
export function evaluateRoundAward(
  darts: DartHit[],
  fatBull = true,
): DartAward | null {
  if (darts.length !== 3) return null

  const total = darts.reduce((sum, d) => sum + getHitScore(d, fatBull), 0)

  // 1. Three in the Black (3x Inner Bull)
  if (darts.every((d) => d.ring === 'INNER_BULL')) {
    return AWARDS.THREE_IN_THE_BLACK
  }

  // 2. Ton 80 (3x T20)
  if (darts.every((d) => d.ring === 'TRIPLE' && d.number === 20)) {
    return AWARDS.TON_80
  }

  // 3. White Horse (3 distinct Triples in 15-20)
  if (
    darts.every((d) => d.ring === 'TRIPLE' && CRICKET_TRIPLES.has(d.number)) &&
    new Set(darts.map((d) => d.number)).size === 3
  ) {
    return AWARDS.WHITE_HORSE
  }

  // 4. Three in a Bed (3x identical Triple or Double)
  const first = darts[0]
  if (
    (first.ring === 'TRIPLE' || first.ring === 'DOUBLE') &&
    darts.every((d) => d.ring === first.ring && d.number === first.number)
  ) {
    return AWARDS.THREE_IN_A_BED
  }

  // 5. Hat Trick (3x Bull of any combination)
  if (darts.every(isBull)) {
    return AWARDS.HAT_TRICK
  }

  // 6. High Ton (151+)
  if (total >= 151) {
    return AWARDS.HIGH_TON
  }

  // 7. Low Ton (100 - 150)
  if (total >= 100) {
    return AWARDS.LOW_TON
  }

  // 8. Round includes at least one Bull (when total < 100)
  const bullCount = darts.filter(isBull).length
  if (bullCount >= 1) {
    const hasInner = darts.some((d) => d.ring === 'INNER_BULL')
    return hasInner ? AWARDS.DOUBLE_BULL : AWARDS.ONE_BULL
  }

  return null
}

/**
 * Evaluates a completed 3-dart Cricket round strictly by Cricket awards
 * (never score-based 01 awards like Low Ton / High Ton / Ton 80).
 * Regular rounds (including 5–9 marks without a named award) return null so
 * the voice announcer calls out "<N> marks" (e.g. "Nine marks", "Five marks").
 */
export function evaluateCricketRoundAward(
  darts: DartHit[],
  effectiveMarks: number,
): DartAward | null {
  if (darts.length !== 3 || effectiveMarks <= 0) return null

  // 1. Three in the Black (3x Inner Bull = 6 marks)
  if (darts.every((d) => d.ring === 'INNER_BULL') && effectiveMarks >= 6) {
    return AWARDS.THREE_IN_THE_BLACK
  }

  // 2. White Horse (3 distinct Triples in 15-20 = 9 effective marks)
  if (
    effectiveMarks >= 9 &&
    darts.every((d) => d.ring === 'TRIPLE' && CRICKET_TRIPLES.has(d.number)) &&
    new Set(darts.map((d) => d.number)).size === 3
  ) {
    return AWARDS.WHITE_HORSE
  }

  // 3. Three in a Bed (3x identical Triple or Double on Cricket targets 15-20)
  const first = darts[0]
  if (
    CRICKET_TRIPLES.has(first.number) &&
    (first.ring === 'TRIPLE' || first.ring === 'DOUBLE') &&
    darts.every((d) => d.ring === first.ring && d.number === first.number) &&
    effectiveMarks >= (first.ring === 'TRIPLE' ? 9 : 6)
  ) {
    return AWARDS.THREE_IN_A_BED
  }

  // 4. Hat Trick (3x Bull of any combination, >= 3 effective marks)
  if (darts.every(isBull) && effectiveMarks >= 3) {
    return AWARDS.HAT_TRICK
  }

  return null
}
