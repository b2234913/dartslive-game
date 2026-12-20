import { describe, expect, it } from 'vitest'
import {
  calculateCricketRating,
  calculateDartsliveRating,
  calculateZeroOneRating,
  calculateZeroOneRatingFromPPD,
  getFlightFromRating,
  splitRatingDisplay,
} from './rating'

describe('Official DARTSLIVE Rating & Flight Calculator', () => {
  it('maps 01 PPR accurately across all official DARTSLIVE boundaries', () => {
    expect(calculateZeroOneRating(0)).toBe(1)
    expect(calculateZeroOneRating(40)).toBe(2)
    expect(calculateZeroOneRating(60)).toBe(6)
    expect(calculateZeroOneRating(65)).toBe(7)
    expect(calculateZeroOneRating(80)).toBe(10)
    expect(calculateZeroOneRating(95)).toBe(13)
    expect(calculateZeroOneRating(102)).toBe(14)
    expect(calculateZeroOneRating(130)).toBe(18)
    expect(calculateZeroOneRating(150)).toBe(18)
  })

  it('maps Cricket MPR accurately across all official DARTSLIVE boundaries', () => {
    expect(calculateCricketRating(0)).toBe(1)
    expect(calculateCricketRating(1.3)).toBe(2)
    expect(calculateCricketRating(2.1)).toBe(6)
    expect(calculateCricketRating(2.3)).toBe(7)
    expect(calculateCricketRating(2.9)).toBe(10)
    expect(calculateCricketRating(3.5)).toBe(13)
    expect(calculateCricketRating(4.0)).toBe(15)
    expect(calculateCricketRating(4.75)).toBe(18)
  })

  it('computes combined rating and Flight classes (C..SA)', () => {
    // 01: 66.63 (~Rt 7.33), Cricket: 2.18 (~Rt 6.40) => ~6.86 -> B Flight
    const rt = calculateDartsliveRating(66.63, 2.18)
    expect(rt).not.toBeNull()
    expect(rt!).toBeCloseTo(6.86, 1)
    expect(getFlightFromRating(rt!).code).toBe('B')

    expect(getFlightFromRating(1.5).code).toBe('C')
    expect(getFlightFromRating(4.2).code).toBe('CC')
    expect(getFlightFromRating(8.0).code).toBe('BB')
    expect(getFlightFromRating(10.5).code).toBe('A')
    expect(getFlightFromRating(14.9).code).toBe('AA')
    expect(getFlightFromRating(16.0).code).toBe('SA')

    expect(splitRatingDisplay(6.92)).toEqual({
      whole: '6',
      decimal: '92',
      progress: 0.92,
    })
  })

  it('matches official DARTSLIVE 100% Rating conversion tables (01 PPD & Cricket MPR)', () => {
    // 01 100% table (Zendesk 360055697594): Rt 2 = 11.67 PPD (35 PPR) .. Rt 18 = 41.67 PPD (125 PPR)
    expect(calculateZeroOneRating(0, '100')).toBe(1)
    expect(calculateZeroOneRating(35, '100')).toBe(2)
    expect(calculateZeroOneRatingFromPPD(15.0, '100')).toBe(4)
    expect(calculateZeroOneRatingFromPPD(20.0, '100')).toBe(7)
    expect(calculateZeroOneRatingFromPPD(25.0, '100')).toBe(10)
    expect(calculateZeroOneRatingFromPPD(30.0, '100')).toBe(13)
    expect(calculateZeroOneRatingFromPPD(37.0, '100')).toBe(16)
    expect(calculateZeroOneRating(125, '100')).toBe(18)

    // Real DARTSLIVE App 501 screenshot verification: 501 in 21 darts = 23.86 PPD -> Rating 9.31 (BB)
    const shotRt = calculateZeroOneRatingFromPPD(501 / 21, '100')
    expect(shotRt).toBe(9.31)
    expect(getFlightFromRating(shotRt).code).toBe('BB')

    // Cricket 100% table (Zendesk 360055697594): Rt 2 = 1.05 MPR .. Rt 18 = 4.50 MPR
    expect(calculateCricketRating(0, '100')).toBe(1)
    expect(calculateCricketRating(1.05, '100')).toBe(2)
    expect(calculateCricketRating(1.85, '100')).toBe(6)
    expect(calculateCricketRating(2.65, '100')).toBe(10)
    expect(calculateCricketRating(3.25, '100')).toBe(13)
    expect(calculateCricketRating(4.0, '100')).toBe(16)
    expect(calculateCricketRating(4.5, '100')).toBe(18)

    // Combined 100% Rating: 25.00 PPD (Rt 10.00) + 2.65 MPR (Rt 10.00) -> 10.00 (A)
    const combined100 = calculateDartsliveRating(75.0, 2.65, '100')
    expect(combined100).toBe(10)
  })
})
