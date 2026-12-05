import { getHitScore, type DartHit } from '../board/types'
import { evaluateRoundAward } from './awards'
import type {
  PartyMode,
  PartyPlayerState,
  PartyState,
  TerritoryCell,
  ThrowEffect,
  TurnRecord,
} from './types'

export const PARTY_NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1)
export const TERRITORY_KEYS = [...PARTY_NUMBERS, 25]

export function getPartyModeTitle(mode: PartyMode): string {
  switch (mode) {
    case 'pirate_barrel':
      return 'PIRATE SHIP'
    case 'brick_breaker':
      return 'BRICK BREAKER'
    case 'territory':
      return 'TERRITORY WAR'
    case 'bomb_panic':
      return 'BOMB PANIC'
  }
}

export function getPartyModeChineseName(mode: PartyMode): string {
  switch (mode) {
    case 'pirate_barrel':
      return '海盜船危機一髮'
    case 'brick_breaker':
      return '霓虹射磚塊'
    case 'territory':
      return '搶地盤大作戰'
    case 'bomb_panic':
      return '定時爆彈傳遞'
  }
}

export function getPartyMaxRounds(mode: PartyMode): number {
  switch (mode) {
    case 'pirate_barrel':
      return 12
    case 'brick_breaker':
      return 10
    case 'territory':
      return 8
    case 'bomb_panic':
      return 12
  }
}

export interface CreatePartyOptions {
  partyMode: PartyMode
  players: string[]
  fatBull?: boolean
  rng?: () => number
}

export function createPartyState(options: CreatePartyOptions): PartyState {
  const rng = options.rng ?? Math.random
  const names = options.players.length > 0 ? options.players : ['Player 1']

  const players: PartyPlayerState[] = names.map((name) => ({
    name,
    score: 0,
    dartsThrown: 0,
    specialCount: 0,
  }))

  const brickHp: Record<number, number> = {}
  for (const n of PARTY_NUMBERS) {
    brickHp[n] = 3
  }

  const territories: Record<number, TerritoryCell> = {}
  for (const key of TERRITORY_KEYS) {
    territories[key] = { ownerIndex: null, shields: 0 }
  }

  const pirateBombNumber = 1 + Math.floor(rng() * 20)
  const bombLimit = 220 + Math.floor(rng() * 101) // 220..320 secret threshold

  return {
    kind: 'party',
    partyMode: options.partyMode,
    fatBull: options.fatBull ?? true,
    maxRounds: getPartyMaxRounds(options.partyMode),
    players,
    currentPlayerIndex: 0,
    round: 1,
    turnDarts: [],
    turnPoints: 0,
    waitingForChange: false,
    winnerIndex: null,
    loserIndex: null,
    lastAward: null,
    lastActionBanner: null,
    triggeredBoom: false,
    triggeredSmash: false,
    history: [],
    pirateBombNumber,
    pirateStabbed: [],
    pirateRevealedSafe: [],
    brickHp,
    lastHitBricks: [],
    territories,
    lastClaimedTerritory: null,
    bombPressure: 0,
    bombLimit,
  }
}

function pickWinnerByScore(
  players: PartyPlayerState[],
  preferSpecialFirst = false,
  excludeIndex?: number,
): number {
  let bestIdx = 0
  let initialized = false

  for (let i = 0; i < players.length; i++) {
    if (excludeIndex !== undefined && i === excludeIndex) continue
    if (!initialized) {
      bestIdx = i
      initialized = true
      continue
    }
    const cur = players[i]
    const best = players[bestIdx]
    if (preferSpecialFirst) {
      if (
        cur.specialCount > best.specialCount ||
        (cur.specialCount === best.specialCount && cur.score > best.score)
      ) {
        bestIdx = i
      }
    } else if (cur.score > best.score) {
      bestIdx = i
    }
  }
  return bestIdx
}

function recalculateTerritoryScores(
  players: PartyPlayerState[],
  territories: Record<number, TerritoryCell>,
): PartyPlayerState[] {
  const counts = players.map(() => 0)
  const shieldsSum = players.map(() => 0)

  for (const key of TERRITORY_KEYS) {
    const cell = territories[key]
    if (cell && cell.ownerIndex !== null && cell.ownerIndex < players.length) {
      counts[cell.ownerIndex] += 1
      shieldsSum[cell.ownerIndex] += cell.shields
    }
  }

  return players.map((p, idx) => ({
    ...p,
    specialCount: counts[idx],
    score: counts[idx] * 100 + shieldsSum[idx] * 20,
  }))
}

