import type { DartHit } from '../board/types'
import { evaluateCricketRoundAward } from './awards'
import {
  CRICKET_TARGETS,
  type CricketPlayerState,
  type CricketState,
  type CricketTarget,
  type CricketVariant,
  type ThrowEffect,
} from './types'

function createEmptyMarks(): Record<CricketTarget, number> {
  return {
    20: 0,
    19: 0,
    18: 0,
    17: 0,
    16: 0,
    15: 0,
    25: 0,
  }
}

export function createCricketState(options: {
  players: string[]
  variant: CricketVariant
  maxRounds: number
  starterIndex?: number
}): CricketState {
  const starter = options.starterIndex ?? 0
  return {
    kind: 'cricket',
    variant: options.variant,
    maxRounds: options.maxRounds,
    players: options.players.map((name) => ({
      name,
      score: 0,
      marks: createEmptyMarks(),
      dartsThrown: 0,
      totalMarks: 0,
      roundsCompleted: 0,
    })),
    currentPlayerIndex: starter,
    round: 1,
    turnDarts: [],
    turnMarks: 0,
    turnPoints: 0,
    waitingForChange: false,
    winnerIndex: null,
    lastAward: null,
    history: [],
  }
}

export function getCricketTargetFromHit(hit: DartHit): {
  target: CricketTarget
  marks: number
} | null {
  if (hit.ring === 'MISS') return null
  if (hit.ring === 'OUTER_BULL') return { target: 25, marks: 1 }
  if (hit.ring === 'INNER_BULL') return { target: 25, marks: 2 }
  if (hit.number >= 15 && hit.number <= 20) {
    return { target: hit.number as CricketTarget, marks: hit.multiplier }
  }
  return null
}

export function isTargetClosedByAll(
  players: CricketPlayerState[],
  target: CricketTarget,
): boolean {
  // In Solo Cricket there is no opponent to close the target against you,
  // so an opened target stays OPEN (scoring) rather than turning dead/closed.
  if (players.length <= 1) return false
  return players.every((p) => p.marks[target] >= 3)
}

export function hasClosedAllTargets(player: CricketPlayerState): boolean {
  return CRICKET_TARGETS.every((t) => player.marks[t] >= 3)
}

export function getCricketMPR(player: CricketPlayerState): number {
  if (player.dartsThrown === 0) return 0
  return (player.totalMarks / player.dartsThrown) * 3
}

function checkCricketWinner(
  players: CricketPlayerState[],
  variant: CricketVariant,
  activePlayerIndex: number,
): number | null {
  const player = players[activePlayerIndex]
  if (!hasClosedAllTargets(player)) return null

  // Single player or No Score mode: closing all 7 targets wins immediately
  if (players.length === 1 || variant === 'noscore') {
    return activePlayerIndex
  }

  if (variant === 'standard') {
    const isLeadingOrTied = players.every(
      (other, idx) => idx === activePlayerIndex || player.score >= other.score,
    )
    return isLeadingOrTied ? activePlayerIndex : null
  }

  // Cut-Throat: lowest score wins!
  const isLowestOrTied = players.every(
    (other, idx) => idx === activePlayerIndex || player.score <= other.score,
  )
  return isLowestOrTied ? activePlayerIndex : null
}

