import { getHitScore, type DartHit } from '../board/types'
import type { AwardId } from '../game/awards'
import {
  calculateDartsliveRating,
  getFlightFromRating,
  type FlightInfo,
} from '../game/rating'
import type { ActiveLegState } from '../game/types'
import type { SoundPreset, SoundSlot } from '../utils/sound'

export type SessionKind =
  | '301'
  | '501'
  | '701'
  | 'cricket'
  | 'count_up'
  | 'cricket_count_up'
  | 'shoot_out'
  | 'half_it'
  | 'around_the_clock'
  | 'practice'

export type CricketMarkCountKey = 5 | 6 | 7 | 8 | 9
export type CricketCountMap = Partial<Record<CricketMarkCountKey, number>>

export interface UserSoundConfig {
  /** null / undefined = inherit global sound preset & global custom clips */
  preset?: SoundPreset | null
  /** Per-user custom audio data URLs overriding individual sound slots */
  customClips?: Partial<Record<SoundSlot, string>>
}

export interface UserProfile {
  id: string
  name: string
  createdAt: number
  /** Compressed square avatar data URL (160x160 WebP / JPEG) */
  avatarDataUrl?: string
  /** Optional per-user sound profile (preset + custom SFX clips) */
  soundConfig?: UserSoundConfig
}

export interface SessionRecord {
  id: string
  /** Local calendar date YYYY-MM-DD */
  dateKey: string
  timestamp: number
  userName: string
  kind: SessionKind
  won?: boolean
  dartsThrown: number
  /** Points scored (01 & practice) */
  pointsScored: number
  /** Effective Cricket marks */
  cricketMarks: number
  ppd?: number
  ppr?: number
  mpr?: number
  bullCount: number
  /** Outer Bull hits */
  sBullCount?: number
  /** Inner Bull hits */
  dBullCount?: number
  tripleCount: number
  awards: AwardId[]
  /** Cricket 5/6/7/8/9-count rounds */
  cricketCounts?: CricketCountMap
}

export interface DailySummary {
  dateKey: string
  totalDarts: number
  totalGames: number
  wins: number
  zeroOneDarts: number
  zeroOnePoints: number
  avgPPD: number | null
  avgPPR: number | null
  cricketDarts: number
  cricketMarks: number
  avgMPR: number | null
  practiceDarts: number
  practicePoints: number
  practicePPR: number | null
  /** Official DARTSLIVE daily rating computed from that day's 01 PPR & Cricket MPR */
  dailyRating: number | null
  sBullCount: number
  dBullCount: number
  bullCount: number
  tripleCount: number
  awardCounts: Partial<Record<AwardId, number>>
  cricketCounts: Record<CricketMarkCountKey, number>
  sessions: SessionRecord[]
}

export interface UserLiveRatingStats {
  userName: string
  rating: number | null
  flight: FlightInfo | null
  /** Rolling last 30 games 01 3-dart average (PPR) */
  zeroOnePPR: number | null
  /** Rolling last 30 games Cricket MPR */
  cricketMPR: number | null
  /** Rolling last 30 COUNT-UP average score (just like DARTSLIVE green COUNT-UP stat) */
  countUpAvg: number | null
  countUpGamesCount: number
  /** Rolling Practice 3-dart average */
  practicePPR: number | null
  zeroOneGamesCount: number
  cricketGamesCount: number
  totalDarts: number
}

export interface UserRecordsStore {
  users: UserProfile[]
  records: SessionRecord[]
}

export interface LobbyPlayerSlot {
  name: string
  tracked: boolean
}

const STORAGE_KEY = 'dartslive_user_records_v1'
const LAST_PLAYERS_STORAGE_KEY = 'dartslive_last_lobby_players_v1'
const ROLLING_WINDOW = 30

export function loadLastLobbyPlayers(): LobbyPlayerSlot[] | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LAST_PLAYERS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed) || parsed.length === 0) return null
    const valid = parsed.filter(
      (item): item is LobbyPlayerSlot =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as LobbyPlayerSlot).name === 'string' &&
        typeof (item as LobbyPlayerSlot).tracked === 'boolean',
    )
    return valid.length > 0 ? valid.slice(0, 4) : null
  } catch {
    return null
  }
}

