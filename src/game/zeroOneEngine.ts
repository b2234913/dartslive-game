import { getHitScore, type DartHit } from '../board/types'
import { evaluateRoundAward } from './awards'
import type {
  InOutRule,
  ThrowEffect,
  ZeroOneStartScore,
  ZeroOneState,
} from './types'

export function isValidInOutHit(hit: DartHit, rule: InOutRule): boolean {
  if (hit.ring === 'MISS') return false
  if (rule === 'open') return true
  if (rule === 'double') {
    return hit.ring === 'DOUBLE' || hit.ring === 'INNER_BULL'
  }
  // Master In / Out: Double, Triple, Outer Bull, or Inner Bull
  return (
    hit.ring === 'DOUBLE' ||
    hit.ring === 'TRIPLE' ||
    hit.ring === 'OUTER_BULL' ||
    hit.ring === 'INNER_BULL'
  )
}

export function createZeroOneState(options: {
  players: string[]
  startScore: ZeroOneStartScore
  inRule: InOutRule
  outRule: InOutRule
  fatBull: boolean
  maxRounds: number
  starterIndex?: number
}): ZeroOneState {
  const starter = options.starterIndex ?? 0
  return {
    kind: '01',
    startScore: options.startScore,
    inRule: options.inRule,
    outRule: options.outRule,
    fatBull: options.fatBull,
    maxRounds: options.maxRounds,
    players: options.players.map((name) => ({
      name,
      score: options.startScore,
      hasEntered: options.inRule === 'open',
      dartsThrown: 0,
      pointsScored: 0,
      roundScores: [],
    })),
    currentPlayerIndex: starter,
    round: 1,
    turnDarts: [],
    turnStartScore: options.startScore,
    turnStartEntered: options.inRule === 'open',
    turnBusted: false,
    waitingForChange: false,
    winnerIndex: null,
    lastAward: null,
    history: [],
  }
}

export function getZeroOnePPD(player: ZeroOneState['players'][number]): number {
  if (player.dartsThrown === 0) return 0
  return player.pointsScored / player.dartsThrown
}

export function getZeroOnePPR(player: ZeroOneState['players'][number]): number {
  return getZeroOnePPD(player) * 3
}

