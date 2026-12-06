import { describe, expect, it } from 'vitest'
import {
  bindHidKey,
  buildCalibrationSequence,
  buildHidKeySignature,
  hidTargetToBoardEvent,
  parseHid200sKeymapJson,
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
})
