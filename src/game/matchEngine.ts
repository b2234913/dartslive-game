import type { DartHit } from '../board/types'
import {
  advanceCricketTurn,
  applyCricketDart,
  createCricketState,
} from './cricketEngine'
import {
  advancePartyTurn,
  applyPartyDart,
  createPartyState,
} from './partyEngine'
import {
  advancePracticeTurn,
  applyPracticeDart,
  createPracticeState,
} from './practiceEngine'
import type {
  ActiveLegState,
  GameConfig,
  LegGameType,
  LegPlanItem,
  MatchState,
  ThrowEffect,
} from './types'
import {
  advanceZeroOneTurn,
  applyZeroOneDart,
  createZeroOneState,
} from './zeroOneEngine'

export function buildLegPlan(config: GameConfig): LegPlanItem[] {
  if (
    config.mode === '01' ||
    config.mode === 'practice' ||
    config.mode === 'party'
  ) {
    return [{ legNumber: 1, gameType: '01' }]
  }
  if (config.mode === 'cricket') {
    return [{ legNumber: 1, gameType: 'cricket' }]
  }

  // Match mode (3 Legs BO3 or 5 Legs BO5)
  const totalLegs = config.matchLength
  if (
    config.customLegPlan &&
    config.customLegPlan.length === totalLegs
  ) {
    return config.customLegPlan.map((gameType, i) => ({
      legNumber: i + 1,
      gameType,
    }))
  }
  if (config.matchFormat === '01_only') {
    return Array.from({ length: totalLegs }, (_, i) => ({
      legNumber: i + 1,
      gameType: '01',
    }))
  }
  if (config.matchFormat === 'cricket_only') {
    return Array.from({ length: totalLegs }, (_, i) => ({
      legNumber: i + 1,
      gameType: 'cricket',
    }))
  }

  // Official DARTSLIVE Medley format
  if (totalLegs === 3) {
    return [
      { legNumber: 1, gameType: '01' },
      { legNumber: 2, gameType: 'cricket' },
      { legNumber: 3, gameType: 'choice' },
    ]
  }
  // 5 Legs Medley: 01 -> Cricket -> Cricket -> 01 -> Choice
  return [
    { legNumber: 1, gameType: '01' },
    { legNumber: 2, gameType: 'cricket' },
    { legNumber: 3, gameType: 'cricket' },
    { legNumber: 4, gameType: '01' },
    { legNumber: 5, gameType: 'choice' },
  ]
}

function createLegState(
  config: GameConfig,
  gameType: LegGameType,
  starterIndex: number,
): ActiveLegState {
  if (gameType === '01') {
    return createZeroOneState({
      players: config.players,
      startScore: config.zeroOneStart,
      inRule: config.inRule,
      outRule: config.outRule,
      fatBull: config.fatBull,
      maxRounds: config.zeroOneMaxRounds,
      starterIndex,
    })
  }
  return createCricketState({
    players: config.players,
    variant: config.cricketVariant,
    maxRounds: config.cricketMaxRounds,
    starterIndex,
  })
}

export function createMatchState(config: GameConfig): MatchState {
  if (config.mode === 'practice') {
    return {
      config,
      legsToWin: 1,
      legPlan: [{ legNumber: 1, gameType: '01' }],
      currentLegIndex: 0,
      legWins: config.players.map(() => 0),
      legStarterIndex: 0,
      activeLeg: createPracticeState({
        players: config.players,
        practiceMode: config.practiceMode ?? 'count_up',
        aroundTheClockVariant: config.aroundTheClockVariant,
        fatBull: config.fatBull,
        starterIndex: 0,
      }),
      legWinnerIndex: null,
      matchWinnerIndex: null,
    }
  }

  if (config.mode === 'party') {
    return {
      config,
      legsToWin: 1,
      legPlan: [{ legNumber: 1, gameType: '01' }],
      currentLegIndex: 0,
      legWins: config.players.map(() => 0),
      legStarterIndex: 0,
      activeLeg: createPartyState({
        players: config.players,
        partyMode: config.partyMode ?? 'pirate_barrel',
        fatBull: config.fatBull,
      }),
      legWinnerIndex: null,
      matchWinnerIndex: null,
    }
  }

  const legPlan = buildLegPlan(config)
  const totalLegs = legPlan.length
  const legsToWin = Math.floor(totalLegs / 2) + 1
  const firstPlanned = legPlan[0].gameType

  return {
    config,
    legsToWin,
    legPlan,
    currentLegIndex: 0,
    legWins: config.players.map(() => 0),
    legStarterIndex: 0,
    activeLeg:
      firstPlanned === 'choice'
        ? null
        : createLegState(config, firstPlanned, 0),
    legWinnerIndex: null,
    matchWinnerIndex: null,
  }
}