export function applyZeroOneDart(
  state: ZeroOneState,
  hit: DartHit,
): { state: ZeroOneState; effect: ThrowEffect } {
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
  const players = state.players.map((p, idx) => (idx === pIdx ? { ...p } : p))
  const player = players[pIdx]
  const nextTurnDarts = [...state.turnDarts, hit]

  player.dartsThrown += 1

  // Check In Rule if player hasn't entered yet
  let enteredNow = player.hasEntered
  if (!enteredNow) {
    if (isValidInOutHit(hit, state.inRule)) {
      enteredNow = true
      player.hasEntered = true
    } else {
      // Valid dart thrown, 0 points counted until entered
      const turnEnded = nextTurnDarts.length >= 3
      const roundTotal = state.turnStartScore - player.score
      const award = turnEnded
        ? evaluateRoundAward(nextTurnDarts, state.fatBull)
        : null
      if (turnEnded) {
        player.roundScores = [...player.roundScores, roundTotal]
      }
      return {
        state: {
          ...state,
          players,
          turnDarts: nextTurnDarts,
          waitingForChange: turnEnded,
          lastAward: award,
          history: turnEnded
            ? [
                ...state.history,
                {
                  round: state.round,
                  playerIndex: pIdx,
                  darts: nextTurnDarts,
                  pointsDelta: roundTotal,
                  marksDelta: 0,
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
          roundTotal,
          roundAward: award,
        },
      }
    }
  }

  const hitPoints = getHitScore(hit, state.fatBull)
  const tentativeScore = player.score - hitPoints

  // Bust checks
  const requiresSpecialOut =
    state.outRule === 'double' || state.outRule === 'master'
  const isBust =
    tentativeScore < 0 ||
    (requiresSpecialOut && tentativeScore === 1) ||
    (tentativeScore === 0 && !isValidInOutHit(hit, state.outRule))

  if (isBust) {
    // Revert points scored earlier in this same turn
    const revertedPointsThisTurn = state.turnStartScore - player.score
    player.pointsScored = Math.max(0, player.pointsScored - revertedPointsThisTurn)
    player.score = state.turnStartScore
    player.hasEntered = state.turnStartEntered
    player.roundScores = [...player.roundScores, 0]

    return {
      state: {
        ...state,
        players,
        turnDarts: nextTurnDarts,
        turnBusted: true,
        waitingForChange: true,
        lastAward: null,
        history: [
          ...state.history,
          {
            round: state.round,
            playerIndex: pIdx,
            darts: nextTurnDarts,
            pointsDelta: 0,
            marksDelta: 0,
            busted: true,
            award: null,
          },
        ],
      },
      effect: {
        busted: true,
        legWon: false,
        matchWon: false,
        turnEnded: true,
        roundTotal: 0,
        roundAward: null,
      },
    }
  }

  // Valid scoring dart
  player.score = tentativeScore
  player.pointsScored += hitPoints
  const roundTotal = state.turnStartScore - player.score

  // Exact zero checkout -> LEG WON!
  if (player.score === 0) {
    const award =
      nextTurnDarts.length === 3
        ? evaluateRoundAward(nextTurnDarts, state.fatBull)
        : null
    player.roundScores = [...player.roundScores, roundTotal]

    return {
      state: {
        ...state,
        players,
        turnDarts: nextTurnDarts,
        waitingForChange: false,
        winnerIndex: pIdx,
        lastAward: award,
        history: [
          ...state.history,
          {
            round: state.round,
            playerIndex: pIdx,
            darts: nextTurnDarts,
            pointsDelta: roundTotal,
            marksDelta: 0,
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
        roundTotal,
        roundAward: award,
      },
    }
  }

  const turnEnded = nextTurnDarts.length >= 3
  const award = turnEnded
    ? evaluateRoundAward(nextTurnDarts, state.fatBull)
    : null
  if (turnEnded) {
    player.roundScores = [...player.roundScores, roundTotal]
  }

  return {
    state: {
      ...state,
      players,
      turnDarts: nextTurnDarts,
      waitingForChange: turnEnded,
      lastAward: award,
      history: turnEnded
        ? [
            ...state.history,
            {
              round: state.round,
              playerIndex: pIdx,
              darts: nextTurnDarts,
              pointsDelta: roundTotal,
              marksDelta: 0,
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
      roundTotal,
      roundAward: award,
    },
  }
}

export function advanceZeroOneTurn(
  state: ZeroOneState,
  starterIndex = 0,
): ZeroOneState {
  if (state.winnerIndex !== null) return state

  const pIdx = state.currentPlayerIndex
  const players = state.players.map((p, idx) => (idx === pIdx ? { ...p } : p))
  const currentPlayer = players[pIdx]
  let history = state.history

  // If player pressed CHANGE before throwing 3 darts, finalize their partial turn
  if (!state.waitingForChange) {
    const roundTotal = state.turnStartScore - currentPlayer.score
    currentPlayer.roundScores = [...currentPlayer.roundScores, roundTotal]
    history = [
      ...history,
      {
        round: state.round,
        playerIndex: pIdx,
        darts: state.turnDarts,
        pointsDelta: roundTotal,
        marksDelta: 0,
        busted: false,
        award: null,
      },
    ]
  }

  const nextPlayerIndex = (pIdx + 1) % players.length
  const completedFullRound = nextPlayerIndex === starterIndex
  const nextRound = completedFullRound ? state.round + 1 : state.round

  // Check max rounds limit (lowest remaining score wins)
  if (state.maxRounds > 0 && nextRound > state.maxRounds) {
    let bestIdx = 0
    for (let i = 1; i < players.length; i++) {
      if (players[i].score < players[bestIdx].score) {
        bestIdx = i
      } else if (
        players[i].score === players[bestIdx].score &&
        getZeroOnePPD(players[i]) > getZeroOnePPD(players[bestIdx])
      ) {
        bestIdx = i
      }
    }
    return {
      ...state,
      players,
      history,
      turnDarts: [],
      turnBusted: false,
      waitingForChange: false,
      winnerIndex: bestIdx,
    }
  }

  const nextPlayer = players[nextPlayerIndex]
  return {
    ...state,
    players,
    history,
    currentPlayerIndex: nextPlayerIndex,
    round: nextRound,
    turnDarts: [],
    turnStartScore: nextPlayer.score,
    turnStartEntered: nextPlayer.hasEntered,
    turnBusted: false,
    waitingForChange: false,
    lastAward: null,
  }
}
