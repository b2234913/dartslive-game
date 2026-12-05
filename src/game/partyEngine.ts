import { BOARD_NUMBERS_CLOCKWISE } from '../board/dartsliveProtocol'
import { getHitScore, type DartHit } from '../board/types'
import { evaluateRoundAward } from './awards'
import type {
  BrickCell,
  PartyMode,
  PartyPlayerState,
  PartyState,
  TerritoryCell,
  ThrowEffect,
  TurnRecord,
} from './types'

export const PARTY_NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1)
export const TERRITORY_KEYS = [...PARTY_NUMBERS, 25]
export const PIRATE_MAX_HP = 300

const BRICK_ROWS = 9
const BRICK_COLS = 6
const BRICK_W = 66
export const WALL_BRICK_HEIGHT = 45.5
const BRICK_H = WALL_BRICK_HEIGHT
const WALL_LEFT = 52
const WALL_TOP = 44
const BRICK_GAP = 2.5

export function getPartyModeTitle(mode: PartyMode): string {
  switch (mode) {
    case 'pirate_barrel':
      return 'PIRATE SHIP'
    case 'brick_breaker':
      return 'WALL BREAKER'
    case 'territory':
      return 'TERRITORY WAR'
    case 'bomb_panic':
      return 'BOMB PANIC'
  }
}

export function getPartyModeChineseName(mode: PartyMode): string {
  switch (mode) {
    case 'pirate_barrel':
      return '海盜船砲戰'
    case 'brick_breaker':
      return '物理打磚塊'
    case 'territory':
      return '搶地盤大作戰'
    case 'bomb_panic':
      return '定時爆彈傳遞'
  }
}

export function getPartyMaxRounds(mode: PartyMode): number {
  switch (mode) {
    case 'pirate_barrel':
      return 8
    case 'brick_breaker':
      return 5
    case 'territory':
      return 8
    case 'bomb_panic':
      return 12
  }
}

/**
 * Picks 3 distinct attack numbers (deduct opponent HP) and 1 heal number (restore own HP).
 */
export function rollPirateZones(rng: () => number = Math.random): {
  attackNumbers: number[]
  healNumber: number
} {
  const pool = [...PARTY_NUMBERS]
  const picked: number[] = []
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(rng() * pool.length)
    picked.push(pool.splice(idx, 1)[0])
  }
  return {
    attackNumbers: picked.slice(0, 3),
    healNumber: picked[3],
  }
}

/**
 * Builds a single horizontal layer of bricks at visual `row` (0 = D20 top .. BRICK_ROWS - 1 = bottom).
 * `worldRowIdx` determines running-bond parity (even vs staggered odd) and guarantees globally unique IDs
 * as new layers grow upward from the stone platform.
 */
