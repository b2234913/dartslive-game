import { describe, expect, it } from 'vitest'
import { createDartHit } from '../board/dartsliveProtocol'
import {
  advanceCricketTurn,
  applyCricketDart,
  createCricketState,
} from '../game/cricketEngine'
import {
  advanceZeroOneTurn,
  applyZeroOneDart,
  createZeroOneState,
} from '../game/zeroOneEngine'
import {
  appendCompletedLegRecords,
  buildDailySummaries,
  computeUserLiveRating,
  recordPracticeRound,
  toLocalDateKey,
  type UserRecordsStore,
} from './userRecords'

const T20 = createDartHit(20, 'TRIPLE')
const S1 = createDartHit(1, 'OUTER_SINGLE')
const S_BULL = createDartHit(25, 'OUTER_BULL')
const D_BULL = createDartHit(25, 'INNER_BULL')
const T19 = createDartHit(19, 'TRIPLE')
const T18 = createDartHit(18, 'TRIPLE')
const T17 = createDartHit(17, 'TRIPLE')
const T16 = createDartHit(16, 'TRIPLE')
const T15 = createDartHit(15, 'TRIPLE')

describe('User Profiles & Daily Practice Records', () => {
  it('merges multiple free-practice rounds on the same day into one daily practice entry', () => {
    let store: UserRecordsStore = { users: [], records: [] }
    const day1 = new Date(2026, 11, 5, 20, 0, 0)

    store = recordPracticeRound(store, {
      userName: 'Shooter',
      darts: [T20, T20, T20],
      fatBull: true,
      awardId: 'TON_80',
      now: day1,
    })
    store = recordPracticeRound(store, {
      userName: 'Shooter',
      darts: [S_BULL, D_BULL, S_BULL],
      fatBull: true,
      awardId: 'HAT_TRICK',
      now: new Date(2026, 11, 5, 20, 5, 0),
    })

    expect(store.users).toHaveLength(1)
    expect(store.users[0].name).toBe('Shooter')
    expect(store.records).toHaveLength(1)
    expect(store.records[0].dartsThrown).toBe(6)
    expect(store.records[0].pointsScored).toBe(330)
    expect(store.records[0].bullCount).toBe(3)
    expect(store.records[0].tripleCount).toBe(3)
    expect(store.records[0].awards).toEqual(['TON_80', 'HAT_TRICK'])
  })

  it('records completed 01 and Cricket legs and builds accurate daily summaries', () => {
    let store: UserRecordsStore = { users: [], records: [] }
    const day1 = new Date(2026, 11, 5, 21, 0, 0)
    const day2 = new Date(2026, 11, 6, 19, 0, 0)

    // Complete a 301 Open Out game (6 darts: 180 + 121 = 301)
    let zState = createZeroOneState({
      players: ['Shooter'],
      startScore: 301,
      inRule: 'open',
      outRule: 'open',
      fatBull: true,
      maxRounds: 15,
    })
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = advanceZeroOneTurn(zState)
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, S1).state

    store = appendCompletedLegRecords(store, zState, day1)

    // Complete a solo Cricket game on Day 2 (8 darts, 21 marks -> MPR = 7.875)
    let cState = createCricketState({
      players: ['Shooter'],
      variant: 'standard',
      maxRounds: 20,
    })
    cState = applyCricketDart(cState, T20).state
    cState = applyCricketDart(cState, T19).state
    cState = applyCricketDart(cState, T18).state
    cState = advanceCricketTurn(cState)
    cState = applyCricketDart(cState, T17).state
    cState = applyCricketDart(cState, T16).state
    cState = applyCricketDart(cState, T15).state
    cState = advanceCricketTurn(cState)
    cState = applyCricketDart(cState, D_BULL).state
    cState = applyCricketDart(cState, S_BULL).state

    store = appendCompletedLegRecords(store, cState, day2)

    const summaries = buildDailySummaries(store.records, 'Shooter')
    expect(summaries).toHaveLength(2)
    // Sorted newest date first
    expect(summaries[0].dateKey).toBe(toLocalDateKey(day2))
    expect(summaries[0].avgMPR).toBeCloseTo((21 / 8) * 3, 4)
    expect(summaries[0].wins).toBe(1)

    expect(summaries[1].dateKey).toBe(toLocalDateKey(day1))
    expect(summaries[1].avgPPD).toBeCloseTo(301 / 6, 4)
    expect(summaries[1].dailyRating).toBe(18)
    expect(summaries[1].awardCounts.TON_80).toBe(1)
    expect(summaries[1].tripleCount).toBe(5)

    // Cricket leg had two 9-count rounds (T20+T19+T18 = 9M, T17+T16+T15 = 9M) and 1 S-BULL + 1 D-BULL
    expect(summaries[0].sBullCount).toBe(1)
    expect(summaries[0].dBullCount).toBe(1)
    expect(summaries[0].cricketCounts[9]).toBe(2)
    expect(summaries[0].dailyRating).toBe(18)

    const live = computeUserLiveRating(store.records, 'Shooter')
    expect(live.rating).toBe(18)
    expect(live.flight?.code).toBe('SA')
    expect(live.zeroOneGamesCount).toBe(1)
    expect(live.cricketGamesCount).toBe(1)
  })

  it('skips saving records and users for tmp (untracked) players', () => {
    let store: UserRecordsStore = { users: [], records: [] }
    let zState = createZeroOneState({
      players: ['Shooter', 'Player 2'],
      startScore: 301,
      inRule: 'open',
      outRule: 'open',
      fatBull: true,
      maxRounds: 15,
    })

    // Shooter wins quickly in 2 turns while Player 2 is tmp (tracked = false)
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = advanceZeroOneTurn(zState) // P2
    zState = advanceZeroOneTurn(zState) // Back to Shooter
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, S1).state

    store = appendCompletedLegRecords(store, zState, new Date(), [true, false])
    expect(store.records).toHaveLength(1)
    expect(store.records[0].userName).toBe('Shooter')
    expect(store.users.map((u) => u.name)).toEqual(['Shooter'])
  })
})
