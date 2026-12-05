import { describe, expect, it } from 'vitest'
import { createDartHit } from '../board/dartsliveProtocol'
import { evaluateRoundAward, evaluateSingleDartAward } from './awards'

describe('DARTSLIVE Awards Evaluator', () => {
  const t20 = createDartHit(20, 'TRIPLE')
  const t19 = createDartHit(19, 'TRIPLE')
  const t18 = createDartHit(18, 'TRIPLE')
  const s20 = createDartHit(20, 'OUTER_SINGLE')
  const s5 = createDartHit(5, 'OUTER_SINGLE')
  const sBull = createDartHit(25, 'OUTER_BULL')
  const dBull = createDartHit(25, 'INNER_BULL')

  it('detects single-dart bull awards', () => {
    expect(evaluateSingleDartAward(sBull)?.id).toBe('ONE_BULL')
    expect(evaluateSingleDartAward(dBull)?.id).toBe('DOUBLE_BULL')
    expect(evaluateSingleDartAward(t20)).toBeNull()
  })

  it('detects Three in the Black, Ton 80, White Horse, Three in a Bed, and Hat Trick', () => {
    expect(evaluateRoundAward([dBull, dBull, dBull])?.id).toBe(
      'THREE_IN_THE_BLACK',
    )
    expect(evaluateRoundAward([t20, t20, t20])?.id).toBe('TON_80')
    expect(evaluateRoundAward([t20, t19, t18])?.id).toBe('WHITE_HORSE')
    expect(evaluateRoundAward([t19, t19, t19])?.id).toBe('THREE_IN_A_BED')
    expect(evaluateRoundAward([sBull, dBull, sBull])?.id).toBe('HAT_TRICK')
  })

  it('detects High Ton, Low Ton, and One Bull under 100', () => {
    expect(evaluateRoundAward([t20, t20, dBull])?.id).toBe('HIGH_TON') // 170
    expect(evaluateRoundAward([t20, s20, s20])?.id).toBe('LOW_TON') // 100
    expect(evaluateRoundAward([sBull, s5, s5])?.id).toBe('ONE_BULL') // 60
    expect(evaluateRoundAward([s20, s20, s20])).toBeNull() // 60 without bull
  })
})