function createBrickRow(
  row: number,
  worldRowIdx: number,
  options: { steelGirder?: boolean; bombCol?: number | null } = {},
): BrickCell[] {
  const rowBricks: BrickCell[] = []
  const y = WALL_TOP + row * BRICK_H + BRICK_H / 2
  const h = BRICK_H - BRICK_GAP
  const isFoundation = row === BRICK_ROWS - 1
  const isStaggered = worldRowIdx % 2 === 1

  if (!isStaggered && options.steelGirder) {
    const girderSpan = 3
    const girderW = BRICK_W * girderSpan - BRICK_GAP
    rowBricks.push({
      id: `b_w${worldRowIdx}_0`,
      row,
      col: 0,
      x: WALL_LEFT + (BRICK_W * girderSpan) / 2,
      y,
      w: girderW,
      h,
      tier: 0,
      kind: 'steel',
      isFoundation,
      status: 'intact',
    })
    for (let col = girderSpan; col < BRICK_COLS; col++) {
      rowBricks.push({
        id: `b_w${worldRowIdx}_${col}`,
        row,
        col,
        x: WALL_LEFT + col * BRICK_W + BRICK_W / 2,
        y,
        w: BRICK_W - BRICK_GAP,
        h,
        tier: (worldRowIdx * 3 + col) % 4,
        kind: 'brick',
        isFoundation,
        status: 'intact',
      })
    }
    return rowBricks
  }

  if (!isStaggered) {
    for (let col = 0; col < BRICK_COLS; col++) {
      const isBomb = options.bombCol === col
      rowBricks.push({
        id: `b_w${worldRowIdx}_${col}`,
        row,
        col,
        x: WALL_LEFT + col * BRICK_W + BRICK_W / 2,
        y,
        w: BRICK_W - BRICK_GAP,
        h,
        tier: (worldRowIdx * 3 + col) % 4,
        kind: isBomb ? 'bomb' : 'brick',
        isFoundation,
        status: 'intact',
      })
    }
    return rowBricks
  }

  // Running-bond odd row: left half-brick, 5 full bricks, right half-brick -> flush vertical castle edges!
  const halfW = BRICK_W / 2
  rowBricks.push({
    id: `b_w${worldRowIdx}_0`,
    row,
    col: 0,
    x: WALL_LEFT + halfW / 2,
    y,
    w: halfW - BRICK_GAP,
    h,
    tier: (worldRowIdx * 2) % 4,
    kind: 'brick',
    isFoundation,
    status: 'intact',
  })
  for (let c = 0; c < BRICK_COLS - 1; c++) {
    const col = c + 1
    rowBricks.push({
      id: `b_w${worldRowIdx}_${col}`,
      row,
      col,
      x: WALL_LEFT + halfW + c * BRICK_W + BRICK_W / 2,
      y,
      w: BRICK_W - BRICK_GAP,
      h,
      tier: (worldRowIdx * 2 + col) % 4,
      kind: 'brick',
      isFoundation,
      status: 'intact',
    })
  }
  rowBricks.push({
    id: `b_w${worldRowIdx}_${BRICK_COLS}`,
    row,
    col: BRICK_COLS,
    x: WALL_LEFT + BRICK_COLS * BRICK_W - halfW / 2,
    y,
    w: halfW - BRICK_GAP,
    h,
    tier: (worldRowIdx * 2 + BRICK_COLS) % 4,
    kind: 'brick',
    isFoundation,
    status: 'intact',
  })
  return rowBricks
}

/**
 * Generates a freestanding rectangular running-bond castle brick wall (9 rows,
 * flush vertical edges) covering 100% of the circular dartboard (x: 52..448, y: 44..453.5),
 * complete with a riveted steel girder beam and an explosive skull bomb brick.
 */
export function createBrickWall(worldRowOffset = 0): BrickCell[] {
  const bricks: BrickCell[] = []
  const steelRow = (2 + worldRowOffset) % 2 === 0 ? 2 : 3
  const bombRow = (4 + worldRowOffset) % 2 === 0 ? 4 : 5

  for (let row = 0; row < BRICK_ROWS; row++) {
    const worldRowIdx = row + worldRowOffset
    bricks.push(
      ...createBrickRow(row, worldRowIdx, {
        steelGirder: row === steelRow,
        bombCol: row === bombRow ? 1 : null,
      }),
    )
  }
  return bricks
}

/**
 * Replenishes the brick wall from the bottom platform upward whenever the top
 * horizontal height of intact bricks drops below D20 (row 0):
 * - Lifts all surviving intact bricks upward by `riseRows` layers until the
 *   highest brick reaches row 0 (D20 height).
 * - Grows `riseRows` brand-new interlocking running-bond brick layers from the
 *   bottom platform underneath.
 * - Preserves transient smashed/collapsed bricks from the current dart at their
 *   pre-rise coordinates so shatter & fall animations render cleanly.
 */
