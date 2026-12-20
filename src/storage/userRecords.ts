import { getHitScore, type DartHit } from '../board/types'
import type { AwardId } from '../game/awards'
import { getPartyModeChineseName } from '../game/partyEngine'
import {
  getAroundTheClockVariantMeta,
  getPracticeModeTitle,
} from '../game/practiceEngine'
import {
  calculateCricketRating,
  calculateDartsliveRating,
  calculateZeroOneRating,
  getFlightFromRating,
  type FlightInfo,
  type RatingStatsMode,
} from '../game/rating'
import {
  CRICKET_TARGETS,
  type ActiveLegState,
  type AroundTheClockVariant,
  type CricketTarget,
  type CricketVariant,
  type GameConfig,
  type InOutRule,
  type LegGameType,
  type MatchFormat,
  type MatchLength,
  type PartyMode,
  type PracticeMode,
  type TurnRecord,
  type ZeroOneStartScore,
} from '../game/types'
import type { SoundPreset, SoundSlot } from '../utils/sound'

export type { RatingStatsMode }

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

export interface LegRoundEntry {
  round: number
  /** Compact dart labels (e.g., ["S11", "S17", "S8"] or ["D-BULL", "S-BULL", "S15"]) */
  darts: string[]
  /** Points delta for this round (01 points scored, Cricket points, Practice points) */
  pointsDelta: number
  /** Effective Cricket marks delta for this round */
  marksDelta: number
  /** Score right after this round (01: remaining score; Cricket/Practice/Party: cumulative score) */
  scoreAfter: number
  busted?: boolean
  awardId?: AwardId | null
}

export interface LegPlayerSummary {
  name: string
  rank: number
  won: boolean
  finalScore: number
  dartsThrown: number
  ppd?: number
  ppr?: number
  mpr?: number
  ppd80?: number
  ppr80?: number
  mpr80?: number
  rating80?: number | null
  rating100?: number | null
  sBullCount: number
  dBullCount: number
  tripleCount: number
  awards: AwardId[]
  rounds: LegRoundEntry[]
}

export interface LegDetailSnapshot {
  gameTitle: string
  kind: ActiveLegState['kind']
  startScore?: number
  outRule?: string
  maxRounds: number
  participants: LegPlayerSummary[]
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
  /** Official DARTSLIVE 80% stats (frozen once 80% of leg progress is reached) */
  dartsThrown80?: number
  pointsScored80?: number
  cricketMarks80?: number
  ppd80?: number
  ppr80?: number
  mpr80?: number
  bullCount: number
  /** Outer Bull hits */
  sBullCount?: number
  /** Inner Bull hits */
  dBullCount?: number
  tripleCount: number
  awards: AwardId[]
  /** Cricket 5/6/7/8/9-count rounds */
  cricketCounts?: CricketCountMap
  /** Full single-leg multi-player breakdown (rankings, round-by-round darts & score trajectory) */
  legDetail?: LegDetailSnapshot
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
  /** Rolling last 30 games 01 3-dart average (PPR) — arithmetic mean of per-game stats */
  zeroOnePPR: number | null
  /** Rolling last 30 games 01 per-dart average (PPD = zeroOnePPR / 3, official 100% display unit) */
  zeroOnePPD: number | null
  /** Rolling last 30 games Cricket MPR — arithmetic mean of per-game stats */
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

export interface LobbyGameSettings {
  mode: GameConfig['mode']
  zeroOneStart: ZeroOneStartScore
  inRule: InOutRule
  outRule: InOutRule
  fatBull: boolean
  zeroOneMaxRounds: number
  cricketVariant: CricketVariant
  cricketMaxRounds: number
  matchLength: MatchLength
  matchFormat: MatchFormat
  customLegPlan: Array<LegGameType | 'choice'> | null
  practiceMode: PracticeMode
  aroundTheClockVariant: AroundTheClockVariant
  partyMode: PartyMode
}

const STORAGE_KEY = 'dartslive_user_records_v1'
const LAST_PLAYERS_STORAGE_KEY = 'dartslive_last_lobby_players_v1'
const LAST_SETTINGS_STORAGE_KEY = 'dartslive_last_lobby_settings_v1'
const RATING_STATS_MODE_KEY = 'dartslive_rating_stats_mode_v1'
const ROLLING_WINDOW = 30

export function loadRatingStatsMode(): RatingStatsMode {
  if (typeof window === 'undefined') return '80'
  try {
    const raw = window.localStorage.getItem(RATING_STATS_MODE_KEY)
    return raw === '100' ? '100' : '80'
  } catch {
    return '80'
  }
}

export function saveRatingStatsMode(mode: RatingStatsMode): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(RATING_STATS_MODE_KEY, mode)
  } catch {
    // Ignore storage error
  }
}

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

