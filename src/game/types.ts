import type { DartHit } from '../board/types'
import type { DartAward } from './awards'

export type ZeroOneStartScore = 301 | 501 | 701
export type InOutRule = 'open' | 'double' | 'master'
export type CricketVariant = 'standard' | 'cutthroat' | 'noscore'
export type PracticeMode =
  | 'count_up'
  | 'cricket_count_up'
  | 'shoot_out'
  | 'half_it'
  | 'around_the_clock'

export type AroundTheClockVariant =
  | 'all_bull'
  | 'double_only'
  | 'triple_only'
  | 'single_bull'
  | 'double_bull'

export type PartyMode =
  | 'pirate_barrel'
  | 'brick_breaker'
  | 'territory'
  | 'bomb_panic'

export type LegGameType = '01' | 'cricket'
export type MatchLength = 1 | 3 | 5
export type MatchFormat = 'medley' | '01_only' | 'cricket_only'

export interface GameConfig {
  mode: '01' | 'cricket' | 'match' | 'practice' | 'party'
  players: string[]
  /** Parallel to `players`: true = saved/tracked user, false = tmp user (not recorded) */
  playerTracked?: boolean[]
  // 01 settings
  zeroOneStart: ZeroOneStartScore
  inRule: InOutRule
  outRule: InOutRule
  fatBull: boolean
  zeroOneMaxRounds: number // 0 = unlimited
  // Cricket settings
  cricketVariant: CricketVariant
  cricketMaxRounds: number // 0 = unlimited
  // Match settings
  matchLength: MatchLength
  matchFormat: MatchFormat
  /** Optional per-leg custom game sequence (overrides matchFormat when length matches matchLength) */
  customLegPlan?: Array<LegGameType | 'choice'>
  // Practice settings
  practiceMode?: PracticeMode
  aroundTheClockVariant?: AroundTheClockVariant
  // Party settings
  partyMode?: PartyMode
}

export const CRICKET_TARGETS = [20, 19, 18, 17, 16, 15, 25] as const
export type CricketTarget = (typeof CRICKET_TARGETS)[number]

export interface TurnRecord {
  round: number
  playerIndex: number
  darts: DartHit[]
  pointsDelta: number
  marksDelta: number
  busted: boolean
  award: DartAward | null
}

export interface ZeroOnePlayerState {
  name: string
  score: number
  hasEntered: boolean
  dartsThrown: number
  pointsScored: number
  roundScores: number[]
}

export interface ZeroOneState {
  kind: '01'
  startScore: ZeroOneStartScore
  inRule: InOutRule
  outRule: InOutRule
  fatBull: boolean
  maxRounds: number
  players: ZeroOnePlayerState[]
  currentPlayerIndex: number
  round: number
  turnDarts: DartHit[]
  turnStartScore: number
  turnStartEntered: boolean
  turnBusted: boolean
  waitingForChange: boolean
  winnerIndex: number | null
  lastAward: DartAward | null
  history: TurnRecord[]
}

export interface CricketPlayerState {
  name: string
  score: number
  /** Marks per target (0, 1, 2, 3 = closed) */
  marks: Record<CricketTarget, number>
  dartsThrown: number
  totalMarks: number
  roundsCompleted: number
}

export interface CricketState {
  kind: 'cricket'
  variant: CricketVariant
  maxRounds: number
  players: CricketPlayerState[]
  currentPlayerIndex: number
  round: number
  turnDarts: DartHit[]
  turnMarks: number
  turnPoints: number
  waitingForChange: boolean
  winnerIndex: number | null
  lastAward: DartAward | null
  history: TurnRecord[]
}

export interface PracticePlayerState {
  name: string
  score: number
  dartsThrown: number
  totalMarks: number
  roundScores: number[]
  /** Shoot Out: numbers (1-20, 25) already hit */
  hitTargets: number[]
  /** Around the Clock: current target (1..20, then 25 for Bull, 26 = finished) */
  clockTarget: number
}

export interface PracticeState {
  kind: 'practice'
  practiceMode: PracticeMode
  aroundTheClockVariant?: AroundTheClockVariant
  fatBull: boolean
  maxRounds: number
  players: PracticePlayerState[]
  currentPlayerIndex: number
  round: number
  turnDarts: DartHit[]
  turnPoints: number
  turnMarks: number
  turnHitTarget: boolean
  turnHalved: boolean
  waitingForChange: boolean
  winnerIndex: number | null
  lastAward: DartAward | null
  history: TurnRecord[]
}