export function applyMatchDart(
  match: MatchState,
  hit: DartHit,
): { state: MatchState; effect: ThrowEffect } {
  if (
    !match.activeLeg ||
    match.legWinnerIndex !== null ||
    match.matchWinnerIndex !== null
  ) {
    return {
      state: match,
      effect: {
        busted: false,
        legWon: false,
        matchWon: false,
        turnEnded: false,
        roundTotal: 0,
        roundAward: null,
      },
    }
  }

  const result =
    match.activeLeg.kind === '01'
      ? applyZeroOneDart(match.activeLeg, hit)
      : match.activeLeg.kind === 'cricket'
        ? applyCricketDart(match.activeLeg, hit)
        : match.activeLeg.kind === 'practice'
          ? applyPracticeDart(match.activeLeg, hit)
          : applyPartyDart(match.activeLeg, hit)

  const nextLeg = result.state
  const legWins = [...match.legWins]
  let legWinnerIndex: number | null = match.legWinnerIndex
  let matchWinnerIndex: number | null = match.matchWinnerIndex
  let matchWon = false

  if (nextLeg.winnerIndex !== null) {
    legWinnerIndex = nextLeg.winnerIndex
    legWins[legWinnerIndex] += 1
    if (legWins[legWinnerIndex] >= match.legsToWin) {
      matchWinnerIndex = legWinnerIndex
      matchWon = true
    }
  }

  return {
    state: {
      ...match,
      legWins,
      activeLeg: nextLeg,
      legWinnerIndex,
      matchWinnerIndex,
    },
    effect: {
      ...result.effect,
      matchWon,
    },
  }
}

export function advanceMatchTurn(match: MatchState): MatchState {
  if (
    !match.activeLeg ||
    match.legWinnerIndex !== null ||
    match.matchWinnerIndex !== null
  ) {
    return match
  }

  const nextLeg =
    match.activeLeg.kind === '01'
      ? advanceZeroOneTurn(match.activeLeg, match.legStarterIndex)
      : match.activeLeg.kind === 'cricket'
        ? advanceCricketTurn(match.activeLeg, match.legStarterIndex)
        : match.activeLeg.kind === 'practice'
          ? advancePracticeTurn(match.activeLeg, match.legStarterIndex)
          : advancePartyTurn(match.activeLeg)

  const legWins = [...match.legWins]
  let legWinnerIndex: number | null = match.legWinnerIndex
  let matchWinnerIndex: number | null = match.matchWinnerIndex

  if (nextLeg.winnerIndex !== null) {
    legWinnerIndex = nextLeg.winnerIndex
    legWins[legWinnerIndex] += 1
    if (legWins[legWinnerIndex] >= match.legsToWin) {
      matchWinnerIndex = legWinnerIndex
    }
  }

  return {
    ...match,
    legWins,
    activeLeg: nextLeg,
    legWinnerIndex,
    matchWinnerIndex,
  }
}

export function startNextLeg(
  match: MatchState,
  chosenGameType?: LegGameType,
): MatchState {
  if (match.matchWinnerIndex !== null) return match

  const nextIndex = match.currentLegIndex + 1
  if (nextIndex >= match.legPlan.length) return match

  // Alternate starting player each leg
  const nextStarter = (match.legStarterIndex + 1) % match.config.players.length
  const planned = match.legPlan[nextIndex].gameType

  if (planned === 'choice' && !chosenGameType) {
    // Pause on decider choice screen so players can pick 01 or Cricket
    return {
      ...match,
      currentLegIndex: nextIndex,
      legStarterIndex: nextStarter,
      activeLeg: null,
      legWinnerIndex: null,
    }
  }

  const resolvedType: LegGameType =
    planned === 'choice' ? (chosenGameType ?? '01') : planned

  return {
    ...match,
    currentLegIndex: nextIndex,
    legStarterIndex: nextStarter,
    activeLeg: createLegState(match.config, resolvedType, nextStarter),
    legWinnerIndex: null,
  }
}

export function selectDeciderLegGame(
  match: MatchState,
  gameType: LegGameType,
  starterIndex?: number,
): MatchState {
  if (match.activeLeg !== null || match.matchWinnerIndex !== null) return match
  const resolvedStarter = starterIndex ?? match.legStarterIndex
  return {
    ...match,
    legStarterIndex: resolvedStarter,
    activeLeg: createLegState(match.config, gameType, resolvedStarter),
    legWinnerIndex: null,
  }
}