const VALID_MODES = new Set<GameConfig['mode']>([
  '01',
  'cricket',
  'match',
  'practice',
  'party',
])
const VALID_ZERO_ONE_SCORES = new Set<ZeroOneStartScore>([301, 501, 701])
const VALID_IN_OUT_RULES = new Set<InOutRule>(['open', 'double', 'master'])
const VALID_CRICKET_VARIANTS = new Set<CricketVariant>([
  'standard',
  'cutthroat',
  'noscore',
])
const VALID_MATCH_LENGTHS = new Set<MatchLength>([3, 5])
const VALID_MATCH_FORMATS = new Set<MatchFormat>([
  'medley',
  '01_only',
  'cricket_only',
])
const VALID_LEG_PLAN_ITEMS = new Set<LegGameType | 'choice'>([
  '01',
  'cricket',
  'choice',
])
const VALID_PRACTICE_MODES = new Set<PracticeMode>([
  'count_up',
  'cricket_count_up',
  'shoot_out',
  'half_it',
  'around_the_clock',
])
const VALID_ATC_VARIANTS = new Set<AroundTheClockVariant>([
  'all_bull',
  'double_only',
  'triple_only',
  'single_bull',
  'double_bull',
])
const VALID_PARTY_MODES = new Set<PartyMode>([
  'pirate_barrel',
  'brick_breaker',
  'territory',
  'bomb_panic',
])

export function parseLobbyGameSettings(
  raw: unknown,
): Partial<LobbyGameSettings> | null {
  if (typeof raw !== 'object' || raw === null) return null
  const obj = raw as Record<string, unknown>
  const out: Partial<LobbyGameSettings> = {}

  if (VALID_MODES.has(obj.mode as GameConfig['mode'])) {
    out.mode = obj.mode as GameConfig['mode']
  }
  if (VALID_ZERO_ONE_SCORES.has(obj.zeroOneStart as ZeroOneStartScore)) {
    out.zeroOneStart = obj.zeroOneStart as ZeroOneStartScore
  }
  if (VALID_IN_OUT_RULES.has(obj.inRule as InOutRule)) {
    out.inRule = obj.inRule as InOutRule
  }
  if (VALID_IN_OUT_RULES.has(obj.outRule as InOutRule)) {
    out.outRule = obj.outRule as InOutRule
  }
  if (typeof obj.fatBull === 'boolean') {
    out.fatBull = obj.fatBull
  }
  if (
    typeof obj.zeroOneMaxRounds === 'number' &&
    Number.isFinite(obj.zeroOneMaxRounds) &&
    obj.zeroOneMaxRounds >= 5 &&
    obj.zeroOneMaxRounds <= 30
  ) {
    out.zeroOneMaxRounds = Math.floor(obj.zeroOneMaxRounds)
  }
  if (VALID_CRICKET_VARIANTS.has(obj.cricketVariant as CricketVariant)) {
    out.cricketVariant = obj.cricketVariant as CricketVariant
  }
  if (
    typeof obj.cricketMaxRounds === 'number' &&
    Number.isFinite(obj.cricketMaxRounds) &&
    obj.cricketMaxRounds >= 5 &&
    obj.cricketMaxRounds <= 30
  ) {
    out.cricketMaxRounds = Math.floor(obj.cricketMaxRounds)
  }
  if (VALID_MATCH_LENGTHS.has(obj.matchLength as MatchLength)) {
    out.matchLength = obj.matchLength as MatchLength
  }
  if (VALID_MATCH_FORMATS.has(obj.matchFormat as MatchFormat)) {
    out.matchFormat = obj.matchFormat as MatchFormat
  }
  if (obj.customLegPlan === null) {
    out.customLegPlan = null
  } else if (
    Array.isArray(obj.customLegPlan) &&
    (obj.customLegPlan.length === 3 || obj.customLegPlan.length === 5) &&
    obj.customLegPlan.every((item) =>
      VALID_LEG_PLAN_ITEMS.has(item as LegGameType | 'choice'),
    )
  ) {
    out.customLegPlan = obj.customLegPlan as Array<LegGameType | 'choice'>
  }
  if (VALID_PRACTICE_MODES.has(obj.practiceMode as PracticeMode)) {
    out.practiceMode = obj.practiceMode as PracticeMode
  }
  if (VALID_ATC_VARIANTS.has(obj.aroundTheClockVariant as AroundTheClockVariant)) {
    out.aroundTheClockVariant = obj.aroundTheClockVariant as AroundTheClockVariant
  }
  if (VALID_PARTY_MODES.has(obj.partyMode as PartyMode)) {
    out.partyMode = obj.partyMode as PartyMode
  }

  return Object.keys(out).length > 0 ? out : null
}

