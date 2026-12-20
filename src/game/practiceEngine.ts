import { getHitScore, type DartHit } from '../board/types'
import { evaluateCricketRoundAward, evaluateRoundAward } from './awards'
import type {
  AroundTheClockVariant,
  PracticeMode,
  PracticePlayerState,
  PracticeState,
  ThrowEffect,
} from './types'

export interface AroundTheClockVariantMeta {
  id: AroundTheClockVariant
  label: string
  shortLabel: string
  desc: string
  includesBull: boolean
  ringPrefix: '' | 'S' | 'D' | 'T'
}

export const AROUND_THE_CLOCK_VARIANTS: readonly AroundTheClockVariantMeta[] = [
  {
    id: 'all_bull',
    label: '1~20 + 紅心（任意倍區）',
    shortLabel: '1~20 + BULL',
    desc: '依序打 1→20（單/雙/三倍皆算）再打紅心收尾，共 21 關',
    includesBull: true,
    ringPrefix: '',
  },
  {
    id: 'double_only',
    label: '純雙倍區（D1~D20）',
    shortLabel: 'DOUBLE ONLY',
    desc: '僅限雙倍區 D1→D20（無紅心），強化結鏢雙倍準度，共 20 關',
    includesBull: false,
    ringPrefix: 'D',
  },
  {
    id: 'triple_only',
    label: '純三倍區（T1~T20）',
    shortLabel: 'TRIPLE ONLY',
    desc: '僅限三倍區 T1→T20（無紅心），高強度三倍控鏢訓練，共 20 關',
    includesBull: false,
    ringPrefix: 'T',
  },
  {
    id: 'single_bull',
    label: '單倍區 + 紅心（S1~S20 + BULL）',
    shortLabel: 'SINGLE + BULL',
    desc: '僅限單倍區 S1→S20（雙/三倍不算）再打紅心收尾，共 21 關',
    includesBull: true,
    ringPrefix: 'S',
  },
  {
    id: 'double_bull',
    label: '雙倍區 + 紅心（D1~D20 + BULL）',
    shortLabel: 'DOUBLE + BULL',
    desc: '僅限雙倍區 D1→D20 再打紅心收尾，完整結鏢繞靶，共 21 關',
    includesBull: true,
    ringPrefix: 'D',
  },
]

export function getAroundTheClockVariantMeta(
  variant?: AroundTheClockVariant,
): AroundTheClockVariantMeta {
  return (
    AROUND_THE_CLOCK_VARIANTS.find((v) => v.id === variant) ??
    AROUND_THE_CLOCK_VARIANTS[0]
  )
}

export function getAroundTheClockTargets(
  variant?: AroundTheClockVariant,
): number[] {
  const nums = Array.from({ length: 20 }, (_, i) => i + 1)
  return getAroundTheClockVariantMeta(variant).includesBull
    ? [...nums, 25]
    : nums
}

export function getAroundTheClockTotalTargets(
  variant?: AroundTheClockVariant,
): number {
  return getAroundTheClockVariantMeta(variant).includesBull ? 21 : 20
}

export function formatAroundTheClockTarget(
  num: number,
  variant?: AroundTheClockVariant,
): string {
  if (num > 25) return 'FINISH!'
  if (num === 25) return 'BULL'
  const { ringPrefix } = getAroundTheClockVariantMeta(variant)
  return `${ringPrefix}${num}`
}

function doesHitMatchClockVariant(
  hit: DartHit,
  variant: AroundTheClockVariant,
): boolean {
  switch (variant) {
    case 'all_bull':
      return true
    case 'single_bull':
      return hit.ring === 'INNER_SINGLE' || hit.ring === 'OUTER_SINGLE'
    case 'double_only':
    case 'double_bull':
      return hit.ring === 'DOUBLE'
    case 'triple_only':
      return hit.ring === 'TRIPLE'
  }
}

export const CRICKET_COUNT_UP_TARGETS = [
  { round: 1, label: '20', targetNumber: 20 },
  { round: 2, label: '19', targetNumber: 19 },
  { round: 3, label: '18', targetNumber: 18 },
  { round: 4, label: '17', targetNumber: 17 },
  { round: 5, label: '16', targetNumber: 16 },
  { round: 6, label: '15', targetNumber: 15 },
  { round: 7, label: 'BULL', targetNumber: 25 },
  { round: 8, label: 'ALL CRICKET', targetNumber: 'ALL' as const },
] as const

export type HalfItTargetKind =
  | { type: 'number'; number: number; label: string }
  | { type: 'double'; label: string }
  | { type: 'triple'; label: string }
  | { type: 'bull'; label: string }

