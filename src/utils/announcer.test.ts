import { describe, expect, it } from 'vitest'
import { createDartHit } from '../board/dartsliveProtocol'
import { evaluateCricketRoundAward, evaluateRoundAward } from '../game/awards'
import {
  buildCricketRoundSpeechSegments,
  buildRoundSpeechSegments,
  buildYouRequireSegments,
  buildYouRequireSpeech,
  getEmotionTone,
  getVoiceClipUrl,
  numberToEnglishWords,
  resolveKnownClipId,
  UNIFIED_VOICE_PITCH,
  YOU_REQUIRE_PAUSE_MS,
} from './announcer'

describe('English 3-dart result announcer', () => {
  it('converts dart round totals into natural English words', () => {
    expect(numberToEnglishWords(0)).toBe('zero')
    expect(numberToEnglishWords(19)).toBe('nineteen')
    expect(numberToEnglishWords(20)).toBe('twenty')
    expect(numberToEnglishWords(26)).toBe('twenty six')
    expect(numberToEnglishWords(60)).toBe('sixty')
    expect(numberToEnglishWords(100)).toBe('one hundred')
    expect(numberToEnglishWords(140)).toBe('one hundred forty')
    expect(numberToEnglishWords(180)).toBe('one hundred eighty')
  })

  it('keeps the exact same natural voice pitch across all score tiers and awards', () => {
    const lowTone = getEmotionTone(9, null)
    const midTone = getEmotionTone(45, null)
    const goodTone = getEmotionTone(75, null)
    const ton80Award = evaluateRoundAward([
      createDartHit(20, 'TRIPLE'),
      createDartHit(20, 'TRIPLE'),
      createDartHit(20, 'TRIPLE'),
    ])
    const legendaryTone = getEmotionTone(180, ton80Award)

    expect(lowTone.pitch).toBe(UNIFIED_VOICE_PITCH)
    expect(midTone.pitch).toBe(UNIFIED_VOICE_PITCH)
    expect(goodTone.pitch).toBe(UNIFIED_VOICE_PITCH)
    expect(legendaryTone.pitch).toBe(UNIFIED_VOICE_PITCH)
  })

  it('speaks only the pure score or pure award name with no extra adjectives', () => {
    expect(buildRoundSpeechSegments(12, null).map((s) => s.text)).toEqual([
      'twelve',
    ])
    expect(buildRoundSpeechSegments(60, null).map((s) => s.text)).toEqual([
      'sixty',
    ])
    expect(buildRoundSpeechSegments(85, null).map((s) => s.text)).toEqual([
      'eighty five',
    ])

    const oneBull = evaluateRoundAward([
      createDartHit(25, 'OUTER_BULL'),
      createDartHit(5, 'OUTER_SINGLE'),
      createDartHit(5, 'OUTER_SINGLE'),
    ])
    expect(buildRoundSpeechSegments(60, oneBull).map((s) => s.text)).toEqual([
      'Nice one',
    ])

    const lowTon = evaluateRoundAward([
      createDartHit(20, 'TRIPLE'),
      createDartHit(20, 'OUTER_SINGLE'),
      createDartHit(20, 'OUTER_SINGLE'),
    ])
    expect(buildRoundSpeechSegments(100, lowTon).map((s) => s.text)).toEqual([
      'Low ton',
    ])

    const highTon = evaluateRoundAward([
      createDartHit(20, 'TRIPLE'),
      createDartHit(20, 'TRIPLE'),
      createDartHit(25, 'OUTER_BULL'),
    ])
    expect(buildRoundSpeechSegments(170, highTon).map((s) => s.text)).toEqual([
      'High ton',
    ])

    const hatTrick = evaluateRoundAward([
      createDartHit(25, 'OUTER_BULL'),
      createDartHit(25, 'OUTER_BULL'),
      createDartHit(25, 'OUTER_BULL'),
    ])
    expect(buildRoundSpeechSegments(150, hatTrick).map((s) => s.text)).toEqual([
      'Hat trick',
    ])

    const ton80 = evaluateRoundAward([
      createDartHit(20, 'TRIPLE'),
      createDartHit(20, 'TRIPLE'),
      createDartHit(20, 'TRIPLE'),
    ])
    expect(buildRoundSpeechSegments(180, ton80).map((s) => s.text)).toEqual([
      'Ton eighty',
    ])
  })

  it('formats checkout callouts with a dramatic pause before the score ("You require ... XXX")', () => {
    expect(buildYouRequireSpeech(40)).toBe('You require forty')
    expect(buildYouRequireSpeech(50)).toBe('You require fifty')
    expect(buildYouRequireSpeech(120)).toBe('You require one hundred twenty')
    expect(buildYouRequireSpeech(170)).toBe('You require one hundred seventy')

    const segs180 = buildYouRequireSegments(180)
    expect(segs180).toHaveLength(2)
    expect(segs180[0].text).toBe('You require')
    expect(segs180[0].pauseAfterMs).toBe(YOU_REQUIRE_PAUSE_MS)
    expect(segs180[1].text).toBe('one hundred eighty')
  })

  it('announces Cricket rounds by marks count (e.g. "Nine marks") or Cricket awards', () => {
    expect(
      buildCricketRoundSpeechSegments(0, null).map((s) => s.text),
    ).toEqual(['No mark'])
    expect(
      buildCricketRoundSpeechSegments(1, null).map((s) => s.text),
    ).toEqual(['One mark'])
    expect(
      buildCricketRoundSpeechSegments(5, null).map((s) => s.text),
    ).toEqual(['Five marks'])
    expect(
      buildCricketRoundSpeechSegments(9, null).map((s) => s.text),
    ).toEqual(['Nine marks'])

    // T20, T20, T19 = 9 marks (not White Horse / Three in a Bed) -> "Nine marks", never "High ton"
    const nineMarksAward = evaluateCricketRoundAward(
      [
        createDartHit(20, 'TRIPLE'),
        createDartHit(20, 'TRIPLE'),
        createDartHit(19, 'TRIPLE'),
      ],
      9,
    )
    expect(nineMarksAward).toBeNull()
    expect(
      buildCricketRoundSpeechSegments(9, nineMarksAward).map((s) => s.text),
    ).toEqual(['Nine marks'])

    // White Horse -> speaks "White horse"
    const whiteHorse = evaluateCricketRoundAward(
      [
        createDartHit(20, 'TRIPLE'),
        createDartHit(19, 'TRIPLE'),
        createDartHit(18, 'TRIPLE'),
      ],
      9,
    )
    expect(whiteHorse?.id).toBe('WHITE_HORSE')
    expect(
      buildCricketRoundSpeechSegments(9, whiteHorse).map((s) => s.text),
    ).toEqual(['White horse'])
  })

  it('maps scores, Cricket marks, awards, and callouts to unified pre-recorded MP3 clip IDs', () => {
    expect(buildRoundSpeechSegments(60, null)[0].clipId).toBe('num_60')
    expect(buildRoundSpeechSegments(180, null)[0].clipId).toBe('num_180')
    expect(buildRoundSpeechSegments(240, null)[0].clipId).toBeUndefined()

    expect(buildCricketRoundSpeechSegments(0, null)[0].clipId).toBe('marks_0')
    expect(buildCricketRoundSpeechSegments(9, null)[0].clipId).toBe('marks_9')

    const reqSegs = buildYouRequireSegments(170)
    expect(reqSegs[0].clipId).toBe('you_require')
    expect(reqSegs[1].clipId).toBe('num_170')

    expect(resolveKnownClipId('One hundred')).toBe('num_100')
    expect(resolveKnownClipId('ready')).toBe('ready')
    expect(resolveKnownClipId('Half it')).toBe('half_it')
    expect(resolveKnownClipId('Boom!')).toBe('boom')
    expect(getVoiceClipUrl('award_ton_80')).toMatch(/voices\/en-gb\/award_ton_80\.mp3$/)
  })
})