export function applyCricketDart(
  state: CricketState,
  hit: DartHit,
): { state: CricketState; effect: ThrowEffect } {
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
        cricketMarksAdded: 0,
      },
    }
  }

  const pIdx = state.currentPlayerIndex
  const players = state.players.map((p) => ({
    ...p,
    marks: { ...p.marks },
  }))
  const player = players[pIdx]
  const nextTurnDarts = [...state.turnDarts, hit]

  player.dartsThrown += 1

  let effectiveMarks = 0
  let pointsDelta = 0

  const parsed = getCricketTargetFromHit(hit)
  if (parsed) {
    const { target, marks } = parsed
    const everyoneClosed = isTargetClosedByAll(players, target)

    if (!everyoneClosed) {
      const prevMarks = player.marks[target]
      const marksNeededToClose = Math.max(0, 3 - prevMarks)
      const closingMarks = Math.min(marks, marksNeededToClose)
      const overflowMarks = marks - closingMarks

      player.marks[target] = prevMarks + closingMarks
      effectiveMarks += closingMarks

      if (overflowMarks > 0 && state.variant !== 'noscore') {
        const pointValue = target === 25 ? 25 : target

        if (players.length === 1 && state.variant === 'standard') {
          // Solo Standard Cricket: hitting an opened target scores points & marks
          effectiveMarks += overflowMarks
          const addedPoints = overflowMarks * pointValue
          pointsDelta = addedPoints
          player.score += addedPoints
        } else {
          const unclosedOpponents = players.filter(
            (other, idx) => idx !== pIdx && other.marks[target] < 3,
          )

          if (unclosedOpponents.length > 0) {
            effectiveMarks += overflowMarks
            const addedPoints = overflowMarks * pointValue
            pointsDelta = addedPoints

            if (state.variant === 'standard') {
              player.score += addedPoints
            } else if (state.variant === 'cutthroat') {
              for (const opp of unclosedOpponents) {
                opp.score += addedPoints
              }
            }
          }
        }
      }

      player.totalMarks += effectiveMarks
    }
  }

  const nextTurnMarks = state.turnMarks + effectiveMarks
  const nextTurnPoints = state.turnPoints + pointsDelta
  const winnerIndex = checkCricketWinner(players, state.variant, pIdx)

  if (winnerIndex !== null) {
    player.roundsCompleted += 1
    const award =
      nextTurnDarts.length === 3
        ? evaluateCricketRoundAward(nextTurnDarts, nextTurnMarks)
        : null
    return {
      state: {
        ...state,
        players,
        turnDarts: nextTurnDarts,
        turnMarks: nextTurnMarks,
        turnPoints: nextTurnPoints,
        waitingForChange: false,
        winnerIndex,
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
        matchWon: false,
        turnEnded: true,
        roundTotal: nextTurnPoints,
        roundMarks: nextTurnMarks,
        roundAward: award,
        cricketMarksAdded: effectiveMarks,
      },
    }
  }

  const turnEnded = nextTurnDarts.length >= 3
  const award = turnEnded
    ? evaluateCricketRoundAward(nextTurnDarts, nextTurnMarks)
    : null
  if (turnEnded) {
    player.roundsCompleted += 1
  }

  return {
    state: {
      ...state,
      players,
      turnDarts: nextTurnDarts,
      turnMarks: nextTurnMarks,
      turnPoints: nextTurnPoints,
      waitingForChange: turnEnded,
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
              busted: false,
              award,
            },
          ]
        : state.history,
    },
    effect: {
      busted: false,
      legWon: false,
      matchWon: false,
      turnEnded,
      roundTotal: nextTurnPoints,
      roundMarks: nextTurnMarks,
      roundAward: award,
      cricketMarksAdded: effectiveMarks,
    },
  }
}

export function advanceCricketTurn(
  state: CricketState,
  starterIndex = 0,
): CricketState {
  if (state.winnerIndex !== null) return state

  const pIdx = state.currentPlayerIndex
  const players = state.players.map((p) => ({
    ...p,
    marks: { ...p.marks },
  }))
  let history = state.history

  if (!state.waitingForChange) {
    players[pIdx].roundsCompleted += 1
    history = [
      ...history,
      {
        round: state.round,
        playerIndex: pIdx,
        darts: state.turnDarts,
        pointsDelta: state.turnPoints,
        marksDelta: state.turnMarks,
        busted: false,
        award: null,
      },
    ]
  }

  const nextPlayerIndex = (pIdx + 1) % players.length
  const completedFullRound = nextPlayerIndex === starterIndex
  const nextRound = completedFullRound ? state.round + 1 : state.round

  if (state.maxRounds > 0 && nextRound > state.maxRounds) {
    let bestIdx = 0
    for (let i = 1; i < players.length; i++) {
      const a = players[i]
      const b = players[bestIdx]
      if (state.variant === 'cutthroat') {
        if (
          a.score < b.score ||
          (a.score === b.score && a.totalMarks > b.totalMarks)
        ) {
          bestIdx = i
        }
      } else {
        if (
          a.score > b.score ||
          (a.score === b.score && a.totalMarks > b.totalMarks)
        ) {
          bestIdx = i
        }
      }
    }
    return {
      ...state,
      players,
      history,
      turnDarts: [],
      turnMarks: 0,
      turnPoints: 0,
      waitingForChange: false,
      winnerIndex: bestIdx,
    }
  }

  return {
    ...state,
    players,
    history,
    currentPlayerIndex: nextPlayerIndex,
    round: nextRound,
    turnDarts: [],
    turnMarks: 0,
    turnPoints: 0,
    waitingForChange: false,
    lastAward: null,
  }
}