export function loadLastLobbySettings(): Partial<LobbyGameSettings> | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LAST_SETTINGS_STORAGE_KEY)
    if (!raw) return null
    return parseLobbyGameSettings(JSON.parse(raw))
  } catch {
    return null
  }
}

export function saveLastLobbySettings(settings: LobbyGameSettings): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      LAST_SETTINGS_STORAGE_KEY,
      JSON.stringify(settings),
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
 * Official DARTSLIVE 80% stats for 01 Games:
 * Accumulates rounds until remaining score drops to <= 20% of startScore
 * (301 -> <=60, 501 -> <=100, 701 -> <=140), freezing stats for subsequent checkout rounds.
 */
function computeZeroOne80Stats(
  startScore: number,
  playerHistory: TurnRecord[],
): { darts80: number; points80: number; ppd80: number; ppr80: number } {
  const freezeRemaining = Math.floor(startScore * 0.2)
  let remaining = startScore
  let darts80 = 0
  let points80 = 0

  for (const turn of playerHistory) {
    const scored = turn.busted ? 0 : turn.pointsDelta
    darts80 += turn.darts.length
    points80 += scored
    remaining = Math.max(0, remaining - scored)
    if (remaining <= freezeRemaining) {
      break
    }
  }

  const ppd80 = darts80 > 0 ? points80 / darts80 : 0
  return { darts80, points80, ppd80, ppr80: ppd80 * 3 }
}

/**
 * Official DARTSLIVE 80% stats for Cricket:
 * Accumulates rounds until the player reaches 80% of closing marks (>= 17 / 21)
 * or 80% of maxRounds, freezing stats for subsequent closing/garbage rounds.
 */
function computeCricket80Stats(
  playerHistory: TurnRecord[],
  maxRounds: number,
): { darts80: number; marks80: number; mpr80: number } {
  const closingMarks: Record<CricketTarget, number> = {
    20: 0,
    19: 0,
    18: 0,
    17: 0,
    16: 0,
    15: 0,
    25: 0,
  }
  const roundThreshold = maxRounds > 0 ? Math.ceil(maxRounds * 0.8) : 0
  let darts80 = 0
  let marks80 = 0

  for (const turn of playerHistory) {
    darts80 += turn.darts.length
    marks80 += turn.marksDelta

    for (const d of turn.darts) {
      if (d.ring === 'OUTER_BULL') {
        closingMarks[25] = Math.min(3, closingMarks[25] + 1)
      } else if (d.ring === 'INNER_BULL') {
        closingMarks[25] = Math.min(3, closingMarks[25] + 2)
      } else if (
        d.ring !== 'MISS' &&
        (CRICKET_TARGETS as readonly number[]).includes(d.number)
      ) {
        const key = d.number as CricketTarget
        closingMarks[key] = Math.min(3, closingMarks[key] + d.multiplier)
      }
    }

    const totalClosedMarks = CRICKET_TARGETS.reduce(
      (sum, t) => sum + closingMarks[t],
      0,
    )
    if (
      totalClosedMarks >= 17 ||
      (roundThreshold > 0 && turn.round >= roundThreshold)
    ) {
      break
    }
  }

  const mpr80 = darts80 > 0 ? (marks80 / darts80) * 3 : 0
  return { darts80, marks80, mpr80 }
}

