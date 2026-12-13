import {
  BOARD_NUMBERS_CLOCKWISE,
  createDartHit,
  encodeSegmentCode,
} from './dartsliveProtocol'
import type { BoardEvent, SegmentRing } from './types'

export type Hid200sTarget =
  | { type: 'CHANGE' }
  | { type: 'HIT'; number: number; ring: SegmentRing }

export type Hid200sKeymap = Record<string, Hid200sTarget>

export interface Hid200sKeyCapture {
  signature: string
  key: string
  code: string
  timestamp: number
  mappedTarget: Hid200sTarget | null
}

const STORAGE_KEY = 'dartslive_200s_hid_keymap_v1'

/** Minimum gap (ms) between consecutive calibration binds to block switch bounce. */
export const HID_CALIBRATION_COOLDOWN_MS = 550
/** Guard window (ms) blocking the exact same key from double-binding consecutive wizard targets when held too long. */
export const HID_CALIBRATION_SAME_KEY_GUARD_MS = 1400
/** Minimum gap (ms) before the exact same key can trigger a second hit during live gameplay. */
export const HID_PLAY_SAME_KEY_DEBOUNCE_MS = 320

const MODIFIER_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'NumLock',
  'ScrollLock',
])

const MODIFIER_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
])

export interface MinimalKeyboardEvent {
  key: string
  code: string
  shiftKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  metaKey?: boolean
}

/**
 * Builds a deterministic, IME-resistant key signature from a KeyboardEvent.
 * Prefers physical `event.code` (immune to Chinese/Japanese IME) and falls back
 * to `event.key` on mobile browsers that leave `code` empty.
 */
export function buildHidKeySignature(e: MinimalKeyboardEvent): string | null {
  const code = (e.code || '').trim()
  const key = e.key || ''

  if (MODIFIER_CODES.has(code) || MODIFIER_KEYS.has(key)) {
    return null
  }
  if (!code && !key) return null

  const mods: string[] = []
  if (e.ctrlKey) mods.push('Ctrl')
  if (e.altKey) mods.push('Alt')
  if (e.shiftKey) mods.push('Shift')
  if (e.metaKey) mods.push('Meta')

  const base = code ? code : `Key:${key}`
  return mods.length > 0 ? `${mods.join('+')}+${base}` : base
}

export function describeHidTarget(target: Hid200sTarget): string {
  if (target.type === 'CHANGE') return 'CHANGE (換人鍵)'
  return createDartHit(target.number, target.ring).label
}

export function isSameHidTarget(
  a: Hid200sTarget | null | undefined,
  b: Hid200sTarget | null | undefined,
): boolean {
  if (!a || !b) return false
  if (a.type !== b.type) return false
  if (a.type === 'CHANGE' && b.type === 'CHANGE') return true
  if (a.type === 'HIT' && b.type === 'HIT') {
    return a.number === b.number && a.ring === b.ring
  }
  return false
}

/**
 * Converts a mapped Hid200sTarget into a normalized BoardEvent ready for
 * the game engine.
 */
export function hidTargetToBoardEvent(
  target: Hid200sTarget,
  signature: string,
): BoardEvent {
  const timestamp = Date.now()
  if (target.type === 'CHANGE') {
    return {
      type: 'CHANGE_BUTTON',
      rawHex: `HID:${signature}`,
      source: 'hid200s',
      timestamp,
    }
  }
  const code = encodeSegmentCode(target.number, target.ring)
  return {
    type: 'HIT',
    hit: createDartHit(target.number, target.ring, code),
    rawHex: `HID:${signature}`,
    source: 'hid200s',
    timestamp,
  }
}

/**
 * Generates an ordered calibration wizard queue:
 * - Quick mode (63 items): CHANGE + S-BULL + D-BULL + 20..1 clockwise (Single, Double, Triple)
 * - Full mode (83 items): includes both Inner Single & Outer Single for every number
 */
export function buildCalibrationSequence(includeInnerSingle = false): Hid200sTarget[] {
  const list: Hid200sTarget[] = [
    { type: 'CHANGE' },
    { type: 'HIT', number: 25, ring: 'OUTER_BULL' },
    { type: 'HIT', number: 25, ring: 'INNER_BULL' },
  ]
  for (const num of BOARD_NUMBERS_CLOCKWISE) {
    list.push({ type: 'HIT', number: num, ring: 'OUTER_SINGLE' })
    if (includeInnerSingle) {
      list.push({ type: 'HIT', number: num, ring: 'INNER_SINGLE' })
    }
    list.push({ type: 'HIT', number: num, ring: 'DOUBLE' })
    list.push({ type: 'HIT', number: num, ring: 'TRIPLE' })
  }
  return list
}

const VALID_RINGS = new Set<SegmentRing>([
  'INNER_SINGLE',
  'OUTER_SINGLE',
  'DOUBLE',
  'TRIPLE',
  'OUTER_BULL',
  'INNER_BULL',
  'MISS',
])

function isValidHidTarget(val: unknown): val is Hid200sTarget {
  if (!val || typeof val !== 'object') return false
  const obj = val as Record<string, unknown>
  if (obj.type === 'CHANGE') return true
  if (
    obj.type === 'HIT' &&
    typeof obj.number === 'number' &&
    typeof obj.ring === 'string' &&
    VALID_RINGS.has(obj.ring as SegmentRing)
  ) {
    return true
  }
  return false
}

export function loadHid200sKeymap(): Hid200sKeymap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return parseHid200sKeymapJson(raw) ?? {}
  } catch {
    return {}
  }
}

export function saveHid200sKeymap(keymap: Hid200sKeymap): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keymap))
  } catch {
    // Ignore storage write errors
  }
}

export function bindHidKey(
  keymap: Hid200sKeymap,
  signature: string,
  target: Hid200sTarget,
): Hid200sKeymap {
  const next: Hid200sKeymap = {}
  // Remove any previous key bound to the exact same target to keep mapping 1-to-1 clean
  for (const [sig, existing] of Object.entries(keymap)) {
    if (sig === signature) continue
    if (isSameHidTarget(existing, target)) continue
    next[sig] = existing
  }
  next[signature] = target
  return next
}

export function findBoundSignatureForTarget(
  keymap: Hid200sKeymap,
  target: Hid200sTarget,
): string | null {
  for (const [sig, existing] of Object.entries(keymap)) {
    if (isSameHidTarget(existing, target)) {
      return sig
    }
  }
  return null
}

export function unbindHidTarget(
  keymap: Hid200sKeymap,
  target: Hid200sTarget,
): Hid200sKeymap {
  const next: Hid200sKeymap = {}
  for (const [sig, existing] of Object.entries(keymap)) {
    if (isSameHidTarget(existing, target)) continue
    next[sig] = existing
  }
  return next
}

/**
 * Returns only the targets from the calibration sequence that are NOT yet bound
 * in `keymap`, allowing players to resume calibration without starting over.
 */
export function buildUnboundCalibrationSequence(
  keymap: Hid200sKeymap,
  includeInnerSingle = false,
): Hid200sTarget[] {
  return buildCalibrationSequence(includeInnerSingle).filter(
    (target) => findBoundSignatureForTarget(keymap, target) === null,
  )
}

export function parseHid200sKeymapJson(raw: string): Hid200sKeymap | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null
    }
    const result: Hid200sKeymap = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof k === 'string' && k.trim().length > 0 && isValidHidTarget(v)) {
        result[k] = v
      }
    }
    return result
  } catch {
    return null
  }
}

export function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  )
}
