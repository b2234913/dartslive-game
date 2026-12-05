export type SegmentRing =
  | 'INNER_SINGLE'
  | 'OUTER_SINGLE'
  | 'DOUBLE'
  | 'TRIPLE'
  | 'OUTER_BULL'
  | 'INNER_BULL'
  | 'MISS'

export type Multiplier = 0 | 1 | 2 | 3

export type ConnectionMode = 'bluetooth' | 'bridge' | 'mock'

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

export interface DartHit {
  /** 1-20 for standard segments, 25 for Bull, 0 for Miss */
  number: number
  /** 0 for Miss, 1 for Single / Outer Bull, 2 for Double / Inner Bull, 3 for Triple */
  multiplier: Multiplier
  ring: SegmentRing
  /** Detailed label e.g. "T20", "S20 (In)", "S-BULL", "D-BULL" */
  label: string
  /** Short arcade label e.g. "T20", "20", "BULL", "D-BULL" */
  shortLabel: string
  /** Raw protocol byte code when coming from DARTSLIVE Home */
  code?: number
}

export type BoardEvent =
  | {
      type: 'HIT'
      hit: DartHit
      rawHex?: string
      source: ConnectionMode
      timestamp: number
    }
  | {
      type: 'CHANGE_BUTTON'
      rawHex?: string
      source: ConnectionMode
      timestamp: number
    }
  | {
      type: 'UNKNOWN_PACKET'
      rawHex: string
      code?: number
      source: ConnectionMode
      timestamp: number
    }

export interface ConnectionInfo {
  mode: ConnectionMode
  status: ConnectionStatus
  deviceName?: string
  detail?: string
  error?: string
  /** Whether the remote bridge currently has a BLE board connected */
  bridgeBoardConnected?: boolean
}

export function getHitScore(hit: DartHit, fatBull = true): number {
  if (hit.ring === 'MISS') return 0
  if (hit.ring === 'INNER_BULL') return 50
  if (hit.ring === 'OUTER_BULL') return fatBull ? 50 : 25
  return hit.number * hit.multiplier
}

export function isSameSegment(a: DartHit, b: DartHit): boolean {
  return a.number === b.number && a.ring === b.ring
}

export function getSegmentKey(number: number, ring: SegmentRing): string {
  return `${number}:${ring}`
}
