import { describe, expect, it } from 'vitest'
import { createDartHit } from '../board/dartsliveProtocol'
import { getCheckoutSuggestion } from './checkout'
import {
  advanceCricketTurn,
  applyCricketDart,
  createCricketState,
  getCricketMPR,
  isTargetClosedByAll,
} from './cricketEngine'
import {
  advanceMatchTurn,
  applyMatchDart,
  buildLegPlan,
  createMatchState,
  selectDeciderLegGame,
  startNextLeg,
} from './matchEngine'
import type { GameConfig } from './types'
import {
  advanceZeroOneTurn,
  applyZeroOneDart,
  createZeroOneState,
  getZeroOnePPD,
} from './zeroOneEngine'

const T20 = createDartHit(20, 'TRIPLE')
const D20 = createDartHit(20, 'DOUBLE')
const S20 = createDartHit(20, 'OUTER_SINGLE')
const T19 = createDartHit(19, 'TRIPLE')
const T18 = createDartHit(18, 'TRIPLE')
const T17 = createDartHit(17, 'TRIPLE')
const T16 = createDartHit(16, 'TRIPLE')
const T15 = createDartHit(15, 'TRIPLE')
const S1 = createDartHit(1, 'OUTER_SINGLE')
const D1 = createDartHit(1, 'DOUBLE')
const S_BULL = createDartHit(25, 'OUTER_BULL')
const D_BULL = createDartHit(25, 'INNER_BULL')

describe('01 Game Engine', () => {
  it('scores 301, detects Double Out bust, and restores turn start score + PPD', () => {
    let state = createZeroOneState({
      players: ['Alice', 'Bob'],
      startScore: 301,
      inRule: 'open',
      outRule: 'double',
      fatBull: true,
      maxRounds: 15,
    })

    // Turn 1: T20 + T20 + T20 = 180 -> 121 remaining
    state = applyZeroOneDart(state, T20).state
    state = applyZeroOneDart(state, T20).state
    const r3 = applyZeroOneDart(state, T20)
    state = r3.state
    expect(state.players[0].score).toBe(121)
    expect(state.waitingForChange).toBe(true)
    expect(r3.effect.roundAward?.id).toBe('TON_80')

    // Advance to Bob, then back to Alice
    state = advanceZeroOneTurn(state)
    expect(state.currentPlayerIndex).toBe(1)
    state = advanceZeroOneTurn(state)
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.round).toBe(2)

    // Turn 2: Alice hits T20 (61 left), T20 (1 left -> BUST in Double Out!)
    state = applyZeroOneDart(state, T20).state
    expect(state.players[0].score).toBe(61)
    const bustRes = applyZeroOneDart(state, T20)
    state = bustRes.state
    expect(bustRes.effect.busted).toBe(true)
    expect(state.turnBusted).toBe(true)
    expect(state.players[0].score).toBe(121) // Restored to start of turn
    expect(state.players[0].pointsScored).toBe(180) // Turn 2 points reverted
    expect(getZeroOnePPD(state.players[0])).toBeCloseTo(180 / 5, 4)
  })

  it('requires valid Double Out finish and wins on exact double', () => {
    let state = createZeroOneState({
      players: ['Solo'],
      startScore: 301,
      inRule: 'open',
      outRule: 'double',
      fatBull: true,
      maxRounds: 15,
    })

    // Bring down to 40: T20 (241) + T20 (181) + T20 (121) -> next turn T20 (61), S20 (41)? Let's hit 40 cleanly:
    // 301 - 60 - 60 - 60 = 121; next turn: T20 (61), S1 (60), S20 (40)
    state = applyZeroOneDart(state, T20).state
    state = applyZeroOneDart(state, T20).state
    state = applyZeroOneDart(state, T20).state
    state = advanceZeroOneTurn(state)
    state = applyZeroOneDart(state, T20).state
    state = applyZeroOneDart(state, S1).state
    state = applyZeroOneDart(state, S20).state
    state = advanceZeroOneTurn(state)
    expect(state.players[0].score).toBe(40)

    // Hitting D20 finishes!
    const winRes = applyZeroOneDart(state, D20)
    expect(winRes.effect.legWon).toBe(true)
    expect(winRes.state.winnerIndex).toBe(0)
    expect(winRes.state.players[0].score).toBe(0)
  })

  it('enforces Double In before counting points', () => {
    let state = createZeroOneState({
      players: ['Alice'],
      startScore: 301,
      inRule: 'double',
      outRule: 'open',
      fatBull: true,
      maxRounds: 15,
    })

    state = applyZeroOneDart(state, S20).state
    expect(state.players[0].score).toBe(301) // Not entered yet
    expect(state.players[0].hasEntered).toBe(false)

    state = applyZeroOneDart(state, D1).state
    expect(state.players[0].hasEntered).toBe(true)
    expect(state.players[0].score).toBe(299)
  })

  it('computes accurate checkout routes for Double Out and Open Out', () => {
    expect(getCheckoutSuggestion(40, 1, 'double', true)).toEqual(['D20'])
    expect(getCheckoutSuggestion(50, 1, 'double', true)).toEqual(['D-BULL'])
    expect(getCheckoutSuggestion(170, 3, 'double', true)).toEqual([
      'T20',
      'T20',
      'D-BULL',
    ])
    expect(getCheckoutSuggestion(1, 3, 'double', true)).toBeNull()
    expect(getCheckoutSuggestion(150, 3, 'open', true)).toEqual([
      'D-BULL',
      'D-BULL',
      'D-BULL',
    ])
  })
})