export const HALF_IT_ROUNDS: readonly HalfItTargetKind[] = [
  { type: 'number', number: 15, label: '15' },
  { type: 'number', number: 16, label: '16' },
  { type: 'double', label: 'ANY DOUBLE' },
  { type: 'number', number: 17, label: '17' },
  { type: 'number', number: 18, label: '18' },
  { type: 'triple', label: 'ANY TRIPLE' },
  { type: 'number', number: 19, label: '19' },
  { type: 'number', number: 20, label: '20' },
  { type: 'bull', label: 'BULL' },
]

export function getPracticeMaxRounds(mode: PracticeMode): number {
  switch (mode) {
    case 'count_up':
    case 'cricket_count_up':
    case 'shoot_out':
      return 8
    case 'half_it':
      return HALF_IT_ROUNDS.length // 9
    case 'around_the_clock':
      return 20
  }
}

export function getPracticeModeTitle(mode: PracticeMode): string {
  switch (mode) {
    case 'count_up':
      return 'COUNT-UP'
    case 'cricket_count_up':
      return 'CRICKET COUNT-UP'
    case 'shoot_out':
      return 'SHOOT OUT'
    case 'half_it':
      return 'HALF-IT'
    case 'around_the_clock':
      return 'AROUND THE CLOCK'
  }
}

export function getPracticeRoundTargetLabel(state: PracticeState): string {
  switch (state.practiceMode) {
    case 'count_up':
      return 'ANY TARGET'
    case 'cricket_count_up': {
      const entry =
        CRICKET_COUNT_UP_TARGETS[
          Math.min(state.round - 1, CRICKET_COUNT_UP_TARGETS.length - 1)
        ]
      return entry.label
    }
    case 'shoot_out': {
      const p = state.players[state.currentPlayerIndex]
      return `倍率 ×${p.hitTargets.length + 1}（打未中過的號碼）`
    }
    case 'half_it': {
      const t =
        HALF_IT_ROUNDS[Math.min(state.round - 1, HALF_IT_ROUNDS.length - 1)]
      return t.label
    }
    case 'around_the_clock': {
      const p = state.players[state.currentPlayerIndex]
      return formatAroundTheClockTarget(
        p.clockTarget,
        state.aroundTheClockVariant,
      )
    }
  }
}

export function createPracticeState(options: {
  players: string[]
  practiceMode: PracticeMode
  aroundTheClockVariant?: AroundTheClockVariant
  fatBull: boolean
  starterIndex?: number
}): PracticeState {
  const starter = options.starterIndex ?? 0
  const startScore = options.practiceMode === 'half_it' ? 40 : 0

  return {
    kind: 'practice',
    practiceMode: options.practiceMode,
    aroundTheClockVariant:
      options.practiceMode === 'around_the_clock'
        ? (options.aroundTheClockVariant ?? 'all_bull')
        : undefined,
    fatBull: options.fatBull,
    maxRounds: getPracticeMaxRounds(options.practiceMode),
    players: options.players.map((name) => ({
      name,
      score: startScore,
      dartsThrown: 0,
      totalMarks: 0,
      roundScores: [],
      hitTargets: [],
      clockTarget: 1,
    })),
    currentPlayerIndex: starter,
    round: 1,
    turnDarts: [],
    turnPoints: 0,
    turnMarks: 0,
    turnHitTarget: false,
    turnHalved: false,
    waitingForChange: false,
    winnerIndex: null,
    lastAward: null,
    history: [],
  }
}

export function getPracticePPD(player: PracticePlayerState): number {
  if (player.dartsThrown === 0) return 0
  return player.score / player.dartsThrown
}

export function getPracticeMPR(player: PracticePlayerState): number {
  if (player.dartsThrown === 0) return 0
  return (player.totalMarks / player.dartsThrown) * 3
}

function scoreCricketCountUpDart(
  hit: DartHit,
  round: number,
): { points: number; marks: number; matched: boolean } {
  if (hit.ring === 'MISS') return { points: 0, marks: 0, matched: false }
  const entry =
    CRICKET_COUNT_UP_TARGETS[
      Math.min(round - 1, CRICKET_COUNT_UP_TARGETS.length - 1)
    ]

  const isBull = hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL'
  const isCricketNum = hit.number >= 15 && hit.number <= 20

  if (entry.targetNumber === 'ALL') {
    if (isBull) {
      const marks = hit.ring === 'INNER_BULL' ? 2 : 1
      return { points: marks * 25, marks, matched: true }
    }
    if (isCricketNum) {
      return {
        points: hit.number * hit.multiplier,
        marks: hit.multiplier,
        matched: true,
      }
    }
    return { points: 0, marks: 0, matched: false }
  }

  if (entry.targetNumber === 25) {
    if (isBull) {
      const marks = hit.ring === 'INNER_BULL' ? 2 : 1
      return { points: marks * 25, marks, matched: true }
    }
    return { points: 0, marks: 0, matched: false }
  }

  if (hit.number === entry.targetNumber) {
    return {
      points: hit.number * hit.multiplier,
      marks: hit.multiplier,
      matched: true,
    }
  }
  return { points: 0, marks: 0, matched: false }
}

