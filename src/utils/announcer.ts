import type { DartAward } from '../game/awards'

const VOICE_VOLUME_STORAGE_KEY = 'dartslive_voice_volume_v1'
let currentVoiceVolume: number | null = null

function clampVoiceVolume(v: number): number {
  if (!Number.isFinite(v)) return 1
  return Math.max(0, Math.min(1, v))
}

export function getVoiceVolume(): number {
  if (currentVoiceVolume !== null) return currentVoiceVolume
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(VOICE_VOLUME_STORAGE_KEY)
    if (raw !== null) {
      const parsed = Number(raw)
      if (Number.isFinite(parsed)) {
        currentVoiceVolume = clampVoiceVolume(parsed)
        return currentVoiceVolume
      }
    }
  }
  currentVoiceVolume = 1
  return currentVoiceVolume
}

export function setVoiceVolume(volume: number): number {
  const clamped = clampVoiceVolume(volume)
  currentVoiceVolume = clamped
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(VOICE_VOLUME_STORAGE_KEY, String(clamped))
    } catch {
      // Ignore storage error
    }
  }
  return clamped
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

const ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
]

const TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
]

/**
 * Converts a non-negative integer into English words (e.g. 60 -> "sixty",
 * 180 -> "one hundred eighty"). Using English words guarantees Android Chrome
 * TTS always speaks English instead of falling back to Chinese digits.
 */
export function numberToEnglishWords(n: number): string {
  const num = Math.max(0, Math.floor(n))
  if (num < 20) return ONES[num]
  if (num < 100) {
    const ten = Math.floor(num / 10)
    const rest = num % 10
    return rest === 0 ? TENS[ten] : `${TENS[ten]} ${ONES[rest]}`
  }
  if (num < 1000) {
    const hundred = Math.floor(num / 100)
    const rest = num % 100
    return rest === 0
      ? `${ONES[hundred]} hundred`
      : `${ONES[hundred]} hundred ${numberToEnglishWords(rest)}`
  }
  return String(num)
}

export interface SpeechSegment {
  text: string
  pitch: number
  rate: number
  /** Optional explicit dramatic silence (ms) after this segment before speaking the next */
  pauseAfterMs?: number
}

export interface SpeechTone {
  pitch: number
  rate: number
  moodLabel: string
}

export const UNIFIED_VOICE_PITCH = 0.98

/**
 * Keeps the exact same natural speaker voice (pitch 0.98, matching the <50
 * announcer voice) across all scores and awards, using wording and subtle pace
 * rather than artificial pitch shifting.
 */
export function getEmotionTone(
  total: number,
  award?: DartAward | null,
): SpeechTone {
  if (award) {
    switch (award.tier) {
      case 'legendary':
        return { pitch: UNIFIED_VOICE_PITCH, rate: 0.94, moodLabel: 'LEGENDARY' }
      case 'epic':
        return { pitch: UNIFIED_VOICE_PITCH, rate: 1.04, moodLabel: 'EXCITED' }
      case 'rare':
        return { pitch: UNIFIED_VOICE_PITCH, rate: 1.04, moodLabel: 'UPBEAT' }
      case 'common':
        return { pitch: UNIFIED_VOICE_PITCH, rate: 1.04, moodLabel: 'BRIGHT' }
    }
  }

  if (total >= 60) {
    return { pitch: UNIFIED_VOICE_PITCH, rate: 1.03, moodLabel: 'GOOD' }
  }
  return { pitch: UNIFIED_VOICE_PITCH, rate: 1.0, moodLabel: 'STEADY' }
}

/**
 * Builds speech segments for a completed 3-dart round using one consistent
 * natural announcer voice (pitch 0.98).
 * - If an award triggers: announce ONLY the award (no trailing numeric score).
 * - Otherwise: announce the round score in English words.
 */