export function replenishWallToD20(
  bricks: BrickCell[],
  wallRiseCount: number,
): {
  bricks: BrickCell[]
  riseRows: number
  spawnedIds: string[]
  nextRiseCount: number
  wallCleared: boolean
} {
  const intact = bricks.filter((b) => b.status === 'intact')
  const transientDead = bricks.filter((b) => b.status !== 'intact')

  // Case 1: Entire wall demolished -> grow all 9 layers from the bottom up to D20!
  if (intact.length === 0) {
    const riseRows = BRICK_ROWS
    const nextRiseCount = wallRiseCount + riseRows
    const freshWall = createBrickWall(nextRiseCount)
    return {
      bricks: [...transientDead, ...freshWall],
      riseRows,
      spawnedIds: freshWall.map((b) => b.id),
      nextRiseCount,
      wallCleared: true,
    }
  }

  // Case 2: Check top horizontal height (row 0 covers D20). If still at D20, no growth needed!
  const minIntactRow = intact.reduce((m, b) => Math.min(m, b.row), BRICK_ROWS)
  if (minIntactRow <= 0) {
    return {
      bricks,
      riseRows: 0,
      spawnedIds: [],
      nextRiseCount: wallRiseCount,
      wallCleared: false,
    }
  }

  // Case 3: Top height dropped below D20 -> lift surviving bricks up & grow `riseRows` new layers from bottom!
  const riseRows = minIntactRow
  const nextRiseCount = wallRiseCount + riseRows

  const liftedIntact: BrickCell[] = intact.map((b) => {
    const newRow = b.row - riseRows
    return {
      ...b,
      row: newRow,
      y: WALL_TOP + newRow * BRICK_H + BRICK_H / 2,
      isFoundation: false,
    }
  })

  const hasBomb = liftedIntact.some((b) => b.kind === 'bomb')
  let spawnedBomb = false
  const newRows: BrickCell[] = []

  for (let row = BRICK_ROWS - riseRows; row < BRICK_ROWS; row++) {
    const worldRowIdx = row + nextRiseCount
    const isEvenWorldRow = worldRowIdx % 2 === 0
    // If no bomb brick remains on the wall and at least 2 layers are growing, embed a new skull bomb brick!
    const shouldPlaceBomb =
      !hasBomb && !spawnedBomb && riseRows >= 2 && isEvenWorldRow
    if (shouldPlaceBomb) {
      spawnedBomb = true
    }
    const bombCol = shouldPlaceBomb ? (worldRowIdx % 4 === 0 ? 1 : 4) : null
    newRows.push(...createBrickRow(row, worldRowIdx, { bombCol }))
  }

  return {
    bricks: [...transientDead, ...liftedIntact, ...newRows],
    riseRows,
    spawnedIds: newRows.map((b) => b.id),
    nextRiseCount,
    wallCleared: false,
  }
}

/**
 * Maps a DartHit to its physical (x, y) impact point & blast radius on the 500x500 dartboard.
 */
export function dartHitToBoardImpact(
  hit: DartHit,
): { x: number; y: number; radius: number } | null {
  if (hit.ring === 'MISS') return null
  const cx = 250
  const cy = 250

  if (hit.ring === 'INNER_BULL') {
    return { x: cx, y: cy, radius: 52 }
  }
  if (hit.ring === 'OUTER_BULL') {
    return { x: cx, y: cy, radius: 40 }
  }

  const sectorIdx = (BOARD_NUMBERS_CLOCKWISE as readonly number[]).indexOf(
    hit.number,
  )
  if (sectorIdx < 0) return null
  const angleRad = ((sectorIdx * 18 - 90) * Math.PI) / 180

  const r =
    hit.ring === 'INNER_SINGLE'
      ? 66
      : hit.ring === 'TRIPLE'
        ? 113
        : hit.ring === 'OUTER_SINGLE'
          ? 149
          : 184 // DOUBLE

  const radius =
    hit.ring === 'TRIPLE' ? 50 : hit.ring === 'DOUBLE' ? 40 : 28

  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
    radius,
  }
}

