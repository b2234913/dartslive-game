import { describe, expect, it } from 'vitest'
import {
  bindHidKey,
  buildCalibrationSequence,
  buildHidKeySignature,
  buildUnboundCalibrationSequence,
  findBoundSignatureForTarget,
  hidTargetToBoardEvent,
  parseHid200sKeymapJson,
  unbindHidTarget,
} from './hid200sAdapter'

describe('DARTSLIVE-200S Bluetooth HID adapter', () => {
  it('builds IME-resistant key signatures and ignores standalone modifier keys', () => {
    expect(buildHidKeySignature({ key: 'Shift', code: 'ShiftLeft' })).toBeNull()
    expect(
      buildHidKeySignature({ key: 'Control', code: 'ControlLeft' }),
    ).toBeNull()

    expect(buildHidKeySignature({ key: 'a', code: 'KeyA' })).toBe('KeyA')
    expect(
      buildHidKeySignature({ key: 'A', code: 'KeyA', shiftKey: true }),
    ).toBe('Shift+KeyA')
    expect(
      buildHidKeySignature({
        key: 'Enter',
        code: 'Enter',
        ctrlKey: true,
        altKey: true,
      }),
    ).toBe('Ctrl+Alt+Enter')
    // Mobile browser fallback when event.code is empty
    expect(buildHidKeySignature({ key: 'q', code: '' })).toBe('Key:q')
  })

  it('maintains 1-to-1 keybindings and converts mapped targets to BoardEvents', () => {
    let map = bindHidKey({}, 'KeyA', {
      type: 'HIT',
      number: 20,
      ring: 'TRIPLE',
    })
    map = bindHidKey(map, 'Enter', { type: 'CHANGE' })

    // Rebinding T20 to KeyB replaces old KeyA binding cleanly
    map = bindHidKey(map, 'KeyB', {
      type: 'HIT',
      number: 20,
      ring: 'TRIPLE',
    })
    expect(map.KeyA).toBeUndefined()
    expect(map.KeyB).toEqual({ type: 'HIT', number: 20, ring: 'TRIPLE' })

    const hitEv = hidTargetToBoardEvent(map.KeyB, 'KeyB')
    expect(hitEv.type).toBe('HIT')
    expect(hitEv.source).toBe('hid200s')
    if (hitEv.type === 'HIT') {
      expect(hitEv.hit.label).toBe('T20')
    }

    const changeEv = hidTargetToBoardEvent(map.Enter, 'Enter')
    expect(changeEv.type).toBe('CHANGE_BUTTON')
    expect(changeEv.source).toBe('hid200s')
  })

  it('generates 63-step quick & 83-step full calibration queues and validates JSON import', () => {
    expect(buildCalibrationSequence(false)).toHaveLength(63)
    expect(buildCalibrationSequence(true)).toHaveLength(83)

    const validJson = JSON.stringify({
      Enter: { type: 'CHANGE' },
      KeyZ: { type: 'HIT', number: 25, ring: 'INNER_BULL' },
      BadEntry: { type: 'INVALID' },
    })
    const parsed = parseHid200sKeymapJson(validJson)
    expect(parsed).toEqual({
      Enter: { type: 'CHANGE' },
      KeyZ: { type: 'HIT', number: 25, ring: 'INNER_BULL' },
    })
    expect(parseHid200sKeymapJson('not-json')).toBeNull()
  })

  it('supports independent single-target lookup, unbind, and unbound-only resume queue', () => {
    const t20 = { type: 'HIT' as const, number: 20, ring: 'TRIPLE' as const }
    const bull = { type: 'HIT' as const, number: 25, ring: 'INNER_BULL' as const }
    const change = { type: 'CHANGE' as const }

    let map = bindHidKey({}, 'KeyT', t20)
    map = bindHidKey(map, 'KeyB', bull)
    map = bindHidKey(map, 'Enter', change)

    expect(findBoundSignatureForTarget(map, t20)).toBe('KeyT')
    expect(findBoundSignatureForTarget(map, bull)).toBe('KeyB')
    expect(findBoundSignatureForTarget(map, change)).toBe('Enter')

    // Resume queue excludes the 3 already-bound targets -> 60 remaining out of 63
    expect(buildUnboundCalibrationSequence(map, false)).toHaveLength(60)

    // Unbinding T20 removes only T20 while preserving BULL and CHANGE
    map = unbindHidTarget(map, t20)
    expect(findBoundSignatureForTarget(map, t20)).toBeNull()
    expect(findBoundSignatureForTarget(map, bull)).toBe('KeyB')
    expect(findBoundSignatureForTarget(map, change)).toBe('Enter')
    expect(buildUnboundCalibrationSequence(map, false)).toHaveLength(61)
  })
})