export function applyPartyDart(
  state: PartyState,
  hit: DartHit,
  rng: () => number = Math.random,
): { state: PartyState; effect: ThrowEffect } {
  if (state.winnerIndex !== null || state.waitingForChange) {
    return {
      state,
      effect: {
        busted: false,
        legWon: false,
        matchWon: false,
        turnEnded: false,
        roundTotal: state.turnPoints,
        roundAward: null,
      },
    }
  }

  const idx = state.currentPlayerIndex
  const players = state.players.map((p) => ({ ...p }))
  const active = players[idx]
  active.dartsThrown += 1

  const nextTurnDarts = [...state.turnDarts, hit]
  let deltaPoints = 0
  let lastActionBanner: string | null = null
  let triggeredBoom = false
  let triggeredSmash = false
  let winnerIndex: number | null = null
  let loserIndex: number | null = null

  let pirateStabbed = [...state.pirateStabbed]
  let pirateRevealedSafe = [...state.pirateRevealedSafe]
  const brickHp: Record<number, number> = { ...state.brickHp }
  let lastHitBricks: number[] = []
  const territories: Record<number, TerritoryCell> = {}
  for (const key of TERRITORY_KEYS) {
    territories[key] = { ...state.territories[key] }
  }
  let lastClaimedTerritory: number | null = null
  let bombPressure = state.bombPressure

  // === MODE 1: PIRATE BARREL (海盜船危機一髮) ===
  if (state.partyMode === 'pirate_barrel') {
    if (hit.ring === 'MISS') {
      lastActionBanner = 'MISS！沒插到船身孔位'
    } else if (hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL') {
      deltaPoints = hit.ring === 'INNER_BULL' ? 400 : 300
      active.score += deltaPoints
      // Eliminate up to 2 unstabbed safe slots to crank up danger for the next player!
      const safeCandidates = PARTY_NUMBERS.filter(
        (n) =>
          n !== state.pirateBombNumber &&
          !pirateStabbed.includes(n) &&
          !pirateRevealedSafe.includes(n),
      )
      const eliminateCount = Math.min(2, safeCandidates.length)
      const cleared: number[] = []
      for (let i = 0; i < eliminateCount; i++) {
        const pick = Math.floor(rng() * safeCandidates.length)
        const chosen = safeCandidates.splice(pick, 1)[0]
        if (chosen !== undefined) {
          pirateStabbed.push(chosen)
          pirateRevealedSafe.push(chosen)
          cleared.push(chosen)
        }
      }
      triggeredSmash = cleared.length > 0
      lastActionBanner =
        cleared.length > 0
          ? `🎯 BULL 幸運護盾！+${deltaPoints} 並排除安全孔 ${cleared.map((n) => `#${n}`).join(' ')}`
          : `🎯 BULL 幸運護盾！+${deltaPoints}`
    } else {
      const num = hit.number
      if (num === state.pirateBombNumber) {
        triggeredBoom = true
        loserIndex = idx
        winnerIndex =
          players.length > 1
            ? pickWinnerByScore(players, false, idx)
            : 0
        lastActionBanner = `💥 BOOM!! ${active.name} 踩中機關 #${num}，海盜噴飛啦！`
      } else if (pirateStabbed.includes(num)) {
        lastActionBanner = `孔位 #${num} 已經插劍了，安全過關！`
      } else {
        pirateStabbed.push(num)
        deltaPoints = 100 * hit.multiplier
        active.score += deltaPoints
        active.specialCount += 1
        lastActionBanner = `⚔️ 插劍 #${num} 安全！+${deltaPoints}`
      }
    }

    // All 19 safe slots cleared -> survivor jackpot!
    if (winnerIndex === null && pirateStabbed.length >= 19) {
      deltaPoints += 500
      active.score += 500
      winnerIndex = pickWinnerByScore(players, false)
      lastActionBanner = `🏴‍☠️ 全部安全孔清空！${active.name} 獲得 +500 船長大獎！`
    }
  }

  // === MODE 2: BRICK BREAKER (霓虹射磚塊) ===
  else if (state.partyMode === 'brick_breaker') {
    if (hit.ring === 'MISS') {
      lastActionBanner = 'MISS！球飛出牆外'
    } else if (hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL') {
      const alive = PARTY_NUMBERS.filter((n) => brickHp[n] > 0)
      const dmgPerBrick = hit.ring === 'INNER_BULL' ? 2 : 1
      const targets: number[] = []
      const pool = [...alive]
      for (let i = 0; i < Math.min(3, pool.length); i++) {
        const pick = Math.floor(rng() * pool.length)
        targets.push(pool.splice(pick, 1)[0])
      }
      let brokenNow = 0
      for (const n of targets) {
        const actual = Math.min(brickHp[n], dmgPerBrick)
        brickHp[n] -= actual
        deltaPoints += actual * 50
        if (brickHp[n] === 0) {
          deltaPoints += 200
          active.specialCount += 1
          brokenNow += 1
        }
      }
      active.score += deltaPoints
      lastHitBricks = targets
      triggeredSmash = brokenNow > 0
      lastActionBanner =
        targets.length > 0
          ? `⚡ BULL 雷射轟炸 ${targets.map((n) => `#${n}`).join(' ')}！+${deltaPoints}`
          : '⚡ 所有磚塊皆已擊碎！'
    } else {
      const n = hit.number
      const curHp = brickHp[n] ?? 0
      if (curHp <= 0) {
        lastActionBanner = `磚塊 #${n} 早已粉碎！`
      } else {
        const dmg = Math.min(curHp, hit.multiplier)
        brickHp[n] = curHp - dmg
        const broke = brickHp[n] === 0
        deltaPoints = dmg * 50 + (broke ? 200 : 0)
        active.score += deltaPoints
        lastHitBricks = [n]
        if (broke) {
          active.specialCount += 1
          triggeredSmash = true
          lastActionBanner = `💥 擊碎磚塊 #${n}！+${deltaPoints}`
        } else {
          lastActionBanner = `🔨 命中磚塊 #${n} (-${dmg} HP) +${deltaPoints}`
        }
      }
    }

    const remainingBricks = PARTY_NUMBERS.filter((n) => brickHp[n] > 0).length
    if (remainingBricks === 0) {
      winnerIndex = pickWinnerByScore(players, false)
      lastActionBanner = `🏆 全部 20 塊磚牆完全擊破！`
    }
  }

  // === MODE 3: TERRITORY WAR (搶地盤大作戰) ===
  else if (state.partyMode === 'territory') {
    if (hit.ring === 'MISS') {
      lastActionBanner = 'MISS！沒佔領任何領地'
    } else {
      const key =
        hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL'
          ? 25
          : hit.number
      const strength =
        hit.ring === 'INNER_BULL'
          ? 3
          : hit.ring === 'OUTER_BULL'
            ? 2
            : hit.multiplier
      const cell = territories[key]
      const label = key === 25 ? 'BULL' : `#${key}`
      lastClaimedTerritory = key

      if (cell.ownerIndex === null) {
        territories[key] = { ownerIndex: idx, shields: strength }
        triggeredSmash = true
        lastActionBanner = `🚩 佔領領地 ${label}（護盾 ${strength}）！`
      } else if (cell.ownerIndex === idx) {
        const nextShields = Math.min(3, cell.shields + strength)
        territories[key] = { ownerIndex: idx, shields: nextShields }
        lastActionBanner = `🛡️ 強化領地 ${label}（護盾 ${nextShields}）！`
      } else if (strength >= cell.shields) {
        const newShields = Math.min(
          3,
          Math.max(1, strength - cell.shields + 1),
        )
        const prevOwnerName = players[cell.ownerIndex]?.name ?? ''
        territories[key] = { ownerIndex: idx, shields: newShields }
        triggeredSmash = true
        lastActionBanner = `⚔️ 搶走 ${prevOwnerName} 的領地 ${label}！`
      } else {
        territories[key] = {
          ownerIndex: cell.ownerIndex,
          shields: cell.shields - strength,
        }
        lastActionBanner = `💥 削弱領地 ${label} 護盾 (-${strength})`
      }

      // Bonus: D-BULL steals 1 extra random opponent territory!
      if (hit.ring === 'INNER_BULL') {
        const enemyTiles = PARTY_NUMBERS.filter(
          (n) =>
            territories[n].ownerIndex !== null &&
            territories[n].ownerIndex !== idx,
        )
        if (enemyTiles.length > 0) {
          const stolen =
            enemyTiles[Math.floor(rng() * enemyTiles.length)]
          territories[stolen] = { ownerIndex: idx, shields: 1 }
          triggeredSmash = true
          lastActionBanner = `👑 D-BULL 雙重掠奪！順手奪取領地 #${stolen}！`
        }
      }

      const prevScore = active.score
      const updatedPlayers = recalculateTerritoryScores(players, territories)
      for (let i = 0; i < players.length; i++) {
        players[i] = updatedPlayers[i]
      }
      deltaPoints = Math.max(0, players[idx].score - prevScore)
    }
  }

  // === MODE 4: BOMB PANIC (定時爆彈傳遞) ===
  else if (state.partyMode === 'bomb_panic') {
    if (hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL') {
      const cool = hit.ring === 'INNER_BULL' ? 40 : 25
      bombPressure = Math.max(0, bombPressure - cool)
      deltaPoints = 100
      active.score += deltaPoints
      active.specialCount += 1
      triggeredSmash = true
      lastActionBanner = `❄️ BULL 冷凍減壓 -${cool}！炸彈降溫！`
    } else if (hit.ring === 'MISS') {
      bombPressure += 25
      lastActionBanner = '⚠️ MISS 懲罰！炸彈壓力暴增 +25！'
    } else {
      const pts = getHitScore(hit, state.fatBull)
      bombPressure += pts
      deltaPoints = pts
      active.score += pts
      lastActionBanner = `💣 炸彈壓力 +${pts}！（小心隨時會炸！）`
    }

    if (bombPressure >= state.bombLimit) {
      triggeredBoom = true
      loserIndex = idx
      winnerIndex =
        players.length > 1
          ? pickWinnerByScore(players, false, idx)
          : 0
      lastActionBanner = `💥 BOOM!! ${active.name} 引爆炸彈（臨界點 ${state.bombLimit}）！`
    }
  }

  const nextTurnPoints = state.turnPoints + deltaPoints
  const turnEnded = nextTurnDarts.length >= 3 || winnerIndex !== null
  const roundAward =
    turnEnded && winnerIndex === null && nextTurnDarts.length === 3
      ? evaluateRoundAward(nextTurnDarts, state.fatBull)
      : null

  let history = state.history
  if (winnerIndex !== null) {
    const rec: TurnRecord = {
      round: state.round,
      playerIndex: idx,
      darts: nextTurnDarts,
      pointsDelta: nextTurnPoints,
      marksDelta: 0,
      busted: triggeredBoom,
      award: roundAward,
    }
    history = [...state.history, rec]
  }

  return {
    state: {
      ...state,
      players,
      turnDarts: nextTurnDarts,
      turnPoints: nextTurnPoints,
      waitingForChange: turnEnded,
      winnerIndex,
      loserIndex,
      lastAward: roundAward,
      lastActionBanner,
      triggeredBoom,
      triggeredSmash,
      history,
      pirateStabbed,
      pirateRevealedSafe,
      brickHp,
      lastHitBricks,
      territories,
      lastClaimedTerritory,
      bombPressure,
    },
    effect: {
      busted: triggeredBoom,
      legWon: winnerIndex !== null,
      matchWon: false,
      turnEnded,
      roundTotal: nextTurnPoints,
      roundAward,
    },
  }
}