describe('Cricket Game Engine', () => {
  it('closes targets, scores overflow in Standard Cricket, and computes MPR', () => {
    let state = createCricketState({
      players: ['Alice', 'Bob'],
      variant: 'standard',
      maxRounds: 20,
    })

    // Alice hits T20 (closes 20), then T20 again (+60 pts since Bob hasn't closed 20), then S-BULL (1 mark)
    state = applyCricketDart(state, T20).state
    expect(state.players[0].marks[20]).toBe(3)
    expect(state.players[0].score).toBe(0)

    state = applyCricketDart(state, T20).state
    expect(state.players[0].score).toBe(60)

    state = applyCricketDart(state, S_BULL).state
    expect(state.players[0].marks[25]).toBe(1)
    expect(state.players[0].totalMarks).toBe(7)
    expect(getCricketMPR(state.players[0])).toBeCloseTo(7, 4)

    // Bob closes 20 with T20 -> now 20 is dead (no more scoring for either player)
    state = advanceCricketTurn(state)
    state = applyCricketDart(state, T20).state
    expect(state.players[1].marks[20]).toBe(3)
    state = applyCricketDart(state, T20).state
    expect(state.players[1].score).toBe(0) // Already closed by Alice
  })

  it('adds points to unclosed opponents in Cut-Throat Cricket and lowest score wins', () => {
    let state = createCricketState({
      players: ['Alice', 'Bob'],
      variant: 'cutthroat',
      maxRounds: 20,
    })

    // Alice closes 20, 19, 18, 17, 16, 15, Bull while giving Bob 60 penalty points on 20
    state = applyCricketDart(state, T20).state
    state = applyCricketDart(state, T20).state // Gives Bob +60!
    expect(state.players[0].score).toBe(0)
    expect(state.players[1].score).toBe(60)
    state = applyCricketDart(state, T19).state
    state = advanceCricketTurn(state)
    state = advanceCricketTurn(state) // Back to Alice

    state = applyCricketDart(state, T18).state
    state = applyCricketDart(state, T17).state
    state = applyCricketDart(state, T16).state
    state = advanceCricketTurn(state)
    state = advanceCricketTurn(state)

    state = applyCricketDart(state, T15).state
    state = applyCricketDart(state, D_BULL).state // 2 marks
    const winRes = applyCricketDart(state, S_BULL) // 3rd bull mark -> Alice has 0 vs Bob 60 -> Wins!
    expect(winRes.effect.legWon).toBe(true)
    expect(winRes.state.winnerIndex).toBe(0)
  })

  it('scores points & marks on already-open targets in Solo Standard Cricket and emits Cricket marks awards', () => {
    let state = createCricketState({
      players: ['SoloPlayer'],
      variant: 'standard',
      maxRounds: 20,
    })

    // Open 20 with T20 -> NOT closed-by-all in solo mode!
    state = applyCricketDart(state, T20).state
    expect(state.players[0].marks[20]).toBe(3)
    expect(state.players[0].score).toBe(0)
    expect(isTargetClosedByAll(state.players, 20)).toBe(false)

    // Hitting 20 again in Solo Standard Cricket MUST add points and effective marks!
    state = applyCricketDart(state, T20).state
    expect(state.players[0].score).toBe(60)
    expect(state.players[0].totalMarks).toBe(6)

    // 3rd dart T19 -> 9 marks total, NOT a 01 High Ton -> roundAward is null so voice speaks "Nine marks"!
    const r1 = applyCricketDart(state, T19)
    state = r1.state
    expect(state.players[0].marks[19]).toBe(3)
    expect(state.players[0].totalMarks).toBe(9)
    expect(r1.effect.roundMarks).toBe(9)
    expect(r1.effect.roundAward).toBeNull()

    // Round 2: 3x T20 in Solo Standard Cricket -> +180 pts, 9 marks, award is THREE_IN_A_BED (not TON_80)
    state = advanceCricketTurn(state)
    state = applyCricketDart(state, T20).state
    state = applyCricketDart(state, T20).state
    const r2 = applyCricketDart(state, T20)
    expect(r2.state.players[0].score).toBe(240)
    expect(r2.effect.roundMarks).toBe(9)
    expect(r2.effect.roundAward?.id).toBe('THREE_IN_A_BED')
  })
})

