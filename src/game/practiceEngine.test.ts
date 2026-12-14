import { describe, expect, it } from 'vitest'
import { createDartHit } from '../board/dartsliveProtocol'
import {
  advancePracticeTurn,
  applyPracticeDart,
  createPracticeState,
  getAroundTheClockTotalTargets,
  getPracticeRoundTargetLabel,
} from './practiceEngine'

const T20 = createDartHit(20, 'TRIPLE')
const S20 = createDartHit(20, 'OUTER_SINGLE')
const T19 = createDartHit(19, 'TRIPLE')
const S15 = createDartHit(15, 'OUTER_SINGLE')
const S5 = createDartHit(5, 'OUTER_SINGLE')
const D10 = createDartHit(10, 'DOUBLE')
const S_BULL = createDartHit(25, 'OUTER_BULL')
const D_BULL = createDartHit(25, 'INNER_BULL')
const MISS = createDartHit(0, 'MISS')

describe('Practice Games Engine', () => {
  it('runs 8-round COUNT-UP and finishes with total score', () => {
    let state = createPracticeState({
      players: ['Victor'],
      practiceMode: 'count_up',
      fatBull: true,
    })

    for (let r = 1; r <= 8; r++) {
      state = applyPracticeDart(state, S_BULL).state // 50
      state = applyPracticeDart(state, S20).state // 20
      const res = applyPracticeDart(state, S20) // 20 => 90/round
      state = res.state
      if (r < 8) {
        expect(state.waitingForChange).toBe(true)
        state = advancePracticeTurn(state)
      } else {
        expect(res.effect.legWon).toBe(true)
        expect(state.winnerIndex).toBe(0)
      }
    }

    expect(state.players[0].score).toBe(720)
    expect(state.players[0].dartsThrown).toBe(24)
  })

  it('scores only active target in CRICKET COUNT-UP (20..15, BULL, ALL)', () => {
    let state = createPracticeState({
      players: ['Victor'],
      practiceMode: 'cricket_count_up',
      fatBull: true,
    })

    // Round 1 target = 20: T20 counts (60pts, 3M), T19 ignored (0), S20 counts (20pts, 1M)
    state = applyPracticeDart(state, T20).state
    state = applyPracticeDart(state, T19).state
    state = applyPracticeDart(state, S20).state
    expect(state.players[0].score).toBe(80)
    expect(state.players[0].totalMarks).toBe(4)

    // Round 2 target = 19
    state = advancePracticeTurn(state)
    state = applyPracticeDart(state, T19).state
    expect(state.players[0].score).toBe(80 + 57)
    expect(state.players[0].totalMarks).toBe(7)
  })

  it('multiplies unique hits in SHOOT OUT and ignores already-hit numbers', () => {
    let state = createPracticeState({
      players: ['Victor'],
      practiceMode: 'shoot_out',
      fatBull: true,
    })

    // 1st hit: S5 (x1 = 5), 2nd hit: S5 again (already hit -> 0), 3rd hit: T20 (x2 = 120)
    state = applyPracticeDart(state, S5).state
    expect(state.players[0].score).toBe(5)
    expect(state.players[0].hitTargets).toEqual([5])

    state = applyPracticeDart(state, S5).state
    expect(state.players[0].score).toBe(5)

    state = applyPracticeDart(state, T20).state
    expect(state.players[0].score).toBe(125)
    expect(state.players[0].hitTargets).toEqual([5, 20])
  })

  it('adds target points and halves score on missed rounds in HALF-IT', () => {
    let state = createPracticeState({
      players: ['Victor'],
      practiceMode: 'half_it',
      fatBull: true,
    })
    expect(state.players[0].score).toBe(40)

    // Round 1 target = 15 -> hits S15 (+15 => 55), then misses twice (survives!)
    state = applyPracticeDart(state, S15).state
    state = applyPracticeDart(state, MISS).state
    const r1 = applyPracticeDart(state, MISS)
    state = r1.state
    expect(r1.effect.busted).toBe(false)
    expect(state.players[0].score).toBe(55)

    // Round 2 target = 16 -> misses all 3 darts -> HALVED (ceil(55/2) = 28)!
    state = advancePracticeTurn(state)
    state = applyPracticeDart(state, S20).state
    state = applyPracticeDart(state, S20).state
    const r2 = applyPracticeDart(state, S20)
    state = r2.state
    expect(r2.effect.busted).toBe(true)
    expect(state.turnHalved).toBe(true)
    expect(state.players[0].score).toBe(28)

    // Round 3 target = ANY DOUBLE -> D10 (+20 => 48)
    state = advancePracticeTurn(state)
    state = applyPracticeDart(state, D10).state
    expect(state.players[0].score).toBe(48)
  })

  it('progresses 1..20 -> BULL and wins immediately in AROUND THE CLOCK', () => {
    let state = createPracticeState({
      players: ['Victor'],
      practiceMode: 'around_the_clock',
      fatBull: true,
    })

    for (let n = 1; n <= 20; n++) {
      state = applyPracticeDart(state, createDartHit(n, 'OUTER_SINGLE')).state
      if (state.waitingForChange) {
        state = advancePracticeTurn(state)
      }
    }
    expect(state.players[0].clockTarget).toBe(25)

    const winRes = applyPracticeDart(state, D_BULL)
    expect(winRes.effect.legWon).toBe(true)
    expect(winRes.state.winnerIndex).toBe(0)
    expect(winRes.state.players[0].score).toBe(21)
  })

  it('enforces DOUBLE ONLY (D1..D20, no Bull) in AROUND THE CLOCK', () => {
    let state = createPracticeState({
      players: ['Victor'],
      practiceMode: 'around_the_clock',
      aroundTheClockVariant: 'double_only',
      fatBull: true,
    })

    expect(getAroundTheClockTotalTargets('double_only')).toBe(20)
    expect(getPracticeRoundTargetLabel(state)).toBe('D1')

    // Single 1 & Triple 1 must be ignored
    state = applyPracticeDart(state, createDartHit(1, 'OUTER_SINGLE')).state
    state = applyPracticeDart(state, createDartHit(1, 'TRIPLE')).state
    expect(state.players[0].clockTarget).toBe(1)
    expect(state.players[0].score).toBe(0)

    // Double 1 advances to D2
    state = applyPracticeDart(state, createDartHit(1, 'DOUBLE')).state
    expect(state.players[0].clockTarget).toBe(2)
    expect(state.players[0].score).toBe(1)
    expect(getPracticeRoundTargetLabel(state)).toBe('D2')
    state = advancePracticeTurn(state)

    for (let n = 2; n <= 19; n++) {
      state = applyPracticeDart(state, createDartHit(n, 'DOUBLE')).state
      if (state.waitingForChange) state = advancePracticeTurn(state)
    }
    expect(state.players[0].clockTarget).toBe(20)
    expect(getPracticeRoundTargetLabel(state)).toBe('D20')

    // Hitting D20 finishes immediately without Bull (20/20)
    const winRes = applyPracticeDart(state, createDartHit(20, 'DOUBLE'))
    expect(winRes.effect.legWon).toBe(true)
    expect(winRes.state.players[0].score).toBe(20)
    expect(winRes.state.players[0].clockTarget).toBe(26)
  })

  it('enforces TRIPLE ONLY (T1..T20, no Bull) in AROUND THE CLOCK', () => {
    let state = createPracticeState({
      players: ['Victor'],
      practiceMode: 'around_the_clock',
      aroundTheClockVariant: 'triple_only',
      fatBull: true,
    })

    expect(getAroundTheClockTotalTargets('triple_only')).toBe(20)
    expect(getPracticeRoundTargetLabel(state)).toBe('T1')

    // Double 1 ignored; Triple 1 advances
    state = applyPracticeDart(state, createDartHit(1, 'DOUBLE')).state
    expect(state.players[0].clockTarget).toBe(1)
    state = applyPracticeDart(state, createDartHit(1, 'TRIPLE')).state
    expect(state.players[0].clockTarget).toBe(2)
    state = applyPracticeDart(state, createDartHit(2, 'TRIPLE')).state
    state = advancePracticeTurn(state)

    for (let n = 3; n <= 19; n++) {
      state = applyPracticeDart(state, createDartHit(n, 'TRIPLE')).state
      if (state.waitingForChange) state = advancePracticeTurn(state)
    }

    const winRes = applyPracticeDart(state, createDartHit(20, 'TRIPLE'))
    expect(winRes.effect.legWon).toBe(true)
    expect(winRes.state.players[0].score).toBe(20)
  })

  it('enforces SINGLE + BULL and DOUBLE + BULL in AROUND THE CLOCK', () => {
    // 1) SINGLE + BULL: rejects Double/Triple, accepts Inner/Outer Single, then finishes on Bull
    let singleState = createPracticeState({
      players: ['Victor'],
      practiceMode: 'around_the_clock',
      aroundTheClockVariant: 'single_bull',
      fatBull: true,
    })
    expect(getPracticeRoundTargetLabel(singleState)).toBe('S1')
    singleState = applyPracticeDart(singleState, createDartHit(1, 'DOUBLE')).state
    singleState = applyPracticeDart(singleState, createDartHit(1, 'TRIPLE')).state
    expect(singleState.players[0].clockTarget).toBe(1)
    singleState = applyPracticeDart(singleState, createDartHit(1, 'INNER_SINGLE')).state
    expect(singleState.players[0].clockTarget).toBe(2)
    singleState = advancePracticeTurn(singleState)

    for (let n = 2; n <= 20; n++) {
      singleState = applyPracticeDart(
        singleState,
        createDartHit(n, 'OUTER_SINGLE'),
      ).state
      if (singleState.waitingForChange) {
        singleState = advancePracticeTurn(singleState)
      }
    }
    expect(singleState.players[0].clockTarget).toBe(25)
    expect(getPracticeRoundTargetLabel(singleState)).toBe('BULL')
    const singleWin = applyPracticeDart(singleState, S_BULL)
    expect(singleWin.effect.legWon).toBe(true)
    expect(singleWin.state.players[0].score).toBe(21)

    // 2) DOUBLE + BULL: D1..D20 then requires Bull to finish (21 targets)
    let doubleBullState = createPracticeState({
      players: ['Victor'],
      practiceMode: 'around_the_clock',
      aroundTheClockVariant: 'double_bull',
      fatBull: true,
    })
    for (let n = 1; n <= 20; n++) {
      doubleBullState = applyPracticeDart(
        doubleBullState,
        createDartHit(n, 'DOUBLE'),
      ).state
      if (doubleBullState.waitingForChange) {
        doubleBullState = advancePracticeTurn(doubleBullState)
      }
    }
    expect(doubleBullState.winnerIndex).toBeNull()
    expect(doubleBullState.players[0].clockTarget).toBe(25)
    const dbWin = applyPracticeDart(doubleBullState, D_BULL)
    expect(dbWin.effect.legWon).toBe(true)
    expect(dbWin.state.players[0].score).toBe(21)
  })
})
