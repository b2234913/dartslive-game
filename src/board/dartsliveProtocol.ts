import type { BoardEvent, DartHit, SegmentRing } from './types'

/**
 * Known DARTSLIVE Home BLE GATT UUIDs (Nordic UART Service variant).
 */
export const DARTSLIVE_SERVICE_UUIDS = [
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  '6e40fff0-b5a3-f393-e0a9-e50e24dcca9e',
] as const

export const DARTSLIVE_OPTIONAL_SERVICE_UUIDS: readonly BluetoothServiceUUID[] = [
  ...DARTSLIVE_SERVICE_UUIDS,
  0xfff0,
]

/** Case-sensitive BLE advertising name prefixes for DARTSLIVE Home / compatible BLE boards. */
export const DARTSLIVE_NAME_PREFIXES = [
  'DARTSLIVE',
  'DartsLive',
  'DARTS',
  'Darts',
  'DLH',
] as const

export function isLikelyTargetBoardName(name?: string | null): boolean {
  if (!name) return false
  const upper = name.trim().toUpperCase()
  if (!upper) return false
  return (
    upper.includes('DARTSLIVE') ||
    upper.includes('DARTS') ||
    upper.startsWith('DLH')
  )
}

export const DARTSLIVE_NOTIFY_CHARACTERISTIC_UUID =
  '6e40fff6-b5a3-f393-e0a9-e50e24dcca9e'

/** Standard clock-face order starting at 12 o'clock (20). */
export const BOARD_NUMBERS_CLOCKWISE = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
] as const

export const CHANGE_BUTTON_CODE = 0x54

export function createDartHit(number: number, ring: SegmentRing, code?: number): DartHit {
  switch (ring) {
    case 'INNER_SINGLE':
      return {
        number,
        multiplier: 1,
        ring,
        label: `S${number} (In)`,
        shortLabel: `${number}`,
        code,
      }
    case 'OUTER_SINGLE':
      return {
        number,
        multiplier: 1,
        ring,
        label: `S${number} (Out)`,
        shortLabel: `${number}`,
        code,
      }
    case 'DOUBLE':
      return {
        number,
        multiplier: 2,
        ring,
        label: `D${number}`,
        shortLabel: `D${number}`,
        code,
      }
    case 'TRIPLE':
      return {
        number,
        multiplier: 3,
        ring,
        label: `T${number}`,
        shortLabel: `T${number}`,
        code,
      }
    case 'OUTER_BULL':
      return {
        number: 25,
        multiplier: 1,
        ring,
        label: 'S-BULL',
        shortLabel: 'BULL',
        code,
      }
    case 'INNER_BULL':
      return {
        number: 25,
        multiplier: 2,
        ring,
        label: 'D-BULL',
        shortLabel: 'D-BULL',
        code,
      }
    case 'MISS':
      return {
        number: 0,
        multiplier: 0,
        ring,
        label: 'MISS',
        shortLabel: 'MISS',
        code,
      }
  }
}

/**
 * Default DARTSLIVE Home segment byte mapping for 5-byte notification packets:
 *   `a1 03 XX 00 00`
 *
 * - 0x01..0x14 (1..20)  => Inner Single 1..20
 * - 0x15..0x28 (21..40) => Outer Single 1..20
 * - 0x29..0x3c (41..60) => Double 1..20
 * - 0x3d..0x50 (61..80) => Triple 1..20
 * - 0x51 (81)           => Outer Bull (S-BULL)
 * - 0x52 (82)           => Inner Bull (D-BULL)
 * - 0x54 (84)           => Physical CHANGE button
 */
export function decodeSegmentCode(code: number): DartHit | 'CHANGE' | null {
  if (code >= 0x01 && code <= 0x14) {
    return createDartHit(code, 'INNER_SINGLE', code)
  }
  if (code >= 0x15 && code <= 0x28) {
    return createDartHit(code - 0x14, 'OUTER_SINGLE', code)
  }
  if (code >= 0x29 && code <= 0x3c) {
    return createDartHit(code - 0x28, 'DOUBLE', code)
  }
  if (code >= 0x3d && code <= 0x50) {
    return createDartHit(code - 0x3c, 'TRIPLE', code)
  }
  if (code === 0x51) {
    return createDartHit(25, 'OUTER_BULL', code)
  }
  if (code === 0x52) {
    return createDartHit(25, 'INNER_BULL', code)
  }
  if (code === CHANGE_BUTTON_CODE) {
    return 'CHANGE'
  }
  return null
}

export function formatBytesHex(bytes: Uint8Array | number[]): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ')
}

export type ParsedPacket =
  | Omit<Extract<BoardEvent, { type: 'HIT' }>, 'source' | 'timestamp'>
  | Omit<Extract<BoardEvent, { type: 'CHANGE_BUTTON' }>, 'source' | 'timestamp'>
  | Omit<Extract<BoardEvent, { type: 'UNKNOWN_PACKET' }>, 'source' | 'timestamp'>

/**
 * Parses a raw BLE notification frame from DARTSLIVE Home into a normalized event.
 */
export function parseDartslivePacket(
  bytes: Uint8Array | number[],
): ParsedPacket {
  const arr = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes)
  const rawHex = formatBytesHex(arr)

  // Standard DARTSLIVE Home notification: a1 03 XX 00 00
  if (arr.length >= 3 && arr[0] === 0xa1 && arr[1] === 0x03) {
    const code = arr[2]
    const decoded = decodeSegmentCode(code)

    if (decoded === 'CHANGE') {
      return { type: 'CHANGE_BUTTON', rawHex }
    }
    if (decoded) {
      return { type: 'HIT', hit: decoded, rawHex }
    }
    return { type: 'UNKNOWN_PACKET', rawHex, code }
  }

  return { type: 'UNKNOWN_PACKET', rawHex }
}

/**
 * Generates the expected default byte code for a hit (useful for mock/testing).
 */
export function encodeSegmentCode(number: number, ring: SegmentRing): number | undefined {
  if (ring === 'INNER_SINGLE' && number >= 1 && number <= 20) return number
  if (ring === 'OUTER_SINGLE' && number >= 1 && number <= 20) return number + 0x14
  if (ring === 'DOUBLE' && number >= 1 && number <= 20) return number + 0x28
  if (ring === 'TRIPLE' && number >= 1 && number <= 20) return number + 0x3c
  if (ring === 'OUTER_BULL') return 0x51
  if (ring === 'INNER_BULL') return 0x52
  return undefined
}
