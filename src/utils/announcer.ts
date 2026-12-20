import type { DartAward } from '../game/awards'
import { getSharedAudioContext } from './sound'

const VOICE_VOLUME_STORAGE_KEY = 'dartslive_voice_volume_v1'
let currentVoiceVolume: number | null = null

let voiceGainNode: GainNode | null = null
let voiceGainCtx: AudioContext | null = null
let activeVoiceSource: AudioBufferSourceNode | null = null
const voiceBufferCache = new Map<string, AudioBuffer>()
const voiceFetchInFlight = new Map<string, Promise<AudioBuffer | null>>()
let voicePackPreloaded = false

const CORE_PRELOAD_CLIPS = [
  'ready',
  'you_require',
  'bust',
  'game_shot',
  'game_shot_match',
  'award_low_ton',
  'award_high_ton',
  'award_hat_trick',
  'award_ton_80',
  'award_three_in_a_bed',
  'award_white_horse',
  'award_three_in_the_black',
  'award_nice_one',
  'marks_0',
  'marks_1',
  'marks_2',
  'marks_3',
  'marks_4',
  'marks_5',
  'marks_6',
  'marks_7',
  'marks_8',
  'marks_9',
]

function clampVoiceVolume(v: number): number {
  if (!Number.isFinite(v)) return 1
  return Math.max(0, Math.min(1, v))
}