export function advancePartyTurn(state: PartyState): PartyState {
  if (state.winnerIndex !== null) return state

  const rec: TurnRecord = {
    round: state.round,
    playerIndex: state.currentPlayerIndex,
    darts: state.turnDarts,
    pointsDelta: state.turnPoints,
    marksDelta: 0,
    busted: false,
    award: state.lastAward,
  }
  const history = [...state.history, rec]

  const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length
  const nextRound = nextPlayerIndex === 0 ? state.round + 1 : state.round

  if (state.maxRounds > 0 && nextRound > state.maxRounds) {
    const winnerIndex = pickWinnerByScore(
      state.players,
      state.partyMode === 'territory',
    )
    return {
      ...state,
      history,
      turnDarts: [],
      turnPoints: 0,
      waitingForChange: true,
      winnerIndex,
      lastAward: null,
      triggeredBoom: false,
      triggeredSmash: false,
    }
  }

  return {
    ...state,
    history,
    currentPlayerIndex: nextPlayerIndex,
    round: nextRound,
    turnDarts: [],
    turnPoints: 0,
    waitingForChange: false,
    lastAward: null,
    lastActionBanner: null,
    triggeredBoom: false,
    triggeredSmash: false,
    lastHitBricks: [],
    lastClaimedTerritory: null,
  }
}
