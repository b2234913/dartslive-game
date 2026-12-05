import { describe, expect, it } from 'vitest'
import { createDartHit } from '../board/dartsliveProtocol'
import {
  advancePartyTurn,
  applyPartyDart,
  createPartyState,
  PIRATE_MAX_HP,
  replenishWallToD20,
  simulateWallCollapse,
} from './partyEngine'

const S5 = createDartHit(5, 'OUTER_SINGLE')
const T5 = createDartHit(5, 'TRIPLE')
const T3 = createDartHit(3, 'TRIPLE')
const T19 = createDartHit(19, 'TRIPLE')
const T17 = createDartHit(17, 'TRIPLE')
const T20 = createDartHit(20, 'TRIPLE')
const S_BULL = createDartHit(25, 'OUTER_BULL')
const D_BULL = createDartHit(25, 'INNER_BULL')
const MISS = createDartHit(0, 'MISS')

describe('Party Game Engine', () => {
  it('Pirate Ship starts at 300 HP (max 300), has 3 attack + 1 heal sectors, and wins on 0 HP', () => {
    // rng() = 0 -> picks [1, 2, 3] as attackNumbers, 4 as healNumber
    let state = createPartyState({
      partyMode: 'pirate_barrel',
      players: ['Alice', 'Bob'],
      rng: () => 0,
    })
    expect(state.players[0].score).toBe(PIRATE_MAX_HP)
    expect(state.players[1].score).toBe(PIRATE_MAX_HP)
    expect(state.pirateAttackNumbers).toEqual([1, 2, 3])
    expect(state.pirateHealNumber).toBe(4)

    // Alice hits Triple 1 (attack) -> Bob loses 90 (300 -> 210)
    const T1 = createDartHit(1, 'TRIPLE')
    const D4 = createDartHit(4, 'DOUBLE')
    state = applyPartyDart(state, T1).state
    expect(state.players[1].score).toBe(210)

    // Alice hits Triple 2 (attack) -> Bob loses 90 (210 -> 120)
    state = applyPartyDart(state, createDartHit(2, 'TRIPLE')).state
    expect(state.players[1].score).toBe(120)

    // Alice hits Double 4 (heal) -> Alice is already 300, stays capped at 300!
    state = applyPartyDart(state, D4).state
    expect(state.players[0].score).toBe(300)

    // Advance to Bob's turn (rng = 0 -> [1,2,3] attack, 4 heal); Bob heals +40 (120 -> 160)
    state = advancePartyTurn(state, () => 0)
    state = applyPartyDart(state, D4).state
    expect(state.players[1].score).toBe(160)

    // Back to Alice -> Triple 1 (-90 -> 70) + D-BULL (-70 -> 0) sinks Bob!
    state = advancePartyTurn(state, () => 0)
    state = applyPartyDart(state, T1).state
    expect(state.players[1].score).toBe(70)
    const sinkRes = applyPartyDart(state, D_BULL)
    expect(sinkRes.state.players[1].score).toBe(0)
    expect(sinkRes.state.triggeredBoom).toBe(true)
    expect(sinkRes.state.loserIndex).toBe(1)
    expect(sinkRes.state.winnerIndex).toBe(0)
    expect(sinkRes.effect.legWon).toBe(true)
  })

  it('Brick Breaker runs 5 rounds and collapses unsupported upper bricks for bonus points', () => {
    let state = createPartyState({
      partyMode: 'brick_breaker',
      players: ['Alice', 'Bob'],
    })
    expect(state.maxRounds).toBe(5)
    expect(state.bricks.length).toBeGreaterThan(50)

    // Verify initial wall is 100% stable and covers Double 3, Double 20, Double 11, Double 6 with zero empty gaps!
    expect(simulateWallCollapse(state.bricks).collapsedIds).toHaveLength(0)
    expect(state.bricks.some((b) => b.kind === 'steel')).toBe(true)
    expect(state.bricks.some((b) => b.kind === 'bomb')).toBe(true)
    const d3Hit = applyPartyDart(state, createDartHit(3, 'DOUBLE'))
    expect(d3Hit.state.lastSmashedBrickIds.length).toBeGreaterThan(0)
    const d20Hit = applyPartyDart(state, createDartHit(20, 'DOUBLE'))
    expect(d20Hit.state.lastSmashedBrickIds.length).toBeGreaterThan(0)
    const d11Hit = applyPartyDart(state, createDartHit(11, 'DOUBLE'))
    expect(d11Hit.state.lastSmashedBrickIds.length).toBeGreaterThan(0)
    const d6Hit = applyPartyDart(state, createDartHit(6, 'DOUBLE'))
    expect(d6Hit.state.lastSmashedBrickIds.length).toBeGreaterThan(0)

    // Hitting the Skull Bomb Brick area (Triple 11) detonates a chain blast for extra bonus points!
    const bombHit = applyPartyDart(state, createDartHit(11, 'TRIPLE'))
    expect(bombHit.state.triggeredWallBomb).toBe(true)
    expect(bombHit.state.lastSmashedBrickIds.length).toBeGreaterThanOrEqual(4)

    // Test structural collapse physics directly on a fresh wall: removing foundation bricks collapses the entire wall!
    const cutFoundation = state.bricks.map((b) =>
      b.isFoundation ? { ...b, status: 'smashed' as const } : b,
    )
    const collapsed = simulateWallCollapse(cutFoundation)
    expect(collapsed.collapsedIds.length).toBeGreaterThan(30)
    expect(
      collapsed.bricks.filter((b) => b.status === 'intact').length,
    ).toBe(0)

    // Knocking out lower bricks via T3, T19, T17 smashes bricks and triggers structural collapses!
    state = applyPartyDart(state, T3).state
    expect(state.lastSmashedBrickIds.length).toBeGreaterThan(0)
    const scoreAfterT3 = state.players[0].score
    expect(scoreAfterT3).toBeGreaterThan(0)

    state = applyPartyDart(state, T19).state
    state = applyPartyDart(state, T17).state
    expect(state.players[0].score).toBeGreaterThan(scoreAfterT3)
  })

  it('Wall Breaker replenishes layers from the bottom upward whenever top height drops below D20', () => {
    const state = createPartyState({
      partyMode: 'brick_breaker',
      players: ['Alice'],
    })

    // If at least one brick remains in row 0 (D20 height), do NOT replenish yet
    const partialTop = state.bricks.map((b) =>
      b.row === 0 && b.col > 0 ? { ...b, status: 'smashed' as const } : b,
    )
    const noRise = replenishWallToD20(partialTop, 0)
    expect(noRise.riseRows).toBe(0)
    expect(noRise.spawnedIds).toHaveLength(0)

    // Remove row 0 completely (odd shift: riseRows = 1) -> lifts surviving wall up 1 row & grows 1 interlocking bottom row
    const missingRow0 = state.bricks.map((b) =>
      b.row === 0 ? { ...b, status: 'smashed' as const } : b,
    )
    const rise1 = replenishWallToD20(missingRow0, 0)
    expect(rise1.riseRows).toBe(1)
    expect(rise1.nextRiseCount).toBe(1)
    expect(rise1.spawnedIds.length).toBeGreaterThan(0)
    const intactAfterRise1 = rise1.bricks.filter((b) => b.status === 'intact')
    expect(Math.min(...intactAfterRise1.map((b) => b.row))).toBe(0) // back at D20 height!
    expect(simulateWallCollapse(intactAfterRise1).collapsedIds).toHaveLength(0) // 100% stable interlocking masonry!

    // Remove top 3 rows (rows 0, 1, 2) -> lifts surviving wall up 3 rows & grows 3 layers from bottom up to D20
    const missingTop3 = intactAfterRise1.map((b) =>
      b.row <= 2 ? { ...b, status: 'collapsed' as const } : b,
    )
    const rise3 = replenishWallToD20(missingTop3, rise1.nextRiseCount)
    expect(rise3.riseRows).toBe(3)
    expect(rise3.nextRiseCount).toBe(4)
    const intactAfterRise3 = rise3.bricks.filter((b) => b.status === 'intact')
    expect(Math.min(...intactAfterRise3.map((b) => b.row))).toBe(0)
    expect(simulateWallCollapse(intactAfterRise3).collapsedIds).toHaveLength(0)

    // Demolishing the entire wall grows all 9 rows back up to D20 with wallCleared = true
    const emptyWall = state.bricks.map((b) => ({
      ...b,
      status: 'collapsed' as const,
    }))
    const fullRegrow = replenishWallToD20(emptyWall, 4)
    expect(fullRegrow.wallCleared).toBe(true)
    expect(fullRegrow.riseRows).toBe(9)
    const intactFull = fullRegrow.bricks.filter((b) => b.status === 'intact')
    expect(Math.min(...intactFull.map((b) => b.row))).toBe(0)
    expect(simulateWallCollapse(intactFull).collapsedIds).toHaveLength(0)
  })

  it('Territory War claims, defends, and steals opponent tiles by multiplier', () => {
    let state = createPartyState({
      partyMode: 'territory',
      players: ['Alice', 'Bob'],
      rng: () => 0,
    })

    state = applyPartyDart(state, S5).state
    expect(state.territories[5]).toEqual({ ownerIndex: 0, shields: 1 })
    expect(state.players[0].specialCount).toBe(1)

    state = advancePartyTurn(state)
    state = applyPartyDart(state, T5).state
    expect(state.territories[5].ownerIndex).toBe(1)
    expect(state.players[0].specialCount).toBe(0)
    expect(state.players[1].specialCount).toBe(1)
  })

  it('Bomb Panic cools down on BULL, penalizes MISS, and explodes when limit reached', () => {
    let state = createPartyState({
      partyMode: 'bomb_panic',
      players: ['Alice', 'Bob'],
      rng: () => 0,
    })
    expect(state.bombLimit).toBe(220)

    state = applyPartyDart(state, T20).state
    expect(state.bombPressure).toBe(60)

    state = applyPartyDart(state, S_BULL).state
    expect(state.bombPressure).toBe(35)

    state = applyPartyDart(state, MISS).state
    expect(state.bombPressure).toBe(60)

    state = advancePartyTurn(state)
    state = applyPartyDart(state, T20).state
    state = applyPartyDart(state, T20).state
    const boom = applyPartyDart(state, T20)
    expect(boom.state.triggeredBoom).toBe(true)
    expect(boom.state.loserIndex).toBe(1)
    expect(boom.state.winnerIndex).toBe(0)
  })
})