export interface PartyPlayerState {
  name: string
  score: number
  dartsThrown: number
  /** Extra mode-specific counter (e.g., bricks broken, territories owned, swords stabbed) */
  specialCount: number
}

export interface TerritoryCell {
  ownerIndex: number | null
  shields: number
}

export interface BrickCell {
  id: string
  row: number
  col: number
  /** Center X in 500x500 dartboard SVG coordinates */
  x: number
  /** Center Y in 500x500 dartboard SVG coordinates */
  y: number
  /** Brick width & height in SVG units */
  w: number
  h: number
  /** Material color tier (0..3 terracotta shade variation) */
  tier: number
  /** Special wall block type: standard masonry brick, explosive bomb brick, or wide steel girder */
  kind?: 'brick' | 'bomb' | 'steel'
  /** True for bottom-row bricks resting directly on the stone platform */
  isFoundation?: boolean
  status: 'intact' | 'smashed' | 'collapsed'
}

export interface PartyState {
  kind: 'party'
  partyMode: PartyMode
  fatBull: boolean
  maxRounds: number
  players: PartyPlayerState[]
  currentPlayerIndex: number
  round: number
  turnDarts: DartHit[]
  turnPoints: number
  waitingForChange: boolean
  winnerIndex: number | null
  /** Player who triggered the bomb / got sunk (loser highlight) */
  loserIndex: number | null
  lastAward: DartAward | null
  /** Latest fun status event message displayed on stage */
  lastActionBanner: string | null
  /** True when the last dart triggered an explosion / ship sunk */
  triggeredBoom: boolean
  /** True when the last dart smashed bricks, collapsed wall, or stole territory */
  triggeredSmash: boolean
  history: TurnRecord[]

  // --- Pirate Ship (海盜船 300 HP 砲戰) state ---
  /** 3 sector numbers (1..20) that deduct opponent HP this turn */
  pirateAttackNumbers: number[]
  /** 1 sector number (1..20) that heals current player HP (max 300) this turn */
  pirateHealNumber: number
  /** Last sector hit for flash feedback */
  pirateLastHitNumber: number | null

  // --- Brick Breaker (結構物理打磚塊，5回合) state ---
  /** 2D masonry brick wall behind the circular dartboard */
  bricks: BrickCell[]
  /** Brick IDs directly smashed by the last dart */
  lastSmashedBrickIds: string[]
  /** Brick IDs that collapsed due to losing structural support on the last dart */
  lastCollapsedBrickIds: string[]
  /** Exact impact point (x, y) on the 500x500 SVG dartboard from the last dart */
  lastImpactPoint: { x: number; y: number; radius: number } | null
  /** How many full walls have been cleared so far */
  wallsCleared: number
  /** Cumulative number of brick layers grown up from the bottom platform */
  wallRiseCount?: number
  /** Number of layers grown up from the bottom on the last dart (0 if top still reached D20) */
  lastWallRiseRows?: number
  /** IDs of newly spawned bottom bricks from the last dart's upward replenishment */
  lastSpawnedBrickIds?: string[]
  /** True when the last dart detonated a Wall Breaker bomb brick */
  triggeredWallBomb?: boolean

  // --- Territory War (搶地盤) state ---
  /** Ownership & shields for 1..20 + 25 (BULL) */
  territories: Record<number, TerritoryCell>
  lastClaimedTerritory: number | null

  // --- Bomb Panic (爆彈傳遞) state ---
  /** Accumulated bomb pressure */
  bombPressure: number
  /** Secret explosion threshold (220..320) */
  bombLimit: number
}

export type ActiveLegState =
  | ZeroOneState
  | CricketState
  | PracticeState
  | PartyState

export interface LegPlanItem {
  legNumber: number
  gameType: LegGameType | 'choice'
}

export interface MatchState {
  config: GameConfig
  legsToWin: number
  legPlan: LegPlanItem[]
  currentLegIndex: number
  /** Number of legs won per player index */
  legWins: number[]
  /** Index of player who starts the current leg */
  legStarterIndex: number
  /** Active leg state (null only when waiting for user to choose decider game) */
  activeLeg: ActiveLegState | null
  /** Winner of current leg (before advancing to next leg) */
  legWinnerIndex: number | null
  /** Overall match champion */
  matchWinnerIndex: number | null
}

export interface ThrowEffect {
  busted: boolean
  legWon: boolean
  matchWon: boolean
  turnEnded: boolean
  roundTotal: number
  /** Total effective Cricket marks accumulated across the current round */
  roundMarks?: number
  roundAward: DartAward | null
  cricketMarksAdded?: number
}