export function saveLastLobbyPlayers(slots: LobbyPlayerSlot[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      LAST_PLAYERS_STORAGE_KEY,
      JSON.stringify(slots.slice(0, 4)),
    )
  } catch {
    // Ignore storage quota error
  }
}

export function toLocalDateKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function loadRecordsStore(): UserRecordsStore {
  if (typeof window === 'undefined') {
    return { users: [], records: [] }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserRecordsStore>
      const users = Array.isArray(parsed.users) ? parsed.users : []
      const records = Array.isArray(parsed.records) ? parsed.records : []
      return { users, records }
    }
  } catch {
    // Fallback to clean store
  }
  return {
    users: [],
    records: [],
  }
}

export function trySaveRecordsStore(store: UserRecordsStore): boolean {
  if (typeof window === 'undefined') return true
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

export function saveRecordsStore(store: UserRecordsStore): void {
  trySaveRecordsStore(store)
}

export function findUserProfileByName(
  users: UserProfile[],
  rawName: string,
): UserProfile | undefined {
  const lower = rawName.trim().toLowerCase()
  if (!lower) return undefined
  return users.find((u) => u.name.toLowerCase() === lower)
}

export function ensureUserInStore(
  store: UserRecordsStore,
  rawName: string,
): UserRecordsStore {
  const name = rawName.trim()
  if (!name) return store
  if (store.users.some((u) => u.name.toLowerCase() === name.toLowerCase())) {
    return store
  }
  return {
    ...store,
    users: [...store.users, { id: makeId('usr'), name, createdAt: Date.now() }],
  }
}

export function addUserProfile(
  store: UserRecordsStore,
  rawName: string,
): UserRecordsStore {
  return ensureUserInStore(store, rawName)
}

export function deleteUserProfile(
  store: UserRecordsStore,
  userId: string,
): UserRecordsStore {
  return {
    ...store,
    users: store.users.filter((u) => u.id !== userId),
  }
}

export function renameUserProfile(
  store: UserRecordsStore,
  userId: string,
  rawNewName: string,
): UserRecordsStore {
  const newName = rawNewName.trim()
  if (!newName) return store

  const target = store.users.find((u) => u.id === userId)
  if (!target) return store

  // Prevent duplicate names (case-insensitive)
  if (
    store.users.some(
      (u) => u.id !== userId && u.name.toLowerCase() === newName.toLowerCase(),
    )
  ) {
    return store
  }

  const oldNameLower = target.name.toLowerCase()
  return {
    users: store.users.map((u) =>
      u.id === userId ? { ...u, name: newName } : u,
    ),
    records: store.records.map((r) =>
      r.userName.toLowerCase() === oldNameLower
        ? { ...r, userName: newName }
        : r,
    ),
  }
}

export function deleteSessionRecord(
  store: UserRecordsStore,
  recordId: string,
): UserRecordsStore {
  return {
    ...store,
    records: store.records.filter((r) => r.id !== recordId),
  }
}

export function updateUserAvatar(
  store: UserRecordsStore,
  userId: string,
  avatarDataUrl: string | undefined,
): UserRecordsStore {
  return {
    ...store,
    users: store.users.map((u) => {
      if (u.id !== userId) return u
      if (!avatarDataUrl) {
        const next = { ...u }
        delete next.avatarDataUrl
        return next
      }
      return { ...u, avatarDataUrl }
    }),
  }
}

export function updateUserSoundPreset(
  store: UserRecordsStore,
  userId: string,
  preset: SoundPreset | null,
): UserRecordsStore {
  return {
    ...store,
    users: store.users.map((u) => {
      if (u.id !== userId) return u
      const prevClips = u.soundConfig?.customClips
      const hasClips = prevClips && Object.keys(prevClips).length > 0
      if (!preset && !hasClips) {
        const next = { ...u }
        delete next.soundConfig
        return next
      }
      return {
        ...u,
        soundConfig: {
          ...u.soundConfig,
          preset,
        },
      }
    }),
  }
}

export function setUserCustomSoundClip(
  store: UserRecordsStore,
  userId: string,
  slot: SoundSlot,
  dataUrl: string,
): UserRecordsStore {
  return {
    ...store,
    users: store.users.map((u) => {
      if (u.id !== userId) return u
      return {
        ...u,
        soundConfig: {
          ...u.soundConfig,
          customClips: {
            ...u.soundConfig?.customClips,
            [slot]: dataUrl,
          },
        },
      }
    }),
  }
}

export function clearUserCustomSoundClip(
  store: UserRecordsStore,
  userId: string,
  slot: SoundSlot,
): UserRecordsStore {
  return {
    ...store,
    users: store.users.map((u) => {
      if (u.id !== userId) return u
      const nextClips = { ...u.soundConfig?.customClips }
      delete nextClips[slot]
      const hasClips = Object.keys(nextClips).length > 0
      const hasPreset = Boolean(u.soundConfig?.preset)
      if (!hasClips && !hasPreset) {
        const next = { ...u }
        delete next.soundConfig
        return next
      }
      return {
        ...u,
        soundConfig: {
          ...u.soundConfig,
          customClips: hasClips ? nextClips : undefined,
        },
      }
    }),
  }
}

export function clearAllUserCustomSounds(
  store: UserRecordsStore,
  userId: string,
): UserRecordsStore {
  return {
    ...store,
    users: store.users.map((u) => {
      if (u.id !== userId) return u
      const next = { ...u }
      delete next.soundConfig
      return next
    }),
  }
}

function countHitsStats(darts: DartHit[]): {
  sBullCount: number
  dBullCount: number
  bullCount: number
  tripleCount: number
} {
  let sBullCount = 0
  let dBullCount = 0
  let tripleCount = 0
  for (const d of darts) {
    if (d.ring === 'OUTER_BULL') sBullCount += 1
    if (d.ring === 'INNER_BULL') dBullCount += 1
    if (d.ring === 'TRIPLE') tripleCount += 1
  }
  return {
    sBullCount,
    dBullCount,
    bullCount: sBullCount + dBullCount,
    tripleCount,
  }
}

/**
 * Extracts per-player SessionRecords from a completed 01 or Cricket leg.
 */
export function buildRecordsFromCompletedLeg(
  leg: ActiveLegState,
  now = new Date(),
  playerTracked?: boolean[],
): SessionRecord[] {
  if (leg.winnerIndex === null || leg.kind === 'party') return []
  const dateKey = toLocalDateKey(now)
  const timestamp = now.getTime()
  const isTracked = (idx: number) => playerTracked?.[idx] !== false

  if (leg.kind === '01') {
    return leg.players
      .map((player, pIdx) => {
        if (!isTracked(pIdx)) return null
        const playerHistory = leg.history.filter((h) => h.playerIndex === pIdx)
        const allDarts = playerHistory.flatMap((h) => h.darts)
        const { sBullCount, dBullCount, bullCount, tripleCount } =
          countHitsStats(allDarts)
        const awards = playerHistory
          .map((h) => h.award?.id)
          .filter((id): id is AwardId => Boolean(id))

        const ppd =
          player.dartsThrown > 0 ? player.pointsScored / player.dartsThrown : 0
        return {
          id: makeId('rec'),
          dateKey,
          timestamp,
          userName: player.name,
          kind: String(leg.startScore) as '301' | '501' | '701',
          won: leg.winnerIndex === pIdx,
          dartsThrown: player.dartsThrown,
          pointsScored: player.pointsScored,
          cricketMarks: 0,
          ppd,
          ppr: ppd * 3,
          sBullCount,
          dBullCount,
          bullCount,
          tripleCount,
          awards,
        } satisfies SessionRecord
      })
      .filter((r) => r !== null)
  }

  if (leg.kind === 'practice') {
    return leg.players
      .map((player, pIdx) => {
        if (!isTracked(pIdx)) return null
        const playerHistory = leg.history.filter((h) => h.playerIndex === pIdx)
        const allDarts = playerHistory.flatMap((h) => h.darts)
        const { sBullCount, dBullCount, bullCount, tripleCount } =
          countHitsStats(allDarts)
        const awards = playerHistory
          .map((h) => h.award?.id)
          .filter((id): id is AwardId => Boolean(id))

        const cricketCounts: CricketCountMap = {}
        if (leg.practiceMode === 'cricket_count_up') {
          for (const turn of playerHistory) {
            const m = turn.marksDelta
            if (m >= 5 && m <= 9) {
              const key = m as CricketMarkCountKey
              cricketCounts[key] = (cricketCounts[key] ?? 0) + 1
            }
          }
        }

        const ppd =
          player.dartsThrown > 0 ? player.score / player.dartsThrown : 0
        const mpr =
          leg.practiceMode === 'cricket_count_up' && player.dartsThrown > 0
            ? (player.totalMarks / player.dartsThrown) * 3
            : undefined

        return {
          id: makeId('rec'),
          dateKey,
          timestamp,
          userName: player.name,
          kind: leg.practiceMode,
          won: leg.players.length > 1 ? leg.winnerIndex === pIdx : undefined,
          dartsThrown: player.dartsThrown,
          pointsScored: player.score,
          cricketMarks: player.totalMarks,
          ppd,
          ppr: ppd * 3,
          mpr,
          sBullCount,
          dBullCount,
          bullCount,
          tripleCount,
          awards,
          cricketCounts:
            leg.practiceMode === 'cricket_count_up' ? cricketCounts : undefined,
        } satisfies SessionRecord
      })
      .filter((r) => r !== null)
  }

  return leg.players
    .map((player, pIdx) => {
      if (!isTracked(pIdx)) return null
      const playerHistory = leg.history.filter((h) => h.playerIndex === pIdx)
      const allDarts = playerHistory.flatMap((h) => h.darts)
      const { sBullCount, dBullCount, bullCount, tripleCount } =
        countHitsStats(allDarts)
      const awards = playerHistory
        .map((h) => h.award?.id)
        .filter((id): id is AwardId => Boolean(id))

      const cricketCounts: CricketCountMap = {}
      for (const turn of playerHistory) {
        const m = turn.marksDelta
        if (m >= 5 && m <= 9) {
          const key = m as CricketMarkCountKey
          cricketCounts[key] = (cricketCounts[key] ?? 0) + 1
        }
      }

      const mpr =
        player.dartsThrown > 0 ? (player.totalMarks / player.dartsThrown) * 3 : 0
      return {
        id: makeId('rec'),
        dateKey,
        timestamp,
        userName: player.name,
        kind: 'cricket',
        won: leg.winnerIndex === pIdx,
        dartsThrown: player.dartsThrown,
        pointsScored: player.score,
        cricketMarks: player.totalMarks,
        mpr,
        sBullCount,
        dBullCount,
        bullCount,
        tripleCount,
        awards,
        cricketCounts,
      } satisfies SessionRecord
    })
    .filter((r) => r !== null)
}

/**
 * Merges a completed 3-dart free-practice round into today's practice entry
 * for the given user.
 */
export function recordPracticeRound(
  store: UserRecordsStore,
  options: {
    userName: string
    darts: DartHit[]
    fatBull: boolean
    awardId?: AwardId | null
    now?: Date
  },
): UserRecordsStore {
  const name = options.userName.trim() || 'Player 1'
  const now = options.now ?? new Date()
  const dateKey = toLocalDateKey(now)
  const timestamp = now.getTime()

  const points = options.darts.reduce(
    (sum, d) => sum + getHitScore(d, options.fatBull),
    0,
  )
  const { sBullCount, dBullCount, bullCount, tripleCount } = countHitsStats(
    options.darts,
  )
  const awards: AwardId[] = options.awardId ? [options.awardId] : []

  const ensured = ensureUserInStore(store, name)
  const existingIdx = ensured.records.findIndex(
    (r) =>
      r.kind === 'practice' &&
      r.dateKey === dateKey &&
      r.userName.toLowerCase() === name.toLowerCase(),
  )

  if (existingIdx >= 0) {
    const existing = ensured.records[existingIdx]
    const totalDarts = existing.dartsThrown + options.darts.length
    const totalPoints = existing.pointsScored + points
    const ppd = totalDarts > 0 ? totalPoints / totalDarts : 0
    const prevSBull = existing.sBullCount ?? existing.bullCount
    const prevDBull = existing.dBullCount ?? 0
    const updated: SessionRecord = {
      ...existing,
      timestamp,
      dartsThrown: totalDarts,
      pointsScored: totalPoints,
      ppd,
      ppr: ppd * 3,
      sBullCount: prevSBull + sBullCount,
      dBullCount: prevDBull + dBullCount,
      bullCount: existing.bullCount + bullCount,
      tripleCount: existing.tripleCount + tripleCount,
      awards: [...existing.awards, ...awards],
    }
    const nextRecords = ensured.records.map((r, i) =>
      i === existingIdx ? updated : r,
    )
    return { ...ensured, records: nextRecords }
  }

  const ppd = options.darts.length > 0 ? points / options.darts.length : 0
  const created: SessionRecord = {
    id: makeId('prac'),
    dateKey,
    timestamp,
    userName: name,
    kind: 'practice',
    dartsThrown: options.darts.length,
    pointsScored: points,
    cricketMarks: 0,
    ppd,
    ppr: ppd * 3,
    sBullCount,
    dBullCount,
    bullCount,
    tripleCount,
    awards,
  }
  return {
    ...ensured,
    records: [created, ...ensured.records],
  }
}

export function appendCompletedLegRecords(
  store: UserRecordsStore,
  leg: ActiveLegState,
  now = new Date(),
  playerTracked?: boolean[],
): UserRecordsStore {
  const newRecords = buildRecordsFromCompletedLeg(leg, now, playerTracked)
  if (newRecords.length === 0) return store

  let next = store
  for (const r of newRecords) {
    next = ensureUserInStore(next, r.userName)
  }
  return {
    ...next,
    records: [...newRecords, ...next.records],
  }
}

/**
 * Computes a player's live DARTSLIVE Rating & Flight from their recent 30
 * completed 01 games and recent 30 completed Cricket games (matching DARTSLIVE's
 * rolling 30-game card rating model).
 */
export function computeUserLiveRating(
  records: SessionRecord[],
  userName: string | null,
): UserLiveRatingStats {
  const filtered = (
    userName
      ? records.filter(
          (r) => r.userName.toLowerCase() === userName.toLowerCase(),
        )
      : records
  ).sort((a, b) => b.timestamp - a.timestamp)

  const recent01 = filtered
    .filter((r) => r.kind === '301' || r.kind === '501' || r.kind === '701')
    .slice(0, ROLLING_WINDOW)

  const recentCricket = filtered
    .filter((r) => r.kind === 'cricket')
    .slice(0, ROLLING_WINDOW)

  const recentPractice = filtered
    .filter((r) => r.kind === 'practice')
    .slice(0, ROLLING_WINDOW)

  const recentCountUp = filtered
    .filter((r) => r.kind === 'count_up')
    .slice(0, ROLLING_WINDOW)

  const zDarts = recent01.reduce((s, r) => s + r.dartsThrown, 0)
  const zPts = recent01.reduce((s, r) => s + r.pointsScored, 0)
  const zeroOnePPR = zDarts > 0 ? (zPts / zDarts) * 3 : null

  const cDarts = recentCricket.reduce((s, r) => s + r.dartsThrown, 0)
  const cMarks = recentCricket.reduce((s, r) => s + r.cricketMarks, 0)
  const cricketMPR = cDarts > 0 ? (cMarks / cDarts) * 3 : null

  const countUpAvg =
    recentCountUp.length > 0
      ? recentCountUp.reduce((s, r) => s + r.pointsScored, 0) /
        recentCountUp.length
      : null

  const pDarts = recentPractice.reduce((s, r) => s + r.dartsThrown, 0)
  const pPts = recentPractice.reduce((s, r) => s + r.pointsScored, 0)
  const practicePPR = pDarts > 0 ? (pPts / pDarts) * 3 : null

  const rating = calculateDartsliveRating(zeroOnePPR, cricketMPR)
  const flight = rating !== null ? getFlightFromRating(rating) : null
  const totalDarts = filtered.reduce((s, r) => s + r.dartsThrown, 0)

  return {
    userName: userName ?? '全部玩家',
    rating,
    flight,
    zeroOnePPR,
    cricketMPR,
    countUpAvg,
    countUpGamesCount: recentCountUp.length,
    practicePPR,
    zeroOneGamesCount: recent01.length,
    cricketGamesCount: recentCricket.length,
    totalDarts,
  }
}

/**
 * Aggregates records for a specific user (or all users when userName === null)
 * grouped by local calendar day (newest date first).
 */
export function buildDailySummaries(
  records: SessionRecord[],
  userName: string | null,
): DailySummary[] {
  const filtered = userName
    ? records.filter((r) => r.userName.toLowerCase() === userName.toLowerCase())
    : records

  const byDate = new Map<string, SessionRecord[]>()
  for (const rec of filtered) {
    const list = byDate.get(rec.dateKey)
    if (list) {
      list.push(rec)
    } else {
      byDate.set(rec.dateKey, [rec])
    }
  }

  const summaries: DailySummary[] = []
  for (const [dateKey, sessions] of byDate.entries()) {
    let totalDarts = 0
    let totalGames = 0
    let wins = 0
    let zeroOneDarts = 0
    let zeroOnePoints = 0
    let cricketDarts = 0
    let cricketMarks = 0
    let practiceDarts = 0
    let practicePoints = 0
    let sBullCount = 0
    let dBullCount = 0
    let bullCount = 0
    let tripleCount = 0
    const awardCounts: Partial<Record<AwardId, number>> = {}
    const cricketCounts: Record<CricketMarkCountKey, number> = {
      5: 0,
      6: 0,
      7: 0,
      8: 0,
      9: 0,
    }

    const sortedSessions = [...sessions].sort((a, b) => b.timestamp - a.timestamp)

    for (const s of sortedSessions) {
      totalDarts += s.dartsThrown
      const sB = s.sBullCount ?? s.bullCount
      const dB = s.dBullCount ?? 0
      sBullCount += sB
      dBullCount += dB
      bullCount += s.bullCount
      tripleCount += s.tripleCount
      for (const a of s.awards) {
        awardCounts[a] = (awardCounts[a] ?? 0) + 1
      }
      if (s.cricketCounts) {
        for (const k of [5, 6, 7, 8, 9] as CricketMarkCountKey[]) {
          cricketCounts[k] += s.cricketCounts[k] ?? 0
        }
      }

      const isPracticeKind =
        s.kind === 'practice' ||
        s.kind === 'count_up' ||
        s.kind === 'cricket_count_up' ||
        s.kind === 'shoot_out' ||
        s.kind === 'half_it' ||
        s.kind === 'around_the_clock'

      if (isPracticeKind) {
        practiceDarts += s.dartsThrown
        practicePoints += s.pointsScored
      } else {
        totalGames += 1
        if (s.won) wins += 1
        if (s.kind === 'cricket') {
          cricketDarts += s.dartsThrown
          cricketMarks += s.cricketMarks
        } else {
          zeroOneDarts += s.dartsThrown
          zeroOnePoints += s.pointsScored
        }
      }
    }

    const avgPPD = zeroOneDarts > 0 ? zeroOnePoints / zeroOneDarts : null
    const avgPPR = avgPPD !== null ? avgPPD * 3 : null
    const avgMPR =
      cricketDarts > 0 ? (cricketMarks / cricketDarts) * 3 : null
    const practicePPR =
      practiceDarts > 0 ? (practicePoints / practiceDarts) * 3 : null
    const dailyRating = calculateDartsliveRating(avgPPR, avgMPR)

    summaries.push({
      dateKey,
      totalDarts,
      totalGames,
      wins,
      zeroOneDarts,
      zeroOnePoints,
      avgPPD,
      avgPPR,
      cricketDarts,
      cricketMarks,
      avgMPR,
      practiceDarts,
      practicePoints,
      practicePPR,
      dailyRating,
      sBullCount,
      dBullCount,
      bullCount,
      tripleCount,
      awardCounts,
      cricketCounts,
      sessions: sortedSessions,
    })
  }

  return summaries.sort((a, b) => b.dateKey.localeCompare(a.dateKey))
}
