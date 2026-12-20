import type { DartHit } from '../board/types'
import type { DartAward } from '../game/awards'
import type {
  CricketVariant,
  GameConfig,
  InOutRule,
  LegGameType,
  MatchFormat,
  MatchLength,
  MatchState,
  PartyMode,
  ZeroOneStartScore,
} from '../game/types'

export type OnlineRole = 'host' | 'guest'
export type OnlineBoardKind = 'ble' | 'hid200s' | 'mock'

export interface OnlineMember {
  clientId: string
  role: OnlineRole
  name: string
  avatarDataUrl?: string
  rating: number | null
  boardKind: OnlineBoardKind
  boardConnected: boolean
  ready: boolean
  online: boolean
}

export interface OnlineConfigSnapshot {
  mode: '01' | 'cricket' | 'match' | 'party'
  zeroOneStart: ZeroOneStartScore
  inRule: InOutRule
  outRule: InOutRule
  fatBull: boolean
  zeroOneMaxRounds: number
  cricketVariant: CricketVariant
  cricketMaxRounds: number
  matchLength: MatchLength
  matchFormat: MatchFormat
  customLegPlan?: Array<LegGameType | 'choice'>
  partyMode: PartyMode
}

export interface SyncedTurnTransition {
  playerIndex: number
  playerName: string
  round: number
  maxRounds: number
  isFinalRound: boolean
}

export type MatchSyncEventKind =
  | 'start'
  | 'throw'
  | 'advance'
  | 'undo'
  | 'next_leg'
  | 'decider'
  | 'rematch'
  | 'snapshot'

export type RoomMessage =
  | {
      type: 'GUEST_HELLO'
      member: OnlineMember
    }
  | {
      type: 'ROOM_STATE'
      roomCode: string
      host: OnlineMember
      guest: OnlineMember | null
      config: OnlineConfigSnapshot
      hostSeq: number
    }
  | {
      type: 'ROOM_FULL'
      targetClientId: string
      reason: string
    }
  | {
      type: 'SYNC_REQUEST'
      clientId: string
    }
  | {
      type: 'ACTION_THROW'
      clientId: string
      actionId: string
      hit: DartHit
    }
  | {
      type: 'ACTION_NEXT_TURN'
      clientId: string
      actionId: string
    }
  | {
      type: 'ACTION_UNDO'
      clientId: string
      actionId: string
    }
  | {
      type: 'ACTION_DECIDER_CHOICE'
      clientId: string
      gameType: LegGameType
      starterIndex: number
    }
  | {
      type: 'ACTION_NEXT_LEG'
      clientId: string
    }
  | {
      type: 'ACTION_REMATCH'
      clientId: string
    }
  | {
      type: 'MATCH_SYNC'
      seq: number
      match: MatchState
      eventKind: MatchSyncEventKind
      lastHit?: DartHit | null
      lastAward?: DartAward | null
      roundScore?: number
      roundMarks?: number
      turnTransition?: SyncedTurnTransition | null
      hostAvatar?: string
      guestAvatar?: string
    }
  | {
      type: 'MATCH_EXIT'
      clientId: string
      reason: string
    }

const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const ROOM_CODE_LENGTH = 6

export function DEFAULT_ONLINE_CONFIG(defaultFatBull = true): OnlineConfigSnapshot {
  return {
    mode: '01',
    zeroOneStart: 501,
    inRule: 'open',
    outRule: 'open',
    fatBull: defaultFatBull,
    zeroOneMaxRounds: 15,
    cricketVariant: 'standard',
    cricketMaxRounds: 20,
    matchLength: 3,
    matchFormat: 'medley',
    partyMode: 'pirate_barrel',
  }
}

export function generateRoomCode(): string {
  const bytes = new Uint8Array(ROOM_CODE_LENGTH)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  let code = ''
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length]
  }
  return code
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH)
}

/**
 * Parses pasted/typed room input cleanly — strips hyphens/spaces/newlines,
 * and even extracts `?room=XXXXXX` if the user pastes a full invite URL!
 */
export function parseRoomCodeInput(raw: string): string {
  const match = raw.match(/[?&]room=([A-Za-z0-9-]+)/i)
  if (match?.[1]) {
    return normalizeRoomCode(match[1])
  }
  return normalizeRoomCode(raw)
}

export function isValidRoomCode(raw: string): boolean {
  return normalizeRoomCode(raw).length === ROOM_CODE_LENGTH
}

export function formatRoomCode(raw: string): string {
  const clean = normalizeRoomCode(raw)
  if (clean.length <= 3) return clean
  return `${clean.slice(0, 3)}-${clean.slice(3)}`
}

export function buildInviteUrl(roomCode: string, currentHref: string): string {
  const clean = normalizeRoomCode(roomCode)
  const url = new URL(currentHref)
  url.searchParams.set('room', clean)
  return url.toString()
}

export function extractRoomCodeFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search)
    const raw = params.get('room')
    if (!raw) return null
    const clean = normalizeRoomCode(raw)
    return clean.length === ROOM_CODE_LENGTH ? clean : null
  } catch {
    return null
  }
}

export function createClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `dl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function createActionId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * Turn-gating rule: only the active turn player may throw darts when the leg is active
 * and not waiting for CHANGE / already won.
 */
export function canClientThrowInMatch(
  match: MatchState | null,
  localPlayerIndex: 0 | 1,
): boolean {
  if (!match || !match.activeLeg) return false
  if (match.legWinnerIndex !== null || match.matchWinnerIndex !== null) {
    return false
  }
  if (match.activeLeg.waitingForChange) return false
  return match.activeLeg.currentPlayerIndex === localPlayerIndex
}

/**
 * Turn-gating rule for CHANGE / "換下一位": only the active turn player may advance the turn.
 */
export function canClientAdvanceTurnInMatch(
  match: MatchState | null,
  localPlayerIndex: 0 | 1,
): boolean {
  if (!match || !match.activeLeg) return false
  if (match.legWinnerIndex !== null || match.matchWinnerIndex !== null) {
    return false
  }
  return match.activeLeg.currentPlayerIndex === localPlayerIndex
}

/**
 * Converts a 1v1 online room config + Host/Guest members into a valid 2-player GameConfig.
 * Ensures display names never collide if both users kept the same default nickname.
 */
export function buildOnlineMatchConfig(
  config: OnlineConfigSnapshot,
  host: OnlineMember,
  guest: OnlineMember,
  hostTracked: boolean,
  guestTracked: boolean,
): GameConfig {
  const hostName = host.name.trim() || 'Player 1'
  let guestName = guest.name.trim() || 'Player 2'
  if (guestName.toLowerCase() === hostName.toLowerCase()) {
    guestName = `${guestName} (2)`
  }

  return {
    mode: config.mode,
    players: [hostName, guestName],
    playerTracked: [hostTracked, guestTracked],
    zeroOneStart: config.zeroOneStart,
    inRule: config.inRule,
    outRule: config.outRule,
    fatBull: config.fatBull,
    zeroOneMaxRounds: config.zeroOneMaxRounds,
    cricketVariant: config.cricketVariant,
    cricketMaxRounds: config.cricketMaxRounds,
    matchLength: config.matchLength,
    matchFormat: config.matchFormat,
    customLegPlan: config.customLegPlan,
    partyMode: config.partyMode,
  }
}

export function getOnlineBoardLabel(kind: OnlineBoardKind): string {
  switch (kind) {
    case 'ble':
      return 'Home BLE'
    case 'hid200s':
      return '200S HID'
    case 'mock':
      return '虛擬靶盤'
  }
}