export function buildRoundSpeechSegments(
  total: number,
  award: DartAward | null,
): SpeechSegment[] {
  const scoreWords = numberToEnglishWords(total)

  if (award) {
    switch (award.id) {
      case 'TON_80':
        return [{ text: 'Ton eighty', pitch: UNIFIED_VOICE_PITCH, rate: 0.96 }]
      case 'THREE_IN_THE_BLACK':
        return [
          { text: 'Three in the black', pitch: UNIFIED_VOICE_PITCH, rate: 1.0 },
        ]
      case 'WHITE_HORSE':
        return [{ text: 'White horse', pitch: UNIFIED_VOICE_PITCH, rate: 1.0 }]
      case 'THREE_IN_A_BED':
        return [
          { text: 'Three in a bed', pitch: UNIFIED_VOICE_PITCH, rate: 1.0 },
        ]
      case 'HAT_TRICK':
        return [{ text: 'Hat trick', pitch: UNIFIED_VOICE_PITCH, rate: 1.0 }]
      case 'HIGH_TON':
        return [{ text: 'High ton', pitch: UNIFIED_VOICE_PITCH, rate: 1.0 }]
      case 'LOW_TON':
        return [{ text: 'Low ton', pitch: UNIFIED_VOICE_PITCH, rate: 1.0 }]
      case 'DOUBLE_BULL':
      case 'ONE_BULL':
        return [{ text: 'Nice one', pitch: UNIFIED_VOICE_PITCH, rate: 1.0 }]
    }
  }

  return [{ text: scoreWords, pitch: UNIFIED_VOICE_PITCH, rate: 1.0 }]
}

/**
 * Builds speech segments for a completed Cricket / Cricket Count-Up round:
 * - If a Cricket award triggers (White Horse / Three in a Bed / Three in the Black / Hat Trick):
 *   announce the award name.
 * - Otherwise: announce the round's marks count ("Nine marks", "Five marks", "One mark", "No mark").
 */
export function buildCricketRoundSpeechSegments(
  marks: number,
  award: DartAward | null,
): SpeechSegment[] {
  if (award) {
    return buildRoundSpeechSegments(0, award)
  }
  const safeMarks = Math.max(0, Math.floor(marks))
  if (safeMarks === 0) {
    return [{ text: 'No mark', pitch: UNIFIED_VOICE_PITCH, rate: 0.98 }]
  }
  if (safeMarks === 1) {
    return [{ text: 'One mark', pitch: UNIFIED_VOICE_PITCH, rate: 1.0 }]
  }
  const word = numberToEnglishWords(safeMarks)
  const capitalized = word.charAt(0).toUpperCase() + word.slice(1)
  return [
    {
      text: `${capitalized} marks`,
      pitch: UNIFIED_VOICE_PITCH,
      rate: safeMarks >= 5 ? 1.02 : 1.0,
    },
  ]
}

/**
 * Backwards-compatible helper returning just the spoken text strings.
 */
export function buildRoundSpeech(
  total: number,
  award: DartAward | null,
): string[] {
  return buildRoundSpeechSegments(total, award).map((s) => s.text)
}

let cachedVoices: SpeechSynthesisVoice[] = []

function refreshVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return []
  const list = window.speechSynthesis.getVoices()
  if (list.length > 0) {
    cachedVoices = list
  }
  return cachedVoices
}

export function initSpeechVoices(): void {
  if (!isSpeechSupported()) return
  refreshVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices)
}

/**
 * Picks the most expressive English announcer voice available on the device
 * (preferring UK Male darts-caller / Natural / Google US English voices).
 */
function pickEnglishVoice(): SpeechSynthesisVoice | null {
  const voices = refreshVoices()
  if (voices.length === 0) return null

  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  if (enVoices.length === 0) return null

  return (
    enVoices.find((v) => /uk.*male/i.test(v.name)) ||
    enVoices.find((v) => /natural|neural|online/i.test(v.name)) ||
    enVoices.find((v) => /google us english/i.test(v.name)) ||
    enVoices.find((v) => v.lang.toLowerCase() === 'en-gb') ||
    enVoices.find((v) => v.lang.toLowerCase() === 'en-us') ||
    enVoices[0]
  )
}

let activeSpeechRunId = 0
let pendingSpeechPauseTimer: number | null = null

export function cancelPendingSpeech(): void {
  activeSpeechRunId += 1
  if (pendingSpeechPauseTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingSpeechPauseTimer)
    pendingSpeechPauseTimer = null
  }
}