describe('3 Legs & 5 Legs Match Engine', () => {
  const baseConfig: GameConfig = {
    mode: 'match',
    players: ['P1', 'P2'],
    zeroOneStart: 301,
    inRule: 'open',
    outRule: 'open',
    fatBull: true,
    zeroOneMaxRounds: 15,
    cricketVariant: 'standard',
    cricketMaxRounds: 20,
    matchLength: 3,
    matchFormat: 'medley',
  }

  it('builds official 3-leg and 5-leg Medley plans and respects customLegPlan', () => {
    expect(buildLegPlan(baseConfig).map((l) => l.gameType)).toEqual([
      '01',
      'cricket',
      'choice',
    ])
    expect(
      buildLegPlan({ ...baseConfig, matchLength: 5 }).map((l) => l.gameType),
    ).toEqual(['01', 'cricket', 'cricket', '01', 'choice'])

    const customCfg: GameConfig = {
      ...baseConfig,
      matchLength: 3,
      customLegPlan: ['cricket', '01', 'cricket'],
    }
    expect(buildLegPlan(customCfg).map((l) => l.gameType)).toEqual([
      'cricket',
      '01',
      'cricket',
    ])
    const customMatch = createMatchState(customCfg)
    expect(customMatch.activeLeg?.kind).toBe('cricket')

    const choiceFirst = createMatchState({
      ...baseConfig,
      customLegPlan: ['choice', '01', 'cricket'],
    })
    expect(choiceFirst.activeLeg).toBeNull()
  })

  it('runs a 3-Leg BO3 Medley through decider choice and crowns the winner at 2 legs', () => {
    let match = createMatchState(baseConfig)
    expect(match.legsToWin).toBe(2)
    expect(match.activeLeg?.kind).toBe('01')

    // Leg 1 (301 Open Out): P1 checks out quickly (60+60+60=180, then 60+60+1=121 -> 0!)
    match = applyMatchDart(match, T20).state
    match = applyMatchDart(match, T20).state
    match = applyMatchDart(match, T20).state
    match = advanceMatchTurn(match) // P2 turn
    match = advanceMatchTurn(match) // P1 turn
    match = applyMatchDart(match, T20).state
    match = applyMatchDart(match, T20).state
    const leg1Win = applyMatchDart(match, S1)
    match = leg1Win.state
    expect(leg1Win.effect.legWon).toBe(true)
    expect(leg1Win.effect.matchWon).toBe(false)
    expect(match.legWins).toEqual([1, 0])

    // Leg 2 (Cricket): Starter alternates to P2 (index 1)
    match = startNextLeg(match)
    expect(match.activeLeg?.kind).toBe('cricket')
    expect(match.legStarterIndex).toBe(1)
    expect(match.activeLeg?.currentPlayerIndex).toBe(1)

    // P2 closes all 7 targets to win Leg 2 -> 1-1 tie!
    match = applyMatchDart(match, T20).state
    match = applyMatchDart(match, T19).state
    match = applyMatchDart(match, T18).state
    match = advanceMatchTurn(match) // P1 skips
    match = advanceMatchTurn(match) // P2
    match = applyMatchDart(match, T17).state
    match = applyMatchDart(match, T16).state
    match = applyMatchDart(match, T15).state
    match = advanceMatchTurn(match) // P1 skips
    match = advanceMatchTurn(match) // P2
    match = applyMatchDart(match, D_BULL).state
    const leg2Win = applyMatchDart(match, S_BULL)
    match = leg2Win.state
    expect(leg2Win.effect.legWon).toBe(true)
    expect(match.legWins).toEqual([1, 1])

    // Leg 3 (Choice decider!) -> pauses with activeLeg = null until user picks 01 or Cricket
    match = startNextLeg(match)
    expect(match.activeLeg).toBeNull()
    expect(match.legStarterIndex).toBe(0)

    match = selectDeciderLegGame(match, '01', 0)
    expect(match.activeLeg?.kind).toBe('01')
    expect(match.legStarterIndex).toBe(0)
    expect(match.activeLeg?.currentPlayerIndex).toBe(0)

    // P1 wins Leg 3 -> Champion!
    match = applyMatchDart(match, T20).state
    match = applyMatchDart(match, T20).state
    match = applyMatchDart(match, T20).state
    match = advanceMatchTurn(match)
    match = advanceMatchTurn(match)
    match = applyMatchDart(match, T20).state
    match = applyMatchDart(match, T20).state
    const matchWin = applyMatchDart(match, S1)
    expect(matchWin.effect.matchWon).toBe(true)
    expect(matchWin.state.matchWinnerIndex).toBe(0)
    expect(matchWin.state.legWins).toEqual([2, 1])
  })
})