/**
 * Computes single-leg DARTSLIVE Rating (1.00 - 18.00) for a single SessionRecord
 * using either 80% or 100% stats mode. Returns null for non-rated practice modes.
 */
export function getSessionSingleLegRating(
  record: SessionRecord,
  mode: RatingStatsMode = '80',
): number | null {
  if (record.kind === '301' || record.kind === '501' || record.kind === '701') {
    const ppr = mode === '80' ? (record.ppr80 ?? record.ppr) : record.ppr
    return ppr !== undefined && record.dartsThrown > 0
      ? calculateZeroOneRating(ppr, mode)
      : null
  }
  if (record.kind === 'cricket' || record.kind === 'cricket_count_up') {
    const mpr =
      record.kind === 'cricket' && mode === '80'
        ? (record.mpr80 ?? record.mpr)
        : record.mpr
    return mpr !== undefined && record.dartsThrown > 0
      ? calculateCricketRating(mpr, mode)
      : null
  }
  return null
}

function getLegDisplayTitle(leg: ActiveLegState): string {
  if (leg.kind === '01') return String(leg.startScore)
  if (leg.kind === 'cricket') {
    return leg.variant === 'standard'
      ? 'STANDARD CRICKET'
      : leg.variant === 'cutthroat'
        ? 'CUT-THROAT CRICKET'
        : 'NO SCORE CRICKET'
  }
  if (leg.kind === 'practice') {
    if (leg.practiceMode === 'around_the_clock') {
      const meta = getAroundTheClockVariantMeta(leg.aroundTheClockVariant)
      return `AROUND THE CLOCK (${meta.shortLabel})`
    }
    return getPracticeModeTitle(leg.practiceMode)
  }
  return getPartyModeChineseName(leg.partyMode)
}

/**
 * Builds a complete, ranked per-leg breakdown (stats, single-leg 80%/100% ratings,
 * round-by-round darts, and score trajectory) for both the live Post-Leg Summary
 * and Daily Records Game Detail view.
 */
