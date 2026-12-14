import { describe, expect, it } from 'vitest'
import { createDartHit } from '../board/dartsliveProtocol'
import { applyMatchDart, createMatchState } from '../game/matchEngine'
import {
  buildInviteUrl,
  buildOnlineMatchConfig,
  canClientAdvanceTurnInMatch,
  canClientThrowInMatch,
  DEFAULT_ONLINE_CONFIG,
  extractRoomCodeFromSearch,
  formatRoomCode,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  parseRoomCodeInput,
  type OnlineMember,
} from './protocol'

const HOST: OnlineMember = {
  clientId: 'host-1',
  role: 'host',
  name: 'Victor',
  rating: 12.5,
  boardKind: 'ble',
  boardConnected: true,
  ready: true,
  online: true,
}

const GUEST: OnlineMember = {
  clientId: 'guest-2',
  role: 'guest',
  name: 'Ken',
  rating: 10.2,
  boardKind: 'hid200s',
  boardConnected: true,
  ready: true,
  online: true,
}

describe('Online Multiplayer Protocol Helpers', () => {
  it('generates, normalizes, validates, and formats 6-character room codes', () => {
    const code = generateRoomCode()
    expect(code).toHaveLength(6)
    expect(isValidRoomCode(code)).toBe(true)
    expect(formatRoomCode(code)).toBe(`${code.slice(0, 3)}-${code.slice(3)}`)

    expect(normalizeRoomCode('ab3-k9p')).toBe('AB3K9P')
    expect(isValidRoomCode('ab3-k9p')).toBe(true)
    expect(isValidRoomCode('AB3')).toBe(false)

    // Copy-paste edge cases (hyphens, spaces, newlines, or full invite URL)
    expect(parseRoomCodeInput('AB3-K9P')).toBe('AB3K9P')
    expect(parseRoomCodeInput('  ab3 - k9p \n')).toBe('AB3K9P')
    expect(
      parseRoomCodeInput(
        'https://b2234913.github.io/dartslive-game/test/?room=AB3-K9P',
      ),
    ).toBe('AB3K9P')
  })

  it('builds and extracts room invite URLs cleanly', () => {
    const url = buildInviteUrl(
      '482-915',
      'https://b2234913.github.io/dartslive-game/test/',
    )
    expect(url).toBe('https://b2234913.github.io/dartslive-game/test/?room=482915')
    expect(extractRoomCodeFromSearch('?room=482915')).toBe('482915')
    expect(extractRoomCodeFromSearch('?room=bad')).toBeNull()
  })

  it('disambiguates identical host/guest display names when building match config', () => {
    const dupGuest: OnlineMember = { ...GUEST, name: 'Victor' }
    const cfg = buildOnlineMatchConfig(
      DEFAULT_ONLINE_CONFIG(true),
      HOST,
      dupGuest,
      true,
      true,
    )
    expect(cfg.players).toEqual(['Victor', 'Victor (2)'])
  })

  it('enforces strict turn-gating for throwing and advancing turns', () => {
    const cfg = buildOnlineMatchConfig(
      DEFAULT_ONLINE_CONFIG(true),
      HOST,
      GUEST,
      true,
      true,
    )
    let match = createMatchState(cfg)

    // P1 (Host, index 0) turn: Host can throw & advance; Guest is locked
    expect(canClientThrowInMatch(match, 0)).toBe(true)
    expect(canClientAdvanceTurnInMatch(match, 0)).toBe(true)
    expect(canClientThrowInMatch(match, 1)).toBe(false)
    expect(canClientAdvanceTurnInMatch(match, 1)).toBe(false)

    // Throw 3 darts as P1 -> waitingForChange = true -> throwing locked for both, only P1 can advance
    const s20 = createDartHit(20, 'OUTER_SINGLE')
    match = applyMatchDart(match, s20).state
    match = applyMatchDart(match, s20).state
    match = applyMatchDart(match, s20).state
    expect(match.activeLeg?.waitingForChange).toBe(true)
    expect(canClientThrowInMatch(match, 0)).toBe(false)
    expect(canClientAdvanceTurnInMatch(match, 0)).toBe(true)
    expect(canClientAdvanceTurnInMatch(match, 1)).toBe(false)
  })
})