/**
 * 2D structural support & gravity collapse physics solver for the brick wall:
 * - Bottom row (row === BRICK_ROWS - 1) is anchored on the ground.
 * - Any upper brick needs 2 stable supports underneath, OR 1 stable support plus
 *   balanced horizontal neighbors (arch/edge); otherwise it loses structural stability
 *   and collapses in a chain reaction!
 */
export function simulateWallCollapse(bricks: BrickCell[]): {
  bricks: BrickCell[]
  collapsedIds: string[]
} {
  const next = bricks.map((b) => ({ ...b }))
  const collapsedIds: string[] = []

  // Iterative fixed-point until no more bricks lose support
  let changed = true
  while (changed) {
    changed = false
    const intactByRow = new Map<number, BrickCell[]>()
    for (const b of next) {
      if (b.status !== 'intact') continue
      const list = intactByRow.get(b.row)
      if (list) list.push(b)
      else intactByRow.set(b.row, [b])
    }

    const stableIds = new Set<string>()
    // Foundation bricks resting on the circular lower rim are anchored if intact
    for (const b of next) {
      if (b.status === 'intact' && (b.isFoundation || b.row === BRICK_ROWS - 1)) {
        stableIds.add(b.id)
      }
    }

    // Propagate stability upward from row BRICK_ROWS - 2 to row 0
    for (let row = BRICK_ROWS - 2; row >= 0; row--) {
      const rowBricks = intactByRow.get(row) ?? []
      const belowBricks = (intactByRow.get(row + 1) ?? []).filter((b) =>
        stableIds.has(b.id),
      )

      const minCol = rowBricks.reduce((m, r) => Math.min(m, r.col), Infinity)
      const maxCol = rowBricks.reduce((m, r) => Math.max(m, r.col), -Infinity)

      for (const b of rowBricks) {
        if (stableIds.has(b.id)) continue
        const bLeft = b.x - b.w / 2
        const bRight = b.x + b.w / 2

        const supports = belowBricks.filter((s) => {
          const sLeft = s.x - s.w / 2
          const sRight = s.x + s.w / 2
          const overlap = Math.min(bRight, sRight) - Math.max(bLeft, sLeft)
          return overlap >= 6
        })

        // Any brick resting directly on a stable wide Steel Girder is solidly supported!
        const restsOnSteelGirder = supports.some((s) => {
          if (s.kind !== 'steel') return false
          const sLeft = s.x - s.w / 2
          const sRight = s.x + s.w / 2
          return b.x >= sLeft - 4 && b.x <= sRight + 4
        })

        if (supports.length >= 2 || restsOnSteelGirder) {
          stableIds.add(b.id)
        } else if (supports.length === 1 && b.kind !== 'steel') {
          // Single-side support holds ONLY if anchored at the row outer rim
          // or braced on BOTH left & right by intact neighbors (masonry arch)
          const isEdge = b.col === minCol || b.col === maxCol
          const hasLeft = rowBricks.some((n) => n.col === b.col - 1)
          const hasRight = rowBricks.some((n) => n.col === b.col + 1)
          if (isEdge || (hasLeft && hasRight)) {
            stableIds.add(b.id)
          }
        }
      }
    }

    // Any intact brick that is NOT structurally stable collapses!
    for (const b of next) {
      if (b.status === 'intact' && !stableIds.has(b.id)) {
        b.status = 'collapsed'
        collapsedIds.push(b.id)
        changed = true
      }
    }
  }

  return { bricks: next, collapsedIds }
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

  const startingScore = options.partyMode === 'pirate_barrel' ? PIRATE_MAX_HP : 0
  const players: PartyPlayerState[] = names.map((name) => ({
    name,
    score: startingScore,
    dartsThrown: 0,
    specialCount: 0,
  }))

  const { attackNumbers, healNumber } = rollPirateZones(rng)
  const bricks = createBrickWall()

  const territories: Record<number, TerritoryCell> = {}
  for (const key of TERRITORY_KEYS) {
    territories[key] = { ownerIndex: null, shields: 0 }
  }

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
    pirateAttackNumbers: attackNumbers,
    pirateHealNumber: healNumber,
    pirateLastHitNumber: null,
    bricks,
    lastSmashedBrickIds: [],
    lastCollapsedBrickIds: [],
    lastImpactPoint: null,
    wallsCleared: 0,
    wallRiseCount: 0,
    lastWallRiseRows: 0,
    lastSpawnedBrickIds: [],
    triggeredWallBomb: false,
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

  let pirateLastHitNumber: number | null = null
  // Prune previously animated dead bricks before evaluating the new dart
  let bricks = state.bricks
    .filter((b) => b.status === 'intact')
    .map((b) => ({ ...b }))
  let lastSmashedBrickIds: string[] = []
  let lastCollapsedBrickIds: string[] = []
  let lastImpactPoint: { x: number; y: number; radius: number } | null = null
  let wallsCleared = state.wallsCleared
  let wallRiseCount = state.wallRiseCount ?? 0
  let lastWallRiseRows = 0
  let lastSpawnedBrickIds: string[] = []
  let triggeredWallBomb = false

  const territories: Record<number, TerritoryCell> = {}
  for (const key of TERRITORY_KEYS) {
    territories[key] = { ...state.territories[key] }
  }
  let lastClaimedTerritory: number | null = null
  let bombPressure = state.bombPressure

  // === MODE 1: PIRATE SHIP BATTLE (海盜船 300 HP 砲戰：3 攻擊對手扣分區 + 1 補血加分區) ===
  if (state.partyMode === 'pirate_barrel') {
    if (hit.ring === 'MISS') {
      lastActionBanner = '🌊 砲彈落海！MISS'
    } else if (hit.ring === 'OUTER_BULL' || hit.ring === 'INNER_BULL') {
      const dmg = hit.ring === 'INNER_BULL' ? 70 : 40
      pirateLastHitNumber = 25
      deltaPoints = dmg
      active.specialCount += dmg
      triggeredSmash = true

      if (players.length > 1) {
        let sunkIdx: number | null = null
        for (let i = 0; i < players.length; i++) {
          if (i === idx) continue
          players[i].score = Math.max(0, players[i].score - dmg)
          if (players[i].score === 0 && sunkIdx === null) {
            sunkIdx = i
          }
        }
        if (sunkIdx !== null) {
          triggeredBoom = true
          loserIndex = sunkIdx
          winnerIndex = idx
          lastActionBanner = `💥 BULL 重砲直擊！${players[sunkIdx].name} 的海盜船沉沒！`
        } else {
          lastActionBanner = `🎯 BULL 重砲轟擊！對手船體 -${dmg} 分！`
        }
      } else {
        // Solo practice: sink the 300 HP target ship!
        active.score = Math.max(0, active.score - dmg)
        if (active.score === 0) {
          triggeredBoom = true
          winnerIndex = 0
          lastActionBanner = `💥 BULL 重砲直擊！成功擊沉 300 分海盜船！`
        } else {
          lastActionBanner = `🎯 BULL 重砲！目標船體 -${dmg}（剩餘 ${active.score}）`
        }
      }
    } else {
      const num = hit.number
      pirateLastHitNumber = num

      if (state.pirateAttackNumbers.includes(num)) {
        const dmg = 30 * hit.multiplier
        deltaPoints = dmg
        active.specialCount += dmg
        triggeredSmash = true

        if (players.length > 1) {
          let sunkIdx: number | null = null
          for (let i = 0; i < players.length; i++) {
            if (i === idx) continue
            players[i].score = Math.max(0, players[i].score - dmg)
            if (players[i].score === 0 && sunkIdx === null) {
              sunkIdx = i
            }
          }
          if (sunkIdx !== null) {
            triggeredBoom = true
            loserIndex = sunkIdx
            winnerIndex = idx
            lastActionBanner = `💥 命中砲擊區 #${num} (-${dmg})！${players[sunkIdx].name} 海盜船沉沒！`
          } else {
            lastActionBanner = `⚔️ 砲擊區 #${num} 命中！對手扣 ${dmg} 分！`
          }
        } else {
          active.score = Math.max(0, active.score - dmg)
          if (active.score === 0) {
            triggeredBoom = true
            winnerIndex = 0
            lastActionBanner = `💥 命中砲擊區 #${num}！成功擊沉 300 分海盜船！`
          } else {
            lastActionBanner = `⚔️ 砲擊區 #${num}！目標船體 -${dmg}（剩餘 ${active.score}）`
          }
        }
      } else if (num === state.pirateHealNumber) {
        const rawHeal = 20 * hit.multiplier
        const prevHp = active.score
        active.score = Math.min(PIRATE_MAX_HP, active.score + rawHeal)
        const actualHeal = active.score - prevHp
        deltaPoints = actualHeal
        triggeredSmash = actualHeal > 0
        lastActionBanner =
          actualHeal > 0
            ? `💚 加分修船區 #${num}！回復 +${actualHeal} 分（${active.score}/${PIRATE_MAX_HP}）`
            : `💚 加分修船區 #${num}！船體已是滿分 ${PIRATE_MAX_HP}！`
      } else {
        lastActionBanner = `🌊 射中 #${num}（非本輪目標區塊）`
      }
    }
  }

  // === MODE 2: WALL BREAKER (城堡磚牆 + 2D 結構支撐坍塌物理 + 爆彈磚連鎖引爆，5 回合) ===
  else if (state.partyMode === 'brick_breaker') {
    const impact = dartHitToBoardImpact(hit)
    if (!impact) {
      lastActionBanner = 'MISS！飛鏢偏離磚牆'
    } else {
      lastImpactPoint = impact

      // Exact circle-to-rectangle impact blast radius so both standard bricks & wide steel girders respond accurately
      const rectBlastR =
        hit.ring === 'INNER_BULL'
          ? 34
          : hit.ring === 'TRIPLE'
            ? 28
            : hit.ring === 'OUTER_BULL'
              ? 24
              : hit.ring === 'DOUBLE'
                ? 22
                : 14

      // 1. Directly smash all intact bricks intersecting the dart impact blast circle
      const smashedIds: string[] = []
      for (const b of bricks) {
        if (b.status !== 'intact') continue
        const nearX = Math.max(b.x - b.w / 2, Math.min(impact.x, b.x + b.w / 2))
        const nearY = Math.max(b.y - b.h / 2, Math.min(impact.y, b.y + b.h / 2))
        const dist = Math.hypot(impact.x - nearX, impact.y - nearY)
        if (dist <= rectBlastR) {
          b.status = 'smashed'
          smashedIds.push(b.id)
        }
      }

      // 2. Run 2D structural support & gravity collapse physics!
      let collapseResult = simulateWallCollapse(bricks)
      bricks = collapseResult.bricks
      const collapsedIds = [...collapseResult.collapsedIds]

      // 2b. If the skull Bomb Brick was smashed OR collapsed, detonate a massive chain explosion!
      const detonatedBombs = bricks.filter(
        (b) =>
          b.kind === 'bomb' &&
          (smashedIds.includes(b.id) || collapsedIds.includes(b.id)),
      )
      if (detonatedBombs.length > 0) {
        triggeredWallBomb = true
        for (const bomb of detonatedBombs) {
          for (const target of bricks) {
            if (target.status !== 'intact') continue
            const nearX = Math.max(
              target.x - target.w / 2,
              Math.min(bomb.x, target.x + target.w / 2),
            )
            const nearY = Math.max(
              target.y - target.h / 2,
              Math.min(bomb.y, target.y + target.h / 2),
            )
            if (Math.hypot(bomb.x - nearX, bomb.y - nearY) <= 108) {
              target.status = 'smashed'
              smashedIds.push(target.id)
            }
          }
        }
        // Re-run gravity collapse after bomb crater opens up!
        collapseResult = simulateWallCollapse(bricks)
        bricks = collapseResult.bricks
        collapsedIds.push(...collapseResult.collapsedIds)
      }

      lastSmashedBrickIds = smashedIds
      lastCollapsedBrickIds = collapsedIds

      const smashedCount = smashedIds.length
      const collapsedCount = collapsedIds.length
      const totalDestroyed = smashedCount + collapsedCount

      if (totalDestroyed > 0) {
        const bombBonus = triggeredWallBomb ? 250 : 0
        deltaPoints = smashedCount * 100 + collapsedCount * 150 + bombBonus
        active.score += deltaPoints
        active.specialCount += totalDestroyed
        triggeredSmash = true

        if (triggeredWallBomb) {
          lastActionBanner = `💀💣 骷髏爆彈引爆！炸飛 ${smashedCount} 磚 ＋ 垮落 ${collapsedCount} 磚（+${deltaPoints} 分）`
        } else if (collapsedCount >= 4) {
          lastActionBanner = `💥 結構大崩塌！擊碎 ${smashedCount} 磚 ＋ 垮落 ${collapsedCount} 磚（+${deltaPoints} 分）`
        } else if (collapsedCount > 0) {
          lastActionBanner = `🧱 連鎖坍塌！擊碎 ${smashedCount} 磚 ＋ 垮落 ${collapsedCount} 磚（+${deltaPoints} 分）`
        } else {
          lastActionBanner = `🔨 擊碎 ${smashedCount} 塊磚！（+${deltaPoints} 分）`
        }
      } else {
        lastActionBanner = '💨 射進已空洞區域，未擊中磚塊'
      }

      // 3. Replenish brick layers from bottom platform upward whenever top height drops below D20 (row 0)!
      const replenish = replenishWallToD20(bricks, wallRiseCount)
      bricks = replenish.bricks
      wallRiseCount = replenish.nextRiseCount
      lastWallRiseRows = replenish.riseRows
      lastSpawnedBrickIds = replenish.spawnedIds

      if (replenish.wallCleared) {
        wallsCleared += 1
        deltaPoints += 500
        active.score += 500
        triggeredSmash = true
        lastActionBanner = `🏆 整面城堡磚牆完全瓦解！清空獎勵 +500 分，新磚牆由底部升起至 D20！`
      } else if (replenish.riseRows > 0 && lastActionBanner) {
        lastActionBanner = `${lastActionBanner}｜⬆️ 底部補長 ${replenish.riseRows} 層至 D20！`
      }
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
      pirateLastHitNumber,
      bricks,
      lastSmashedBrickIds,
      lastCollapsedBrickIds,
      lastImpactPoint,
      wallsCleared,
      wallRiseCount,
      lastWallRiseRows,
      lastSpawnedBrickIds,
      triggeredWallBomb,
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

export function advancePartyTurn(
  state: PartyState,
  rng: () => number = Math.random,
): PartyState {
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

  // Re-roll the 3 attack + 1 heal sectors on every new turn in Pirate Ship!
  const rolledPirate =
    state.partyMode === 'pirate_barrel' ? rollPirateZones(rng) : null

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
    pirateAttackNumbers: rolledPirate
      ? rolledPirate.attackNumbers
      : state.pirateAttackNumbers,
    pirateHealNumber: rolledPirate
      ? rolledPirate.healNumber
      : state.pirateHealNumber,
    pirateLastHitNumber: null,
    lastSmashedBrickIds: [],
    lastCollapsedBrickIds: [],
    lastImpactPoint: null,
    lastWallRiseRows: 0,
    lastSpawnedBrickIds: [],
    triggeredWallBomb: false,
    lastClaimedTerritory: null,
  }
}
