import { describe, expect, it } from 'vitest'
import {
  getCheckoutSuggestion,
  getCheckoutTargetSubtitle,
  parseCheckoutTargetToHit,
} from './checkout'

describe('Checkout suggestions & target icon parser', () => {
  it('parses Triple, Double, Single, BULL, and D-BULL labels into DartHit targets', () => {
    const t20 = parseCheckoutTargetToHit('T20')
    expect(t20?.number).toBe(20)
    expect(t20?.ring).toBe('TRIPLE')

    const d16 = parseCheckoutTargetToHit('D16')
    expect(d16?.number).toBe(16)
    expect(d16?.ring).toBe('DOUBLE')

    const s10 = parseCheckoutTargetToHit('10')
    expect(s10?.number).toBe(10)
    expect(s10?.ring).toBe('OUTER_SINGLE')

    const bull = parseCheckoutTargetToHit('BULL')
    expect(bull?.number).toBe(25)
    expect(bull?.ring).toBe('OUTER_BULL')

    const dbull = parseCheckoutTargetToHit('D-BULL')
    expect(dbull?.number).toBe(25)
    expect(dbull?.ring).toBe('INNER_BULL')

    expect(parseCheckoutTargetToHit('INVALID')).toBeNull()
  })

  it('produces parseable DartHit icons for real checkout routes', () => {
    const route100 = getCheckoutSuggestion(100, 3, 'master', true)
    expect(route100).not.toBeNull()
    for (const step of route100 ?? []) {
      expect(parseCheckoutTargetToHit(step)).not.toBeNull()
    }

    const route40 = getCheckoutSuggestion(40, 2, 'double', true)
    expect(route40).toEqual(['D20'])
    expect(getCheckoutTargetSubtitle('D20', true)).toBe('20 雙倍')
    expect(getCheckoutTargetSubtitle('BULL', true)).toBe('紅心 (50)')
  })
})
