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
  addUserProfile,
  appendCompletedLegRecords,
  buildAllTimeSummary,
  buildDailySummaries,
  buildLegDetailSnapshot,
  clearAllUserCustomSounds,
  clearUserCustomSoundClip,
  computeUserLiveRating,
  findUserProfileByName,
  getSessionSingleLegRating,
  parseLobbyGameSettings,
  recordPracticeRound,
  setUserCustomSoundClip,
  toLocalDateKey,
  updateUserAvatar,
  updateUserSoundPreset,
  type SessionRecord,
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

    const summaries100 = buildDailySummaries(store.records, 'Shooter', '100')
    const summaries80 = buildDailySummaries(store.records, 'Shooter', '80')
    expect(summaries100).toHaveLength(2)
    // Sorted newest date first
    expect(summaries100[0].dateKey).toBe(toLocalDateKey(day2))
    expect(summaries100[0].avgMPR).toBeCloseTo((21 / 8) * 3, 4)
    // 80% Cricket froze after Round 2 (18/21 closing marks >= 17 -> 18 marks / 6 darts = 9.00 MPR!)
    expect(summaries80[0].avgMPR).toBeCloseTo(9, 4)
    expect(summaries100[0].wins).toBe(1)

    expect(summaries100[1].dateKey).toBe(toLocalDateKey(day1))
    expect(summaries100[1].avgPPD).toBeCloseTo(301 / 6, 4)
    expect(summaries100[1].dailyRating).toBe(18)
    expect(summaries100[1].awardCounts.TON_80).toBe(1)
    expect(summaries100[1].tripleCount).toBe(5)

    // Cricket leg had two 9-count rounds (T20+T19+T18 = 9M, T17+T16+T15 = 9M) and 1 S-BULL + 1 D-BULL
    expect(summaries100[0].sBullCount).toBe(1)
    expect(summaries100[0].dBullCount).toBe(1)
    expect(summaries100[0].cricketCounts[9]).toBe(2)
    expect(summaries100[0].dailyRating).toBe(18)

    const live = computeUserLiveRating(store.records, 'Shooter')
    expect(live.rating).toBe(18)
    expect(live.flight?.code).toBe('SA')
    expect(live.zeroOneGamesCount).toBe(1)
    expect(live.cricketGamesCount).toBe(1)

    // Verify all-time career summary aggregates across both Day 1 & Day 2
    const allTime100 = buildAllTimeSummary(store.records, 'Shooter', '100')
    const allTime80 = buildAllTimeSummary(store.records, 'Shooter', '80')
    expect(allTime100).not.toBeNull()
    expect(allTime100?.dateKey).toBe('ALL')
    expect(allTime100?.totalDarts).toBe(14) // 6 + 8
    expect(allTime100?.totalGames).toBe(2)
    expect(allTime100?.wins).toBe(2)
    expect(allTime100?.sessions).toHaveLength(2)
    expect(allTime100?.awardCounts.TON_80).toBe(1)
    expect(allTime100?.cricketCounts[9]).toBe(2)
    expect(allTime100?.bullCount).toBe(2)
    expect(allTime100?.avgMPR).toBeCloseTo((21 / 8) * 3, 4)
    expect(allTime80?.avgMPR).toBeCloseTo(9, 4)
    expect(buildAllTimeSummary([], 'Shooter')).toBeNull()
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

  it('stores and cleans up per-user avatars and custom sound profiles independently', () => {
    let store: UserRecordsStore = { users: [], records: [] }
    store = addUserProfile(store, 'Alice')
    store = addUserProfile(store, 'Bob')

    const alice = findUserProfileByName(store.users, 'alice')
    const bob = findUserProfileByName(store.users, 'Bob')
    expect(alice).toBeDefined()
    expect(bob).toBeDefined()
    if (!alice || !bob) return

    store = updateUserAvatar(store, alice.id, 'data:image/webp;base64,AAA')
    store = updateUserSoundPreset(store, alice.id, 'pew')
    store = setUserCustomSoundClip(
      store,
      alice.id,
      'd_bull',
      'data:audio/mp3;base64,BBB',
    )
    store = updateUserSoundPreset(store, bob.id, 'cyber')

    const aliceUpdated = findUserProfileByName(store.users, 'Alice')
    const bobUpdated = findUserProfileByName(store.users, 'Bob')
    expect(aliceUpdated?.avatarDataUrl).toBe('data:image/webp;base64,AAA')
    expect(aliceUpdated?.soundConfig?.preset).toBe('pew')
    expect(aliceUpdated?.soundConfig?.customClips?.d_bull).toBe(
      'data:audio/mp3;base64,BBB',
    )
    expect(bobUpdated?.avatarDataUrl).toBeUndefined()
    expect(bobUpdated?.soundConfig?.preset).toBe('cyber')

    // Clearing individual slot keeps preset intact
    store = clearUserCustomSoundClip(store, alice.id, 'd_bull')
    expect(
      findUserProfileByName(store.users, 'Alice')?.soundConfig?.customClips,
    ).toBeUndefined()
    expect(
      findUserProfileByName(store.users, 'Alice')?.soundConfig?.preset,
    ).toBe('pew')

    // Clearing all removes soundConfig cleanly
    store = clearAllUserCustomSounds(store, alice.id)
    store = updateUserAvatar(store, alice.id, undefined)
    expect(findUserProfileByName(store.users, 'Alice')?.soundConfig).toBeUndefined()
    expect(findUserProfileByName(store.users, 'Alice')?.avatarDataUrl).toBeUndefined()
  })

  it('computes distinct 80% vs 100% stats when checkout rounds drag down 01 PPR', () => {
    const MISS = createDartHit(0, 'MISS')
    let store: UserRecordsStore = { users: [], records: [] }
    let zState = createZeroOneState({
      players: ['Shooter'],
      startScore: 301,
      inRule: 'open',
      outRule: 'open',
      fatBull: true,
      maxRounds: 15,
    })

    // Round 1: 180 (remaining 121)
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = advanceZeroOneTurn(zState)

    // Round 2: 120 (remaining 1 <= 60 -> 80% stats FREEZE after Round 2: 300 pts / 6 darts = 150 PPR!)
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, MISS).state
    zState = advanceZeroOneTurn(zState)

    // Round 3: misses 3 checkout darts (remaining 1)
    zState = applyZeroOneDart(zState, MISS).state
    zState = applyZeroOneDart(zState, MISS).state
    zState = applyZeroOneDart(zState, MISS).state
    zState = advanceZeroOneTurn(zState)

    // Round 4: misses 2 darts then checks out with S1 (total 12 darts, 301 pts -> 100% PPR = 75.25!)
    zState = applyZeroOneDart(zState, MISS).state
    zState = applyZeroOneDart(zState, MISS).state
    zState = applyZeroOneDart(zState, S1).state

    store = appendCompletedLegRecords(store, zState, new Date(2026, 11, 6, 20, 0, 0))

    const stats80 = computeUserLiveRating(store.records, 'Shooter', '80')
    const stats100 = computeUserLiveRating(store.records, 'Shooter', '100')

    expect(stats80.zeroOnePPR).toBeCloseTo(150, 2)
    expect(stats100.zeroOnePPR).toBeCloseTo((301 / 12) * 3, 2)
    expect(stats80.rating!).toBeGreaterThan(stats100.rating!)

    // Single-leg rating reflects 80% vs 100% difference cleanly
    const single80 = getSessionSingleLegRating(store.records[0], '80')
    const single100 = getSessionSingleLegRating(store.records[0], '100')
    expect(single80).not.toBeNull()
    expect(single100).not.toBeNull()
    expect(single80!).toBeGreaterThan(single100!)
  })

  it('builds ranked multi-player LegDetailSnapshot with round trajectory and attaches it to SessionRecords', () => {
    let store: UserRecordsStore = { users: [], records: [] }
    let zState = createZeroOneState({
      players: ['Victor', 'Vivian'],
      startScore: 301,
      inRule: 'open',
      outRule: 'open',
      fatBull: true,
      maxRounds: 15,
    })

    // R1 Victor: T20, T20, T20 (180, TON_80 -> 121 remaining)
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = advanceZeroOneTurn(zState)

    // R1 Vivian: S_BULL, S_BULL, S1 (101, LOW_TON -> 200 remaining)
    zState = applyZeroOneDart(zState, S_BULL).state
    zState = applyZeroOneDart(zState, S_BULL).state
    zState = applyZeroOneDart(zState, S1).state
    zState = advanceZeroOneTurn(zState)

    // R2 Victor: T20, T20, S1 (121 -> 0 WIN!)
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, T20).state
    zState = applyZeroOneDart(zState, S1).state

    const snapshot = buildLegDetailSnapshot(zState)
    expect(snapshot.gameTitle).toBe('301')
    expect(snapshot.startScore).toBe(301)
    expect(snapshot.participants).toHaveLength(2)

    // Winner ranked #1, opponent #2
    expect(snapshot.participants[0].name).toBe('Victor')
    expect(snapshot.participants[0].rank).toBe(1)
    expect(snapshot.participants[0].won).toBe(true)
    expect(snapshot.participants[0].finalScore).toBe(0)
    expect(snapshot.participants[0].ppr).toBeCloseTo((301 / 6) * 3, 2)
    expect(snapshot.participants[0].rating100).not.toBeNull()
    expect(snapshot.participants[0].rounds).toHaveLength(2)
    expect(snapshot.participants[0].rounds[0].pointsDelta).toBe(180)
    expect(snapshot.participants[0].rounds[0].scoreAfter).toBe(121)
    expect(snapshot.participants[0].rounds[0].awardId).toBe('TON_80')
    expect(snapshot.participants[0].rounds[1].pointsDelta).toBe(121)
    expect(snapshot.participants[0].rounds[1].scoreAfter).toBe(0)

    expect(snapshot.participants[1].name).toBe('Vivian')
    expect(snapshot.participants[1].rank).toBe(2)
    expect(snapshot.participants[1].won).toBe(false)
    expect(snapshot.participants[1].finalScore).toBe(200)
    expect(snapshot.participants[1].rounds).toHaveLength(1)
    expect(snapshot.participants[1].rounds[0].scoreAfter).toBe(200)

    // Saved SessionRecords both carry legDetail
    store = appendCompletedLegRecords(store, zState, new Date(2026, 11, 20, 22, 0, 0))
    expect(store.records).toHaveLength(2)
    expect(store.records[0].legDetail?.participants).toHaveLength(2)
    expect(store.records[1].legDetail?.participants).toHaveLength(2)
  })

  it('computes single-leg Cricket MPR & rating and returns null for non-rated count_up', () => {
    let cState = createCricketState({
      players: ['Victor'],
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

    const snap = buildLegDetailSnapshot(cState)
    expect(snap.participants[0].mpr).toBeCloseTo((21 / 8) * 3, 2)
    expect(snap.participants[0].rating100).not.toBeNull()
    expect(snap.participants[0].rating80).not.toBeNull()
    expect(snap.participants[0].rounds).toHaveLength(3)
    expect(snap.participants[0].rounds[0].marksDelta).toBe(9)

    const nonRated: SessionRecord = {
      id: 'rec-cu',
      userName: 'Victor',
      dateKey: '2026-12-20',
      timestamp: Date.now(),
      kind: 'count_up',
      dartsThrown: 24,
      pointsScored: 600,
      bullCount: 6,
      tripleCount: 2,
      cricketMarks: 0,
      awards: [],
    }
    expect(getSessionSingleLegRating(nonRated, '80')).toBeNull()
    expect(getSessionSingleLegRating(nonRated, '100')).toBeNull()
  })

  it('computes rolling Live Stats using arithmetic mean of per-game stats & official 100% table', () => {
    // Two 01 games with different dart counts:
    // Game 1: 9 darts, PPR = 90.0 (PPD = 30.0)
    // Game 2: 27 darts, PPR = 60.0 (PPD = 20.0)
    // Official per-game mean PPR = (90 + 60) / 2 = 75.0 (PPD = 25.00)
    // (Total-darts weighted would have been 67.5 PPR = 22.50 PPD)
    const records: SessionRecord[] = [
      {
        id: 'g1',
        userName: 'Victor',
        dateKey: '2026-12-20',
        timestamp: 1000,
        kind: '501',
        won: true,
        dartsThrown: 9,
        pointsScored: 270,
        cricketMarks: 0,
        ppd: 30,
        ppr: 90,
        ppd80: 30,
        ppr80: 90,
        bullCount: 0,
        tripleCount: 0,
        awards: [],
      },
      {
        id: 'g2',
        userName: 'Victor',
        dateKey: '2026-12-20',
        timestamp: 2000,
        kind: '501',
        won: true,
        dartsThrown: 27,
        pointsScored: 540,
        cricketMarks: 0,
        ppd: 20,
        ppr: 60,
        ppd80: 20,
        ppr80: 60,
        bullCount: 0,
        tripleCount: 0,
        awards: [],
      },
    ]

    const live80 = computeUserLiveRating(records, 'Victor', '80')
    const live100 = computeUserLiveRating(records, 'Victor', '100')

    expect(live80.zeroOnePPR).toBeCloseTo(75, 4)
    expect(live80.zeroOnePPD).toBeCloseTo(25, 4)
    // 75 PPR on 80% table -> Rt 9.00
    expect(live80.rating).toBe(9)

    // 75 PPR (= 25.00 PPD) on official 100% table -> Rt 10.00!
    expect(live100.zeroOnePPD).toBeCloseTo(25, 4)
    expect(live100.rating).toBe(10)
  })

  it('validates and preserves last-played lobby game settings (e.g. 501 Master Out, Cricket, Practice, Party)', () => {
    const parsed = parseLobbyGameSettings({
      mode: '01',
      zeroOneStart: 501,
      inRule: 'open',
      outRule: 'master',
      fatBull: false,
      zeroOneMaxRounds: 20,
      cricketVariant: 'cutthroat',
      cricketMaxRounds: 15,
      matchLength: 5,
      matchFormat: 'medley',
      customLegPlan: ['01', 'cricket', '01', 'cricket', 'choice'],
      practiceMode: 'around_the_clock',
      aroundTheClockVariant: 'double_only',
      partyMode: 'brick_breaker',
    })

    expect(parsed).toEqual({
      mode: '01',
      zeroOneStart: 501,
      inRule: 'open',
      outRule: 'master',
      fatBull: false,
      zeroOneMaxRounds: 20,
      cricketVariant: 'cutthroat',
      cricketMaxRounds: 15,
      matchLength: 5,
      matchFormat: 'medley',
      customLegPlan: ['01', 'cricket', '01', 'cricket', 'choice'],
      practiceMode: 'around_the_clock',
      aroundTheClockVariant: 'double_only',
      partyMode: 'brick_breaker',
    })

    // Ignores invalid / corrupted fields gracefully
    const sanitized = parseLobbyGameSettings({
      mode: 'invalid_mode',
      zeroOneStart: 999,
      outRule: 'master',
      customLegPlan: ['01', 'invalid'],
    })
    expect(sanitized).toEqual({ outRule: 'master' })
    expect(parseLobbyGameSettings(null)).toBeNull()
  })
})
