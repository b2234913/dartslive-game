import { describe, expect, it } from 'vitest'
import {
  decodeSegmentCode,
  encodeSegmentCode,
  isLikelyTargetBoardName,
  parseDartslivePacket,
} from './dartsliveProtocol'
import { getHitScore } from './types'

describe('DARTSLIVE Home BLE protocol parser', () => {
  it('decodes inner single, outer single, double, and triple segments 1-20', () => {
    for (let n = 1; n <= 20; n++) {
      const inner = decodeSegmentCode(n)
      expect(inner).not.toBeNull()
      expect(inner).not.toBe('CHANGE')
      if (inner && inner !== 'CHANGE') {
        expect(inner.number).toBe(n)
        expect(inner.multiplier).toBe(1)
        expect(inner.ring).toBe('INNER_SINGLE')
        expect(encodeSegmentCode(n, 'INNER_SINGLE')).toBe(n)
      }

      const outer = decodeSegmentCode(n + 0x14)
      if (outer && outer !== 'CHANGE') {
        expect(outer.number).toBe(n)
        expect(outer.multiplier).toBe(1)
        expect(outer.ring).toBe('OUTER_SINGLE')
        expect(encodeSegmentCode(n, 'OUTER_SINGLE')).toBe(n + 0x14)
      }

      const dbl = decodeSegmentCode(n + 0x28)
      if (dbl && dbl !== 'CHANGE') {
        expect(dbl.number).toBe(n)
        expect(dbl.multiplier).toBe(2)
        expect(dbl.ring).toBe('DOUBLE')
        expect(encodeSegmentCode(n, 'DOUBLE')).toBe(n + 0x28)
      }

      const tpl = decodeSegmentCode(n + 0x3c)
      if (tpl && tpl !== 'CHANGE') {
        expect(tpl.number).toBe(n)
        expect(tpl.multiplier).toBe(3)
        expect(tpl.ring).toBe('TRIPLE')
        expect(encodeSegmentCode(n, 'TRIPLE')).toBe(n + 0x3c)
      }
    }
  })

  it('parses standard 5-byte T20, S-BULL, D-BULL, and CHANGE packets', () => {
    const t20 = parseDartslivePacket([0xa1, 0x03, 0x50, 0x00, 0x00])
    expect(t20.type).toBe('HIT')
    if (t20.type === 'HIT') {
      expect(t20.hit.label).toBe('T20')
      expect(getHitScore(t20.hit)).toBe(60)
      expect(t20.rawHex).toBe('a1 03 50 00 00')
    }

    const sBull = parseDartslivePacket([0xa1, 0x03, 0x51, 0x00, 0x00])
    expect(sBull.type).toBe('HIT')
    if (sBull.type === 'HIT') {
      expect(sBull.hit.ring).toBe('OUTER_BULL')
      expect(getHitScore(sBull.hit, true)).toBe(50)
      expect(getHitScore(sBull.hit, false)).toBe(25)
    }

    const dBull = parseDartslivePacket([0xa1, 0x03, 0x52, 0x00, 0x00])
    expect(dBull.type).toBe('HIT')
    if (dBull.type === 'HIT') {
      expect(dBull.hit.ring).toBe('INNER_BULL')
      expect(getHitScore(dBull.hit, false)).toBe(50)
    }

    const change = parseDartslivePacket([0xa1, 0x03, 0x54, 0x00, 0x00])
    expect(change.type).toBe('CHANGE_BUTTON')
    expect(change.rawHex).toBe('a1 03 54 00 00')
  })

  it('flags unknown bytes cleanly for BLE inspection', () => {
    const unknownCode = parseDartslivePacket([0xa1, 0x03, 0x53, 0x00, 0x00])
    expect(unknownCode.type).toBe('UNKNOWN_PACKET')
    if (unknownCode.type === 'UNKNOWN_PACKET') {
      expect(unknownCode.code).toBe(0x53)
      expect(unknownCode.rawHex).toBe('a1 03 53 00 00')
    }

    const unknownHeader = parseDartslivePacket([0x01, 0x02])
    expect(unknownHeader.type).toBe('UNKNOWN_PACKET')
    expect(unknownHeader.rawHex).toBe('01 02')
  })

  it('filters likely DARTSLIVE target board names and rejects nameless/non-target beacons', () => {
    expect(isLikelyTargetBoardName('DARTSLIVE HOME')).toBe(true)
    expect(isLikelyTargetBoardName('DartsLive-001')).toBe(true)
    expect(isLikelyTargetBoardName('DLH-A1B2')).toBe(true)
    expect(isLikelyTargetBoardName('AirPods Pro')).toBe(false)
    expect(isLikelyTargetBoardName('')).toBe(false)
    expect(isLikelyTargetBoardName(null)).toBe(false)
  })
})