function getOrCreateVoiceGain(ctx: AudioContext): GainNode {
  if (!voiceGainNode || voiceGainCtx !== ctx) {
    voiceGainNode = ctx.createGain()
    voiceGainNode.gain.setValueAtTime(getVoiceVolume(), ctx.currentTime)
    voiceGainNode.connect(ctx.destination)
    voiceGainCtx = ctx
  }
  return voiceGainNode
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
  if (voiceGainNode && voiceGainCtx) {
    voiceGainNode.gain.setTargetAtTime(clamped, voiceGainCtx.currentTime, 0.015)
  }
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

export function getVoiceClipUrl(clipId: string): string {
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return `${normalizedBase}voices/en-gb/${clipId}.mp3`
}

const KNOWN_TEXT_TO_CLIP: Record<string, string> = {
  ready: 'ready',
  bust: 'bust',
  'half it': 'half_it',
  boom: 'boom',
  'you require': 'you_require',
  'game shot': 'game_shot',
  'game shot and the match': 'game_shot_match',
  'double bull': 'double_bull',
  'one bull': 'one_bull',
  'ton eighty': 'award_ton_80',
  'three in the black': 'award_three_in_the_black',
  'white horse': 'award_white_horse',
  'three in a bed': 'award_three_in_a_bed',
  'hat trick': 'award_hat_trick',
  'high ton': 'award_high_ton',
  'low ton': 'award_low_ton',
  'nice one': 'award_nice_one',
  'no mark': 'marks_0',
  'one mark': 'marks_1',
  'two marks': 'marks_2',
  'three marks': 'marks_3',
  'four marks': 'marks_4',
  'five marks': 'marks_5',
  'six marks': 'marks_6',
  'seven marks': 'marks_7',
  'eight marks': 'marks_8',
  'nine marks': 'marks_9',
}

export function resolveKnownClipId(text: string): string | undefined {
  const normalized = text
    .trim()
    .toLowerCase()
    .replace(/[!.,?]+/g, '')
    .replace(/\s+/g, ' ')
  if (KNOWN_TEXT_TO_CLIP[normalized]) {
    return KNOWN_TEXT_TO_CLIP[normalized]
  }
  for (let n = 0; n <= 180; n += 1) {
    if (numberToEnglishWords(n) === normalized) {
      return `num_${n}`
    }
  }
  return undefined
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
 * 180 -> "one hundred eighty"). Used both for TTS fallback and tests.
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
  /** Optional pre-recorded unified voice clip ID (public/voices/en-gb/<clipId>.mp3) */
  clipId?: string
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
 * Keeps the exact same natural speaker voice (pitch 0.98) across all scores and
 * awards, using wording and subtle pace rather than artificial pitch shifting.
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

function getScoreClipId(score: number): string | undefined {
  const n = Math.floor(score)
  if (Number.isFinite(n) && n >= 0 && n <= 180) {
    return `num_${n}`
  }
  return undefined
}

/**
 * Builds speech segments for a completed 3-dart round using our unified
 * British male announcer voice pack (with automatic TTS fallback > 180).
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
        return [
          {
            text: 'Ton eighty',
            clipId: 'award_ton_80',
            pitch: UNIFIED_VOICE_PITCH,
            rate: 0.96,
          },
        ]
      case 'THREE_IN_THE_BLACK':
        return [
          {
            text: 'Three in the black',
            clipId: 'award_three_in_the_black',
            pitch: UNIFIED_VOICE_PITCH,
            rate: 1.0,
          },
        ]
      case 'WHITE_HORSE':
        return [
          {
            text: 'White horse',
            clipId: 'award_white_horse',
            pitch: UNIFIED_VOICE_PITCH,
            rate: 1.0,
          },
        ]
      case 'THREE_IN_A_BED':
        return [
          {
            text: 'Three in a bed',
            clipId: 'award_three_in_a_bed',
            pitch: UNIFIED_VOICE_PITCH,
            rate: 1.0,
          },
        ]
      case 'HAT_TRICK':
        return [
          {
            text: 'Hat trick',
            clipId: 'award_hat_trick',
            pitch: UNIFIED_VOICE_PITCH,
            rate: 1.0,
          },
        ]
      case 'HIGH_TON':
        return [
          {
            text: 'High ton',
            clipId: 'award_high_ton',
            pitch: UNIFIED_VOICE_PITCH,
            rate: 1.0,
          },
        ]
      case 'LOW_TON':
        return [
          {
            text: 'Low ton',
            clipId: 'award_low_ton',
            pitch: UNIFIED_VOICE_PITCH,
            rate: 1.0,
          },
        ]
      case 'DOUBLE_BULL':
      case 'ONE_BULL':
        return [
          {
            text: 'Nice one',
            clipId: 'award_nice_one',
            pitch: UNIFIED_VOICE_PITCH,
            rate: 1.0,
          },
        ]
    }
  }

  return [
    {
      text: scoreWords,
      clipId: getScoreClipId(total),
      pitch: UNIFIED_VOICE_PITCH,
      rate: 1.0,
    },
  ]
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
  const clipId = safeMarks <= 9 ? `marks_${safeMarks}` : undefined
  if (safeMarks === 0) {
    return [
      { text: 'No mark', clipId, pitch: UNIFIED_VOICE_PITCH, rate: 0.98 },
    ]
  }
  if (safeMarks === 1) {
    return [
      { text: 'One mark', clipId, pitch: UNIFIED_VOICE_PITCH, rate: 1.0 },
    ]
  }
  const word = numberToEnglishWords(safeMarks)
  const capitalized = word.charAt(0).toUpperCase() + word.slice(1)
  return [
    {
      text: `${capitalized} marks`,
      clipId,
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

async function loadVoiceClipBuffer(
  ctx: AudioContext,
  clipId: string,
): Promise<AudioBuffer | null> {
  const cached = voiceBufferCache.get(clipId)
  if (cached) return cached

  const inFlight = voiceFetchInFlight.get(clipId)
  if (inFlight) return inFlight

  const task = (async (): Promise<AudioBuffer | null> => {
    try {
      const res = await fetch(getVoiceClipUrl(clipId))
      if (!res.ok) return null
      const arrayBuf = await res.arrayBuffer()
      const decoded = await ctx.decodeAudioData(arrayBuf)
      voiceBufferCache.set(clipId, decoded)
      return decoded
    } catch {
      return null
    } finally {
      voiceFetchInFlight.delete(clipId)
    }
  })()

  voiceFetchInFlight.set(clipId, task)
  return task
}

function preloadCoreVoiceClips(): void {
  if (voicePackPreloaded || typeof window === 'undefined') return
  const ctx = getSharedAudioContext()
  if (!ctx) return
  voicePackPreloaded = true
  for (const clipId of CORE_PRELOAD_CLIPS) {
    void loadVoiceClipBuffer(ctx, clipId)
  }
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
  preloadCoreVoiceClips()
  if (!isSpeechSupported()) return
  refreshVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices)
}

/**
 * Picks the most expressive English announcer voice available on the device
 * (used strictly as fallback when a clip isn't in the unified MP3 pack).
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
  if (activeVoiceSource) {
    try {
      activeVoiceSource.onended = null
      activeVoiceSource.stop()
      activeVoiceSource.disconnect()
    } catch {
      // Ignore already-stopped source
    }
    activeVoiceSource = null
  }
  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // Ignore speechSynthesis cancel errors
    }
  }
}

function speakSegmentViaTts(
  seg: SpeechSegment,
  volume: number,
  runId: number,
  onFinished: () => void,
): void {
  if (!isSpeechSupported()) {
    onFinished()
    return
  }
  const synth = window.speechSynthesis
  const voice = pickEnglishVoice()
  const lang = voice?.lang || 'en-US'

  const utterance = new SpeechSynthesisUtterance(seg.text)
  utterance.lang = lang
  utterance.pitch = Math.min(2, Math.max(0.5, seg.pitch))
  utterance.rate = Math.min(2, Math.max(0.5, seg.rate))
  utterance.volume = volume
  if (voice) {
    utterance.voice = voice
  }
  utterance.onend = () => {
    if (runId !== activeSpeechRunId) return
    onFinished()
  }
  utterance.onerror = () => {
    if (runId !== activeSpeechRunId) return
    onFinished()
  }
  synth.speak(utterance)
}

export function speakSegments(segments: SpeechSegment[]): void {
  if (typeof window === 'undefined' || segments.length === 0) return
  const volume = getVoiceVolume()
  if (volume <= 0) return

  cancelPendingSpeech()
  const runId = activeSpeechRunId

  const ctx = getSharedAudioContext()
  const bufferPromises = segments.map((seg) => {
    const resolvedClipId = seg.clipId ?? resolveKnownClipId(seg.text)
    if (ctx && resolvedClipId) {
      return loadVoiceClipBuffer(ctx, resolvedClipId)
    }
    return Promise.resolve<AudioBuffer | null>(null)
  })

  const scheduleNext = (index: number, pauseMs: number) => {
    if (runId !== activeSpeechRunId || index >= segments.length) return
    if (pauseMs > 0) {
      pendingSpeechPauseTimer = window.setTimeout(() => {
        pendingSpeechPauseTimer = null
        void playAt(index)
      }, pauseMs)
    } else {
      void playAt(index)
    }
  }

  const playAt = async (index: number): Promise<void> => {
    if (runId !== activeSpeechRunId || index >= segments.length) return
    const seg = segments[index]
    const nextIndex = index + 1
    const pauseMs = seg.pauseAfterMs ?? 0

    const buffer = await bufferPromises[index]
    if (runId !== activeSpeechRunId) return

    if (ctx && buffer) {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume()
        }
        if (runId !== activeSpeechRunId) return

        const gain = getOrCreateVoiceGain(ctx)
        gain.gain.setValueAtTime(getVoiceVolume(), ctx.currentTime)

        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(gain)
        activeVoiceSource = source
        source.onended = () => {
          if (activeVoiceSource === source) {
            activeVoiceSource = null
          }
          if (runId !== activeSpeechRunId) return
          scheduleNext(nextIndex, pauseMs)
        }
        source.start(0)
        return
      } catch {
        // Fall through to TTS if Web Audio playback fails
      }
    }

    speakSegmentViaTts(seg, getVoiceVolume(), runId, () => {
      scheduleNext(nextIndex, pauseMs)
    })
  }

  void playAt(0)
}

export function speakEnglish(
  text: string | string[],
  tone: Partial<SpeechTone> = {},
): void {
  const lines = Array.isArray(text) ? text : [text]
  speakSegments(
    lines.map((line) => ({
      text: line,
      clipId: resolveKnownClipId(line),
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
      {
        text: 'Double bull!',
        clipId: 'double_bull',
        pitch: UNIFIED_VOICE_PITCH,
        rate: 1.04,
      },
    ])
    return
  }
  speakSegments([
    {
      text: 'One bull!',
      clipId: 'one_bull',
      pitch: UNIFIED_VOICE_PITCH,
      rate: 1.04,
    },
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
  speakSegments([
    { text: 'Bust', clipId: 'bust', pitch: UNIFIED_VOICE_PITCH, rate: 0.96 },
  ])
}

export const YOU_REQUIRE_PAUSE_MS = 450

export function buildYouRequireSegments(
  remainingScore: number,
): SpeechSegment[] {
  return [
    {
      text: 'You require',
      clipId: 'you_require',
      pitch: UNIFIED_VOICE_PITCH,
      rate: 0.96,
      pauseAfterMs: YOU_REQUIRE_PAUSE_MS,
    },
    {
      text: numberToEnglishWords(remainingScore),
      clipId: getScoreClipId(remainingScore),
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
      clipId: matchWon ? 'game_shot_match' : 'game_shot',
      pitch: UNIFIED_VOICE_PITCH,
      rate: 0.98,
    },
  ])
}