export function speakSegments(segments: SpeechSegment[]): void {
  if (!isSpeechSupported() || segments.length === 0) return
  const volume = getVoiceVolume()
  if (volume <= 0) return

  cancelPendingSpeech()
  const runId = activeSpeechRunId

  const synth = window.speechSynthesis
  synth.cancel()

  const voice = pickEnglishVoice()
  const lang = voice?.lang || 'en-US'

  const speakAt = (index: number) => {
    if (runId !== activeSpeechRunId || index >= segments.length) return
    const seg = segments[index]
    const utterance = new SpeechSynthesisUtterance(seg.text)
    utterance.lang = lang
    utterance.pitch = Math.min(2, Math.max(0.5, seg.pitch))
    utterance.rate = Math.min(2, Math.max(0.5, seg.rate))
    utterance.volume = volume
    if (voice) {
      utterance.voice = voice
    }

    const nextIndex = index + 1
    if (nextIndex < segments.length) {
      const pauseMs = seg.pauseAfterMs ?? 0
      utterance.onend = () => {
        if (runId !== activeSpeechRunId) return
        if (pauseMs > 0) {
          pendingSpeechPauseTimer = window.setTimeout(() => {
            pendingSpeechPauseTimer = null
            speakAt(nextIndex)
          }, pauseMs)
        } else {
          speakAt(nextIndex)
        }
      }
    }

    synth.speak(utterance)
  }

  speakAt(0)
}

export function speakEnglish(
  text: string | string[],
  tone: Partial<SpeechTone> = {},
): void {
  const lines = Array.isArray(text) ? text : [text]
  speakSegments(
    lines.map((line) => ({
      text: line,
      pitch: tone.pitch ?? UNIFIED_VOICE_PITCH,
      rate: tone.rate ?? 1.0,
    })),
  )
}

export function announceSingleDartAward(
  award: DartAward,
  enabled: boolean,
): void {
  if (!enabled) return
  if (award.id === 'DOUBLE_BULL') {
    speakSegments([
      { text: 'Double bull!', pitch: UNIFIED_VOICE_PITCH, rate: 1.04 },
    ])
    return
  }
  speakSegments([
    { text: 'One bull!', pitch: UNIFIED_VOICE_PITCH, rate: 1.04 },
  ])
}

export function announceRoundResult(
  total: number,
  award: DartAward | null,
  enabled: boolean,
): void {
  if (!enabled) return
  const segments = buildRoundSpeechSegments(total, award)
  speakSegments(segments)
}

export function announceCricketRoundResult(
  marks: number,
  award: DartAward | null,
  enabled: boolean,
): void {
  if (!enabled) return
  const segments = buildCricketRoundSpeechSegments(marks, award)
  speakSegments(segments)
}

export function announceBust(enabled: boolean): void {
  if (!enabled) return
  speakSegments([{ text: 'Bust', pitch: UNIFIED_VOICE_PITCH, rate: 0.96 }])
}

export const YOU_REQUIRE_PAUSE_MS = 450

export function buildYouRequireSegments(
  remainingScore: number,
): SpeechSegment[] {
  return [
    {
      text: 'You require',
      pitch: UNIFIED_VOICE_PITCH,
      rate: 0.96,
      pauseAfterMs: YOU_REQUIRE_PAUSE_MS,
    },
    {
      text: numberToEnglishWords(remainingScore),
      pitch: UNIFIED_VOICE_PITCH,
      rate: 0.95,
    },
  ]
}

export function buildYouRequireSpeech(remainingScore: number): string {
  return `You require ${numberToEnglishWords(remainingScore)}`
}

export function announceYouRequire(
  remainingScore: number,
  enabled: boolean,
): void {
  if (!enabled || remainingScore <= 0) return
  speakSegments(buildYouRequireSegments(remainingScore))
}

export function announceGameShot(matchWon: boolean, enabled: boolean): void {
  if (!enabled) return
  speakSegments([
    {
      text: matchWon ? 'Game shot and the match' : 'Game shot',
      pitch: UNIFIED_VOICE_PITCH,
      rate: 0.98,
    },
  ])
}
