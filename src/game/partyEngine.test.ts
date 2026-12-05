import { describe, expect, it } from 'vitest'
import { createDartHit } from '../board/dartsliveProtocol'
import {
  advancePartyTurn,
  applyPartyDart,
  createPartyState,
} from './partyEngine'

const S1 = createDartHit(1, 'OUTER_SINGLE')
const S5 = createDartHit(5, 'OUTER_SINGLE')
const T5 = createDartHit(5, 'TRIPLE')
const T20 = createDartHit(20, 'TRIPLE')
const S_BULL = createDartHit(25, 'OUTER_BULL')
const D_BULL = createDartHit(25, 'INNER_BULL')
const MISS = createDartHit(0, 'MISS')

describe('Party Game Engine', () => {
  it('Pirate Barrel pops when secret bomb number is hit and awards survivor in 2P', () => {
    // rng() = 0.0 -> bombNumber = 1
    let state = createPartyState({
      partyMode: 'pirate_barrel',
      players: ['Alice', 'Bob'],
      rng: () => 0,
    })
    expect(state.pirateBombNumber).toBe(1)

    // Alice stabs #5 safely
    state = applyPartyDart(state, S5).state
    expect(state.pirateStabbed).toContain(5)
    expect(state.players[0].score).toBe(100)
    expect(state.winnerIndex).toBeNull()

    // Alice hits #1 (the secret bomb!) -> BOOM! Bob wins
    const boomRes = applyPartyDart(state, S1)
    expect(boomRes.state.triggeredBoom).toBe(true)
    expect(boomRes.state.loserIndex).toBe(0)
    expect(boomRes.state.winnerIndex).toBe(1)
    expect(boomRes.effect.legWon).toBe(true)
  })

  it('Brick Breaker reduces HP by multiplier, awards break bonus, and supports BULL laser', () => {
    let state = createPartyState({
      partyMode: 'brick_breaker',
      players: ['Alice'],
      rng: () => 0,
    })
    expect(state.brickHp[5]).toBe(3)

    // Triple 5 smashes brick #5 in one dart (3*50 + 200 = 350)
    const smash = applyPartyDart(state, T5)
    expect(smash.state.brickHp[5]).toBe(0)
    expect(smash.state.players[0].score).toBe(350)
    expect(smash.state.players[0].specialCount).toBe(1)
    expect(smash.state.triggeredSmash).toBe(true)

    // D-BULL blasts 3 remaining bricks for 2 HP each (6*50 = 300)
    const laser = applyPartyDart(smash.state, D_BULL, () => 0)
    expect(laser.state.lastHitBricks).toHaveLength(3)
    expect(laser.state.players[0].score).toBe(650)
  })

  it('Territory War claims, defends, and steals opponent tiles by multiplier', () => {
    let state = createPartyState({
      partyMode: 'territory',
      players: ['Alice', 'Bob'],
      rng: () => 0,
    })

    // Alice claims #5 with Single (1 shield)
    state = applyPartyDart(state, S5).state
    expect(state.territories[5]).toEqual({ ownerIndex: 0, shields: 1 })
    expect(state.players[0].specialCount).toBe(1)

    // Switch to Bob -> Bob hits Triple 5 (3 >= 1) and steals #5!
    state = advancePartyTurn(state)
    state = applyPartyDart(state, T5).state
    expect(state.territories[5].ownerIndex).toBe(1)
    expect(state.players[0].specialCount).toBe(0)
    expect(state.players[1].specialCount).toBe(1)
  })

  it('Bomb Panic cools down on BULL, penalizes MISS, and explodes when limit reached', () => {
    // rng = 0 -> bombLimit = 220
    let state = createPartyState({
      partyMode: 'bomb_panic',
      players: ['Alice', 'Bob'],
      rng: () => 0,
    })
    expect(state.bombLimit).toBe(220)

    state = applyPartyDart(state, T20).state // +60
    expect(state.bombPressure).toBe(60)

    state = applyPartyDart(state, S_BULL).state // -25 cool down -> 35
    expect(state.bombPressure).toBe(35)

    state = applyPartyDart(state, MISS).state // +25 penalty -> 60
    expect(state.bombPressure).toBe(60)

    // Switch to Bob who pushes bomb past 220 with T20 x 3 = 180 -> 240 >= 220!
    state = advancePartyTurn(state)
    state = applyPartyDart(state, T20).state // 120
    state = applyPartyDart(state, T20).state // 180
    const boom = applyPartyDart(state, T20) // 240 -> BOOM!
    expect(boom.state.triggeredBoom).toBe(true)
    expect(boom.state.loserIndex).toBe(1)
    expect(boom.state.winnerIndex).toBe(0) // Alice survives and wins!
  })
})