export function buildLegDetailSnapshot(leg: ActiveLegState): LegDetailSnapshot {
  const gameTitle = getLegDisplayTitle(leg)

  const rawParticipants: Array<Omit<LegPlayerSummary, 'rank'> & { sortKey: number }> =
    leg.players.map((player, pIdx) => {
      const playerHistory = leg.history.filter((h) => h.playerIndex === pIdx)
      const allDarts = playerHistory.flatMap((h) => h.darts)
      const { sBullCount, dBullCount, tripleCount } = countHitsStats(allDarts)
      const awards = playerHistory
        .map((h) => h.award?.id)
        .filter((id): id is AwardId => Boolean(id))
      const won = leg.winnerIndex === pIdx

      if (leg.kind === '01') {
        const zPlayer = leg.players[pIdx]
        const ppd =
          zPlayer.dartsThrown > 0
            ? zPlayer.pointsScored / zPlayer.dartsThrown
            : 0
        const ppr = ppd * 3
        const { darts80, ppd80, ppr80 } = computeZeroOne80Stats(
          leg.startScore,
          playerHistory,
        )
        const effPpd80 = darts80 > 0 ? ppd80 : ppd
        const effPpr80 = darts80 > 0 ? ppr80 : ppr

        let running: number = leg.startScore
        const rounds: LegRoundEntry[] = playerHistory.map((turn) => {
          const scored = turn.busted ? 0 : turn.pointsDelta
          running = Math.max(0, running - scored)
          return {
            round: turn.round,
            darts: turn.darts.map((d) => d.label),
            pointsDelta: scored,
            marksDelta: 0,
            scoreAfter: running,
            busted: turn.busted || undefined,
            awardId: turn.award?.id ?? null,
          }
        })

        return {
          name: player.name,
          won,
          finalScore: player.score,
          dartsThrown: player.dartsThrown,
          ppd,
          ppr,
          ppd80: effPpd80,
          ppr80: effPpr80,
          rating80:
            player.dartsThrown > 0 ? calculateZeroOneRating(effPpr80, '80') : null,
          rating100:
            player.dartsThrown > 0 ? calculateZeroOneRating(ppr, '100') : null,
          sBullCount,
          dBullCount,
          tripleCount,
          awards,
          rounds,
          // Lower remaining score ranks higher (winner always rank 1)
          sortKey: won ? -1_000_000 : player.score,
        }
      }

      if (leg.kind === 'cricket') {
        const cPlayer = leg.players[pIdx]
        const mpr =
          cPlayer.dartsThrown > 0
            ? (cPlayer.totalMarks / cPlayer.dartsThrown) * 3
            : 0
        const { darts80, mpr80 } = computeCricket80Stats(
          playerHistory,
          leg.maxRounds,
        )
        const effMpr80 = darts80 > 0 ? mpr80 : mpr

        let running = 0
        const rounds: LegRoundEntry[] = playerHistory.map((turn) => {
          running += turn.pointsDelta
          return {
            round: turn.round,
            darts: turn.darts.map((d) => d.label),
            pointsDelta: turn.pointsDelta,
            marksDelta: turn.marksDelta,
            scoreAfter: running,
            awardId: turn.award?.id ?? null,
          }
        })

        return {
          name: player.name,
          won,
          finalScore: player.score,
          dartsThrown: player.dartsThrown,
          mpr,
          mpr80: effMpr80,
          rating80:
            player.dartsThrown > 0 ? calculateCricketRating(effMpr80, '80') : null,
          rating100:
            player.dartsThrown > 0 ? calculateCricketRating(mpr, '100') : null,
          sBullCount,
          dBullCount,
          tripleCount,
          awards,
          rounds,
          // Winner first, then by score (lower in cutthroat, higher in standard) or MPR
          sortKey: won
            ? -1_000_000
            : leg.variant === 'cutthroat'
              ? player.score - mpr * 10
              : -player.score - mpr * 10,
        }
      }

      if (leg.kind === 'practice') {
        const prPlayer = leg.players[pIdx]
        const ppd =
          prPlayer.dartsThrown > 0 ? prPlayer.score / prPlayer.dartsThrown : 0
        const ppr = ppd * 3
        const mpr =
          leg.practiceMode === 'cricket_count_up' && prPlayer.dartsThrown > 0
            ? (prPlayer.totalMarks / prPlayer.dartsThrown) * 3
            : undefined

        let running = leg.practiceMode === 'half_it' ? 40 : 0
        const rounds: LegRoundEntry[] = playerHistory.map((turn) => {
          if (turn.busted && leg.practiceMode === 'half_it') {
            running = Math.ceil(running / 2)
          } else {
            running += turn.pointsDelta
          }
          return {
            round: turn.round,
            darts: turn.darts.map((d) => d.label),
            pointsDelta: turn.pointsDelta,
            marksDelta: turn.marksDelta,
            scoreAfter: running,
            busted: turn.busted || undefined,
            awardId: turn.award?.id ?? null,
          }
        })

        return {
          name: player.name,
          won,
          finalScore: player.score,
          dartsThrown: player.dartsThrown,
          ppd,
          ppr,
          mpr,
          rating80:
            mpr !== undefined && player.dartsThrown > 0
              ? calculateCricketRating(mpr, '80')
              : null,
          rating100:
            mpr !== undefined && player.dartsThrown > 0
              ? calculateCricketRating(mpr, '100')
              : null,
          sBullCount,
          dBullCount,
          tripleCount,
          awards,
          rounds,
          sortKey: won ? -1_000_000 : -player.score,
        }
      }

      // Party mode snapshot (for live Post-Leg Summary overlay)
      let running = leg.partyMode === 'pirate_barrel' ? 300 : 0
      const rounds: LegRoundEntry[] = playerHistory.map((turn) => {
        running += turn.pointsDelta
        return {
          round: turn.round,
          darts: turn.darts.map((d) => d.label),
          pointsDelta: turn.pointsDelta,
          marksDelta: 0,
          scoreAfter: running,
          busted: turn.busted || undefined,
          awardId: turn.award?.id ?? null,
        }
      })

      return {
        name: player.name,
        won,
        finalScore: player.score,
        dartsThrown: player.dartsThrown,
        sBullCount,
        dBullCount,
        tripleCount,
        awards,
        rounds,
        sortKey: won ? -1_000_000 : -player.score,
      }
    })

  rawParticipants.sort((a, b) => a.sortKey - b.sortKey)

  const participants: LegPlayerSummary[] = rawParticipants.map((item, idx) => {
    const { sortKey: _ignored, ...rest } = item
    void _ignored
    return {
      ...rest,
      rank: idx + 1,
    }
  })

  return {
    gameTitle,
    kind: leg.kind,
    startScore:
      leg.kind === '01'
        ? leg.startScore
        : leg.kind === 'practice' && leg.practiceMode === 'half_it'
          ? 40
          : 0,
    outRule: leg.kind === '01' ? leg.outRule : undefined,
    maxRounds: leg.maxRounds,
    participants,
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
  const legDetail = buildLegDetailSnapshot(leg)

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
        const { darts80, points80, ppd80, ppr80 } = computeZeroOne80Stats(
          leg.startScore,
          playerHistory,
        )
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
          dartsThrown80: darts80 > 0 ? darts80 : player.dartsThrown,
          pointsScored80: darts80 > 0 ? points80 : player.pointsScored,
          ppd80: darts80 > 0 ? ppd80 : ppd,
          ppr80: darts80 > 0 ? ppr80 : ppd * 3,
          sBullCount,
          dBullCount,
          bullCount,
          tripleCount,
          awards,
          legDetail,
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
          legDetail,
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
      const { darts80, marks80, mpr80 } = computeCricket80Stats(
        playerHistory,
        leg.maxRounds,
      )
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
        dartsThrown80: darts80 > 0 ? darts80 : player.dartsThrown,
        cricketMarks80: darts80 > 0 ? marks80 : player.totalMarks,
        mpr80: darts80 > 0 ? mpr80 : mpr,
        sBullCount,
        dBullCount,
        bullCount,
        tripleCount,
        awards,
        cricketCounts,
        legDetail,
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
  statsMode: RatingStatsMode = '80',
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

  const use80 = statsMode === '80'

  // Official DARTSLIVE rolling-30 stats: arithmetic mean of each game's STATS
  const zeroOnePerGamePPRs: number[] = []
  for (const r of recent01) {
    const ppr = use80
      ? (r.ppr80 ??
        r.ppr ??
        ((r.dartsThrown80 ?? r.dartsThrown) > 0
          ? ((r.pointsScored80 ?? r.pointsScored) /
              (r.dartsThrown80 ?? r.dartsThrown)) *
            3
          : null))
      : (r.ppr ??
        (r.dartsThrown > 0 ? (r.pointsScored / r.dartsThrown) * 3 : null))
    if (ppr !== null && r.dartsThrown > 0) {
      zeroOnePerGamePPRs.push(ppr)
    }
  }
  const zeroOnePPR =
    zeroOnePerGamePPRs.length > 0
      ? zeroOnePerGamePPRs.reduce((sum, v) => sum + v, 0) /
        zeroOnePerGamePPRs.length
      : null
  const zeroOnePPD = zeroOnePPR !== null ? zeroOnePPR / 3 : null

  const cricketPerGameMPRs: number[] = []
  for (const r of recentCricket) {
    const mpr = use80
      ? (r.mpr80 ??
        r.mpr ??
        ((r.dartsThrown80 ?? r.dartsThrown) > 0
          ? ((r.cricketMarks80 ?? r.cricketMarks) /
              (r.dartsThrown80 ?? r.dartsThrown)) *
            3
          : null))
      : (r.mpr ??
        (r.dartsThrown > 0 ? (r.cricketMarks / r.dartsThrown) * 3 : null))
    if (mpr !== null && r.dartsThrown > 0) {
      cricketPerGameMPRs.push(mpr)
    }
  }
  const cricketMPR =
    cricketPerGameMPRs.length > 0
      ? cricketPerGameMPRs.reduce((sum, v) => sum + v, 0) /
        cricketPerGameMPRs.length
      : null

  const countUpAvg =
    recentCountUp.length > 0
      ? recentCountUp.reduce((s, r) => s + r.pointsScored, 0) /
        recentCountUp.length
      : null

  const pDarts = recentPractice.reduce((s, r) => s + r.dartsThrown, 0)
  const pPts = recentPractice.reduce((s, r) => s + r.pointsScored, 0)
  const practicePPR = pDarts > 0 ? (pPts / pDarts) * 3 : null

  const rating = calculateDartsliveRating(zeroOnePPR, cricketMPR, statsMode)
  const flight = rating !== null ? getFlightFromRating(rating) : null
  const totalDarts = filtered.reduce((s, r) => s + r.dartsThrown, 0)

  return {
    userName: userName ?? '全部玩家',
    rating,
    flight,
    zeroOnePPR,
    zeroOnePPD,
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
 * Aggregates an arbitrary list of sessions into a unified DailySummary shape
 * (used for both per-day summaries and full all-time career summaries).
 */
function aggregateSessionsSummary(
  dateKey: string,
  sessions: SessionRecord[],
  statsMode: RatingStatsMode,
): DailySummary {
  const use80 = statsMode === '80'
  let totalDarts = 0
  let totalGames = 0
  let wins = 0
  let zeroOneDarts = 0
  let zeroOnePoints = 0
  const zeroOnePerGamePPRs: number[] = []
  let cricketDarts = 0
  let cricketMarks = 0
  const cricketPerGameMPRs: number[] = []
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
        const d = use80 ? (s.dartsThrown80 ?? s.dartsThrown) : s.dartsThrown
        const m = use80 ? (s.cricketMarks80 ?? s.cricketMarks) : s.cricketMarks
        cricketDarts += d
        cricketMarks += m
        const perGameMpr = use80
          ? (s.mpr80 ?? s.mpr ?? (d > 0 ? (m / d) * 3 : null))
          : (s.mpr ?? (d > 0 ? (m / d) * 3 : null))
        if (perGameMpr !== null && s.dartsThrown > 0) {
          cricketPerGameMPRs.push(perGameMpr)
        }
      } else {
        const d = use80 ? (s.dartsThrown80 ?? s.dartsThrown) : s.dartsThrown
        const pts = use80
          ? (s.pointsScored80 ?? s.pointsScored)
          : s.pointsScored
        zeroOneDarts += d
        zeroOnePoints += pts
        const perGamePpr = use80
          ? (s.ppr80 ?? s.ppr ?? (d > 0 ? (pts / d) * 3 : null))
          : (s.ppr ?? (d > 0 ? (pts / d) * 3 : null))
        if (perGamePpr !== null && s.dartsThrown > 0) {
          zeroOnePerGamePPRs.push(perGamePpr)
        }
      }
    }
  }

  const avgPPR =
    zeroOnePerGamePPRs.length > 0
      ? zeroOnePerGamePPRs.reduce((sum, v) => sum + v, 0) /
        zeroOnePerGamePPRs.length
      : null
  const avgPPD = avgPPR !== null ? avgPPR / 3 : null
  const avgMPR =
    cricketPerGameMPRs.length > 0
      ? cricketPerGameMPRs.reduce((sum, v) => sum + v, 0) /
        cricketPerGameMPRs.length
      : null
  const practicePPR =
    practiceDarts > 0 ? (practicePoints / practiceDarts) * 3 : null
  const dailyRating = calculateDartsliveRating(avgPPR, avgMPR, statsMode)

  return {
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
  }
}

/**
 * Aggregates ALL historical records across every date for a specific user
 * (or all users when userName === null). Returns null if no records exist.
 */
export function buildAllTimeSummary(
  records: SessionRecord[],
  userName: string | null,
  statsMode: RatingStatsMode = '80',
): DailySummary | null {
  const filtered = userName
    ? records.filter((r) => r.userName.toLowerCase() === userName.toLowerCase())
    : records
  if (filtered.length === 0) return null
  return aggregateSessionsSummary('ALL', filtered, statsMode)
}

/**
 * Aggregates records for a specific user (or all users when userName === null)
 * grouped by local calendar day (newest date first).
 */
export function buildDailySummaries(
  records: SessionRecord[],
  userName: string | null,
  statsMode: RatingStatsMode = '80',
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
    summaries.push(aggregateSessionsSummary(dateKey, sessions, statsMode))
  }

  return summaries.sort((a, b) => b.dateKey.localeCompare(a.dateKey))
}