function scoreHalfItDart(
  hit: DartHit,
  round: number,
  fatBull: boolean,
): { points: number; matched: boolean } {
  if (hit.ring === 'MISS') return { points: 0, matched: false }
  const target =
    HALF_IT_ROUNDS[Math.min(round - 1, HALF_IT_ROUNDS.length - 1)]

  switch (target.type) {
    case 'number':
      if (hit.number === target.number) {
        return { points: hit.number * hit.multiplier, matched: true }
      }
      return { points: 0, matched: false }
    case 'double':
      if (hit.ring === 'DOUBLE') {
        return { points: hit.number * 2, matched: true }
      }
      return { points: 0, matched: false }
    case 'triple':
      if (hit.ring === 'TRIPLE') {
        return { points: hit.number * 3, matched: true }
      }
      return { points: 0, matched: false }
    case 'bull':
      if (hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL') {
        return { points: getHitScore(hit, fatBull), matched: true }
      }
      return { points: 0, matched: false }
  }
}

export function applyPracticeDart(
  state: PracticeState,
  hit: DartHit,
): { state: PracticeState; effect: ThrowEffect } {
  if (state.winnerIndex !== null || state.waitingForChange) {
    return {
      state,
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

  const pIdx = state.currentPlayerIndex
  const players = state.players.map((p, idx) =>
    idx === pIdx
      ? {
          ...p,
          roundScores: [...p.roundScores],
          hitTargets: [...p.hitTargets],
        }
      : p,
  )
  const player = players[pIdx]
  const nextTurnDarts = [...state.turnDarts, hit]

  player.dartsThrown += 1

  let addedPoints = 0
  let addedMarks = 0
  let hitMatched = false
  let finishedImmediately = false

  switch (state.practiceMode) {
    case 'count_up': {
      addedPoints = getHitScore(hit, state.fatBull)
      player.score += addedPoints
      hitMatched = addedPoints > 0
      break
    }

    case 'cricket_count_up': {
      const res = scoreCricketCountUpDart(hit, state.round)
      addedPoints = res.points
      addedMarks = res.marks
      hitMatched = res.matched
      player.score += addedPoints
      player.totalMarks += addedMarks
      break
    }

    case 'shoot_out': {
      if (hit.ring !== 'MISS') {
        const targetKey =
          hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL'
            ? 25
            : hit.number
        if (!player.hitTargets.includes(targetKey)) {
          const multiplier = player.hitTargets.length + 1
          const baseScore = getHitScore(hit, state.fatBull)
          addedPoints = baseScore * multiplier
          player.score += addedPoints
          player.hitTargets.push(targetKey)
          hitMatched = true
        }
      }
      break
    }

    case 'half_it': {
      const res = scoreHalfItDart(hit, state.round, state.fatBull)
      addedPoints = res.points
      hitMatched = res.matched
      player.score += addedPoints
      break
    }

    case 'around_the_clock': {
      if (hit.ring !== 'MISS') {
        const variant = state.aroundTheClockVariant ?? 'all_bull'
        const meta = getAroundTheClockVariantMeta(variant)
        const isBull = hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL'

        if (player.clockTarget === 25 && meta.includesBull && isBull) {
          player.clockTarget = 26
          player.score += 1
          addedPoints = 1
          hitMatched = true
          finishedImmediately = true
        } else if (
          player.clockTarget <= 20 &&
          hit.number === player.clockTarget &&
          doesHitMatchClockVariant(hit, variant)
        ) {
          player.score += 1
          addedPoints = 1
          hitMatched = true
          if (player.clockTarget === 20) {
            if (meta.includesBull) {
              player.clockTarget = 25
            } else {
              player.clockTarget = 26
              finishedImmediately = true
            }
          } else {
            player.clockTarget += 1
          }
        }
      }
      break
    }
  }

  const nextTurnPoints = state.turnPoints + addedPoints
  const nextTurnMarks = state.turnMarks + addedMarks
  const nextTurnHitTarget = state.turnHitTarget || hitMatched

  if (finishedImmediately) {
    player.roundScores.push(nextTurnPoints)
    const award =
      nextTurnDarts.length === 3
        ? evaluateRoundAward(nextTurnDarts, state.fatBull)
        : null
    return {
      state: {
        ...state,
        players,
        turnDarts: nextTurnDarts,
        turnPoints: nextTurnPoints,
        turnMarks: nextTurnMarks,
        turnHitTarget: nextTurnHitTarget,
        waitingForChange: false,
        winnerIndex: pIdx,
        lastAward: award,
        history: [
          ...state.history,
          {
            round: state.round,
            playerIndex: pIdx,
            darts: nextTurnDarts,
            pointsDelta: nextTurnPoints,
            marksDelta: nextTurnMarks,
            busted: false,
            award,
          },
        ],
      },
      effect: {
        busted: false,
        legWon: true,
        matchWon: true,
        turnEnded: true,
        roundTotal: nextTurnPoints,
        roundAward: award,
      },
    }
  }

  const turnEnded = nextTurnDarts.length >= 3
  let turnHalved = false

  // Half-It penalty: if all 3 darts missed this round's target, cut score in half!
  if (turnEnded && state.practiceMode === 'half_it' && !nextTurnHitTarget) {
    player.score = Math.ceil(player.score / 2)
    turnHalved = true
  }

  const award =
    turnEnded && state.practiceMode === 'cricket_count_up'
      ? evaluateCricketRoundAward(nextTurnDarts, nextTurnMarks)
      : turnEnded && state.practiceMode === 'count_up'
        ? evaluateRoundAward(nextTurnDarts, state.fatBull)
        : null

  if (turnEnded) {
    player.roundScores.push(nextTurnPoints)
  }

  // Check if this was the very last dart of the final round for the last player
  const isFinalTurnOfGame =
    turnEnded &&
    state.round >= state.maxRounds &&
    pIdx === players.length - 1

  let winnerIndex: number | null = null
  if (isFinalTurnOfGame) {
    winnerIndex = pickPracticeWinner(players, state.practiceMode)
  }

  return {
    state: {
      ...state,
      players,
      turnDarts: nextTurnDarts,
      turnPoints: nextTurnPoints,
      turnMarks: nextTurnMarks,
      turnHitTarget: nextTurnHitTarget,
      turnHalved,
      waitingForChange: turnEnded && winnerIndex === null,
      winnerIndex,
      lastAward: award,
      history: turnEnded
        ? [
            ...state.history,
            {
              round: state.round,
              playerIndex: pIdx,
              darts: nextTurnDarts,
              pointsDelta: nextTurnPoints,
              marksDelta: nextTurnMarks,
              busted: turnHalved,
              award,
            },
          ]
        : state.history,
    },
    effect: {
      busted: turnHalved,
      legWon: winnerIndex !== null,
      matchWon: winnerIndex !== null,
      turnEnded,
      roundTotal: nextTurnPoints,
      roundMarks: nextTurnMarks,
      roundAward: award,
      cricketMarksAdded: addedMarks,
    },
  }
}

function pickPracticeWinner(
  players: PracticePlayerState[],
  mode: PracticeMode,
): number {
  let bestIdx = 0
  for (let i = 1; i < players.length; i++) {
    const a = players[i]
    const b = players[bestIdx]
    if (mode === 'around_the_clock') {
      if (a.score > b.score) bestIdx = i
    } else if (a.score > b.score) {
      bestIdx = i
    }
  }
  return bestIdx
}

export function advancePracticeTurn(
  state: PracticeState,
  starterIndex = 0,
): PracticeState {
  if (state.winnerIndex !== null) return state

  const pIdx = state.currentPlayerIndex
  const players = state.players.map((p, idx) =>
    idx === pIdx
      ? {
          ...p,
          roundScores: [...p.roundScores],
          hitTargets: [...p.hitTargets],
        }
      : p,
  )
  let history = state.history

  if (!state.waitingForChange) {
    const currentPlayer = players[pIdx]
    let halved = false
    if (state.practiceMode === 'half_it' && !state.turnHitTarget) {
      currentPlayer.score = Math.ceil(currentPlayer.score / 2)
      halved = true
    }
    currentPlayer.roundScores.push(state.turnPoints)
    history = [
      ...history,
      {
        round: state.round,
        playerIndex: pIdx,
        darts: state.turnDarts,
        pointsDelta: state.turnPoints,
        marksDelta: state.turnMarks,
        busted: halved,
        award: null,
      },
    ]
  }

  const nextPlayerIndex = (pIdx + 1) % players.length
  const completedFullRound = nextPlayerIndex === starterIndex
  const nextRound = completedFullRound ? state.round + 1 : state.round

  if (state.maxRounds > 0 && nextRound > state.maxRounds) {
    return {
      ...state,
      players,
      history,
      turnDarts: [],
      turnPoints: 0,
      turnMarks: 0,
      turnHitTarget: false,
      turnHalved: false,
      waitingForChange: false,
      winnerIndex: pickPracticeWinner(players, state.practiceMode),
    }
  }

  return {
    ...state,
    players,
    history,
    currentPlayerIndex: nextPlayerIndex,
    round: nextRound,
    turnDarts: [],
    turnPoints: 0,
    turnMarks: 0,
    turnHitTarget: false,
    turnHalved: false,
    waitingForChange: false,
    lastAward: null,
  }
}
