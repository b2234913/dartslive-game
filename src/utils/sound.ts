import type { DartHit } from '../board/types'
import type { AwardTier } from '../game/awards'

export type SoundSlot =
  | 'single'
  | 'double'
  | 'triple'
  | 's_bull'
  | 'd_bull'
  | 'miss'
  | 'change'

export type SoundPreset = 'ding' | 'pew' | 'cyber'

export interface SoundProfileOverride {
  preset?: SoundPreset | null
  customClips?: Partial<Record<SoundSlot, string>>
}

export const SOUND_PRESETS: Array<{
  id: SoundPreset
  name: string
  shortName: string
  desc: string
}> = [
  {
    id: 'ding',
    name: '叮叮叮 (清脆鈴響)',
    shortName: '叮叮叮',
    desc: '2倍「叮叮」、3倍「叮叮叮！」',
  },
  {
    id: 'pew',
    name: '啾啾啾 (街機雷射)',
    shortName: '啾啾啾',
    desc: '2倍「啾啾」、3倍「啾啾啾！」',
  },
  {
    id: 'cyber',
    name: '重低音衝擊',
    shortName: '重低音衝擊',
    desc: '2倍 / 3倍低音斬擊連發',
  },
]

export const SOUND_SLOT_META: Array<{
  slot: SoundSlot
  title: string
  subtitle: string
  accent: string
}> = [
  {
    slot: 'd_bull',
    title: 'D-BULL (D50)',
    subtitle: '內紅心 — 重低音爆發 + 雙八度電子和弦',
    accent: 'text-rose-300 border-rose-500/40 bg-rose-500/10',
  },
  {
    slot: 's_bull',
    title: 'S-BULL (S50)',
    subtitle: '外紅心 — 電能衝擊 + 明亮雙音環響',
    accent: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
  },
  {
    slot: 'triple',
    title: 'TRIPLE (三倍區)',
    subtitle: '三倍 — 3 連擊遞增衝擊（叩！叩！轟！！）',
    accent: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10',
  },
  {
    slot: 'double',
    title: 'DOUBLE (雙倍區)',
    subtitle: '雙倍 — 2 連擊遞增衝擊（叩！叮！）',
    accent: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
  },
  {
    slot: 'single',
    title: 'SINGLE (單倍區)',
    subtitle: '單倍 — 俐落電子靶命中聲',
    accent: 'text-slate-200 border-slate-700 bg-slate-800/70',
  },
  {
    slot: 'miss',
    title: 'MISS (脫靶)',
    subtitle: '脫靶沉悶低音',
    accent: 'text-slate-400 border-slate-700 bg-slate-900',
  },
  {
    slot: 'change',
    title: 'CHANGE (換人 / 下一輪過場)',
    subtitle: '換人與換輪過場滑音 + 上揚電子提示音',
    accent: 'text-indigo-300 border-indigo-500/40 bg-indigo-500/10',
  },
]

const STORAGE_KEY = 'dartslive_custom_sounds_v1'
const PRESET_STORAGE_KEY = 'dartslive_sound_preset_v1'
const SFX_VOLUME_STORAGE_KEY = 'dartslive_sfx_volume_v1'
const MAX_CLIP_BYTES = 512 * 1024 // 512 KB per global custom hit SFX clip
export const MAX_USER_CLIP_BYTES = 320 * 1024 // 320 KB per per-user custom SFX clip

let audioCtx: AudioContext | null = null
let masterCompressor: DynamicsCompressorNode | null = null
let masterSfxGain: GainNode | null = null
const decodedCustomBuffers = new Map<SoundSlot, AudioBuffer>()
const decodedDataUrlBuffers = new Map<string, AudioBuffer>()
let customDataUrls: Partial<Record<SoundSlot, string>> = {}
let customLoaded = false
let currentPreset: SoundPreset | null = null
let currentSfxVolume: number | null = null

function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return 1
  return Math.max(0, Math.min(1, v))
}

export function getSfxVolume(): number {
  if (currentSfxVolume !== null) return currentSfxVolume
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(SFX_VOLUME_STORAGE_KEY)
    if (raw !== null) {
      const parsed = Number(raw)
      if (Number.isFinite(parsed)) {
        currentSfxVolume = clampVolume(parsed)
        return currentSfxVolume
      }
    }
  }
  currentSfxVolume = 1
  return currentSfxVolume
}

export function setSfxVolume(volume: number): number {
  const clamped = clampVolume(volume)
  currentSfxVolume = clamped
  if (audioCtx && masterSfxGain) {
    masterSfxGain.gain.setTargetAtTime(clamped, audioCtx.currentTime, 0.015)
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SFX_VOLUME_STORAGE_KEY, String(clamped))
    } catch {
      // Ignore storage error
    }
  }
  return clamped
}

export function getSoundPreset(): SoundPreset {
  if (currentPreset) return currentPreset
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(PRESET_STORAGE_KEY)
    if (saved === 'ding' || saved === 'pew' || saved === 'cyber') {
      currentPreset = saved
      return saved
    }
  }
  currentPreset = 'ding'
  return currentPreset
}

export function setSoundPreset(preset: SoundPreset): void {
  currentPreset = preset
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PRESET_STORAGE_KEY, preset)
    } catch {
      // Ignore storage error
    }
  }
}

function getAudioEngine(): {
  ctx: AudioContext
  dest: AudioNode
} | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!Ctx) return null
    audioCtx = new Ctx()

    masterCompressor = audioCtx.createDynamicsCompressor()
    masterCompressor.threshold.setValueAtTime(-12, audioCtx.currentTime)
    masterCompressor.knee.setValueAtTime(14, audioCtx.currentTime)
    masterCompressor.ratio.setValueAtTime(6, audioCtx.currentTime)
    masterCompressor.attack.setValueAtTime(0.003, audioCtx.currentTime)
    masterCompressor.release.setValueAtTime(0.18, audioCtx.currentTime)

    masterSfxGain = audioCtx.createGain()
    masterSfxGain.gain.setValueAtTime(getSfxVolume(), audioCtx.currentTime)

    masterCompressor.connect(masterSfxGain)
    masterSfxGain.connect(audioCtx.destination)
  }

  if (audioCtx.state === 'suspended') {
    void audioCtx.resume()
  }

  return {
    ctx: audioCtx,
    dest: masterCompressor ?? audioCtx.destination,
  }
}

/**
 * Exposes the shared, user-gesture-unlocked Web AudioContext so the voice
 * announcer can play unified pre-recorded MP3 voice clips with full iOS Safari
 * volume control and zero autoplay blocking.
 */
export function getSharedAudioContext(): AudioContext | null {
  return getAudioEngine()?.ctx ?? null
}

function ensureCustomSoundsLoaded(): void {
  if (customLoaded || typeof window === 'undefined') return
  customLoaded = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      customDataUrls = JSON.parse(raw) as Partial<Record<SoundSlot, string>>
    }
  } catch {
    customDataUrls = {}
  }
}

export function getCustomSoundSlots(): SoundSlot[] {
  ensureCustomSoundsLoaded()
  return Object.keys(customDataUrls) as SoundSlot[]
}

async function decodeSlotBuffer(
  slot: SoundSlot,
  dataUrl: string,
): Promise<AudioBuffer | null> {
  const engine = getAudioEngine()
  if (!engine) return null
  try {
    const response = await fetch(dataUrl)
    const arrayBuffer = await response.arrayBuffer()
    const audioBuffer = await engine.ctx.decodeAudioData(arrayBuffer)
    decodedCustomBuffers.set(slot, audioBuffer)
    return audioBuffer
  } catch {
    return null
  }
}

export async function saveCustomSound(
  slot: SoundSlot,
  file: File,
): Promise<{ ok: boolean; error?: string }> {
  ensureCustomSoundsLoaded()
  if (file.size > MAX_CLIP_BYTES) {
    return {
      ok: false,
      error: '單一音效檔請小於 512 KB（建議 0.5 ~ 3 秒短音效 MP3 / WAV）',
    }
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('讀取檔案失敗'))
    reader.readAsDataURL(file)
  })

  const decoded = await decodeSlotBuffer(slot, dataUrl)
  if (!decoded) {
    return { ok: false, error: '無法解碼此音訊格式，請使用 MP3 / WAV / OGG' }
  }

  customDataUrls[slot] = dataUrl
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(customDataUrls))
  } catch {
    return {
      ok: false,
      error: '瀏覽器儲存空間不足，請改用較小的 MP3 檔案',
    }
  }
  return { ok: true }
}

export function clearCustomSound(slot: SoundSlot): void {
  ensureCustomSoundsLoaded()
  delete customDataUrls[slot]
  decodedCustomBuffers.delete(slot)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(customDataUrls))
  } catch {
    // Ignore storage write error
  }
}

export function clearAllCustomSounds(): void {
  customDataUrls = {}
  decodedCustomBuffers.clear()
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage error
  }
}

async function decodeDataUrlBuffer(
  dataUrl: string,
): Promise<AudioBuffer | null> {
  const existing = decodedDataUrlBuffers.get(dataUrl)
  if (existing) return existing
  const engine = getAudioEngine()
  if (!engine) return null
  try {
    const response = await fetch(dataUrl)
    const arrayBuffer = await response.arrayBuffer()
    const audioBuffer = await engine.ctx.decodeAudioData(arrayBuffer)
    // Keep cache bounded
    if (decodedDataUrlBuffers.size > 48) {
      const oldest = decodedDataUrlBuffers.keys().next().value
      if (oldest !== undefined) decodedDataUrlBuffers.delete(oldest)
    }
    decodedDataUrlBuffers.set(dataUrl, audioBuffer)
    return audioBuffer
  } catch {
    return null
  }
}

export async function decodeAndValidateAudioFile(
  file: File,
  maxBytes = MAX_USER_CLIP_BYTES,
): Promise<{ ok: true; dataUrl: string } | { ok: false; error: string }> {
  if (file.size > maxBytes) {
    const maxKb = Math.round(maxBytes / 1024)
    return {
      ok: false,
      error: `單一音效檔請小於 ${maxKb} KB（建議 0.5 ~ 2.5 秒短音效 MP3 / WAV）`,
    }
  }

  let dataUrl: string
  try {
    dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('讀取檔案失敗'))
      reader.readAsDataURL(file)
    })
  } catch {
    return { ok: false, error: '讀取音訊檔案失敗' }
  }

  const decoded = await decodeDataUrlBuffer(dataUrl)
  if (!decoded) {
    return { ok: false, error: '無法解碼此音訊格式，請使用 MP3 / WAV / OGG' }
  }
  return { ok: true, dataUrl }
}

export function preloadCustomSoundClips(dataUrls: string[]): void {
  for (const url of dataUrls) {
    if (url && !decodedDataUrlBuffers.has(url)) {
      void decodeDataUrlBuffer(url)
    }
  }
}

function tryPlayCustomDataUrl(dataUrl: string): boolean {
  const engine = getAudioEngine()
  if (!engine) return false

  const cached = decodedDataUrlBuffers.get(dataUrl)
  if (cached) {
    const src = engine.ctx.createBufferSource()
    src.buffer = cached
    src.connect(engine.dest)
    src.start()
    return true
  }

  void decodeDataUrlBuffer(dataUrl).then((buf) => {
    if (!buf) return
    const src = engine.ctx.createBufferSource()
    src.buffer = buf
    src.connect(engine.dest)
    src.start()
  })
  return true
}

function tryPlayCustomSlot(slot: SoundSlot): boolean {
  ensureCustomSoundsLoaded()
  const dataUrl = customDataUrls[slot]
  if (!dataUrl) return false

  const engine = getAudioEngine()
  if (!engine) return false

  const cached = decodedCustomBuffers.get(slot)
  if (cached) {
    const src = engine.ctx.createBufferSource()
    src.buffer = cached
    src.connect(engine.dest)
    src.start()
    return true
  }

  void decodeSlotBuffer(slot, dataUrl).then((buf) => {
    if (!buf) return
    const src = engine.ctx.createBufferSource()
    src.buffer = buf
    src.connect(engine.dest)
    src.start()
  })
  return true
}

// --- Low-level Web Audio building blocks ---

function playOsc(
  freq: number,
  duration: number,
  options: {
    type?: OscillatorType
    gain?: number
    delay?: number
    endFreq?: number
    detune?: number
    filterFreq?: number
    attack?: number
  } = {},
) {
  const engine = getAudioEngine()
  if (!engine) return
  const { ctx, dest } = engine

  const delay = options.delay ?? 0
  const start = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = options.type ?? 'sine'
  osc.frequency.setValueAtTime(freq, start)
  if (options.detune) {
    osc.detune.setValueAtTime(options.detune, start)
  }
  if (options.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, options.endFreq),
      start + duration,
    )
  }

  const peak = options.gain ?? 0.16
  const attack = options.attack ?? 0.005
  gain.gain.setValueAtTime(0.0008, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0005, start + duration)

  if (options.filterFreq) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(options.filterFreq, start)
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(250, options.filterFreq * 0.25),
      start + duration,
    )
    filter.Q.setValueAtTime(3.0, start)
    osc.connect(filter)
    filter.connect(gain)
  } else {
    osc.connect(gain)
  }

  gain.connect(dest)
  osc.start(start)
  osc.stop(start + duration + 0.03)
}

function playNoiseBurst(options: {
  duration: number
  gain: number
  delay?: number
  filterType?: BiquadFilterType
  startFreq: number
  endFreq?: number
  q?: number
  attackRatio?: number
}) {
  const engine = getAudioEngine()
  if (!engine) return
  const { ctx, dest } = engine

  const delay = options.delay ?? 0
  const start = ctx.currentTime + delay
  const frameCount = Math.max(1, Math.floor(ctx.sampleRate * options.duration))
  const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate)
  const data = buffer.getChannelData(0)

  for (let i = 0; i < frameCount; i++) {
    data[i] = Math.random() * 2 - 1
  }

  const src = ctx.createBufferSource()
  src.buffer = buffer

  const filter = ctx.createBiquadFilter()
  filter.type = options.filterType ?? 'bandpass'
  filter.frequency.setValueAtTime(options.startFreq, start)
  if (options.endFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(80, options.endFreq),
      start + options.duration,
    )
  }
  filter.Q.setValueAtTime(options.q ?? 1.4, start)

  const gain = ctx.createGain()
  const attackTime = Math.max(
    0.004,
    options.duration * (options.attackRatio ?? 0.08),
  )
  gain.gain.setValueAtTime(0.0008, start)
  gain.gain.linearRampToValueAtTime(options.gain, start + attackTime)
  gain.gain.exponentialRampToValueAtTime(0.0005, start + options.duration)

  src.connect(filter)
  filter.connect(gain)
  gain.connect(dest)

  src.start(start)
  src.stop(start + options.duration + 0.03)
}

// --- Crystal "叮" helper (bell-like arcade ping with bright metallic overtone) ---
function playDingHit(freq: number, delay: number, duration: number, gain: number) {
  // Fundamental crystal bell tone
  playOsc(freq, duration, {
    type: 'sine',
    gain,
    delay,
    attack: 0.003,
  })
  // Crisp triangle body
  playOsc(freq, duration * 0.72, {
    type: 'triangle',
    gain: gain * 0.45,
    delay,
    attack: 0.003,
  })
  // Bright 2x harmonic sparkle ("叮" metallic ring)
  playOsc(freq * 2, duration * 0.55, {
    type: 'sine',
    gain: gain * 0.35,
    delay,
    attack: 0.002,
  })
  // Tiny 3x bell transient
  playOsc(freq * 3, Math.min(0.09, duration * 0.3), {
    type: 'sine',
    gain: gain * 0.16,
    delay,
    attack: 0.002,
  })
}

// --- Arcade Laser "啾" helper (snappy frequency chirp pew!) ---
function playPewHit(
  startFreq: number,
  endFreq: number,
  delay: number,
  duration: number,
  gain: number,
) {
  playOsc(startFreq, duration, {
    type: 'sine',
    gain,
    delay,
    endFreq,
    attack: 0.003,
  })
  playOsc(startFreq * 1.5, duration * 0.85, {
    type: 'triangle',
    gain: gain * 0.42,
    delay,
    endFreq: endFreq * 1.5,
    attack: 0.003,
  })
}

// --- Presets ---

export function playSlotSound(
  slot: SoundSlot,
  override?: SoundPreset | SoundProfileOverride,
): void {
  let preset: SoundPreset

  if (typeof override === 'string') {
    preset = override
  } else if (override) {
    const userClip = override.customClips?.[slot]
    if (userClip && tryPlayCustomDataUrl(userClip)) {
      return
    }
    if (override.preset) {
      preset = override.preset
    } else {
      // User follows global sound settings
      if (tryPlayCustomSlot(slot)) return
      preset = getSoundPreset()
    }
  } else {
    if (tryPlayCustomSlot(slot)) return
    preset = getSoundPreset()
  }

  switch (slot) {
    case 'miss': {
      playOsc(165, 0.18, { type: 'triangle', gain: 0.16, endFreq: 72 })
      playNoiseBurst({
        duration: 0.07,
        gain: 0.08,
        filterType: 'lowpass',
        startFreq: 500,
        endFreq: 160,
      })
      return
    }

    case 'single': {
      if (preset === 'ding') {
        playDingHit(1046.5, 0, 0.16, 0.18) // Crisp single "叮!" (C6)
        return
      }
      if (preset === 'pew') {
        playPewHit(1850, 760, 0, 0.11, 0.19) // Crisp single "啾!"
        return
      }
      // cyber
      playNoiseBurst({
        duration: 0.035,
        gain: 0.14,
        filterType: 'highpass',
        startFreq: 1800,
        q: 0.9,
      })
      playOsc(190, 0.07, { type: 'sine', gain: 0.18, endFreq: 85 })
      playOsc(660, 0.11, { type: 'triangle', gain: 0.15 })
      return
    }

    case 'double': {
      if (preset === 'ding') {
        // Crystal "叮—叮!" (2 sparkling ascending bells: C6 -> E6)
        playDingHit(1046.5, 0, 0.16, 0.19)
        playDingHit(1318.51, 0.105, 0.24, 0.22)
        return
      }
      if (preset === 'pew') {
        // Arcade "啾—啾!" (2 snappy rising laser chirps)
        playPewHit(1700, 720, 0, 0.095, 0.19)
        playPewHit(2300, 980, 0.105, 0.14, 0.22)
        return
      }
      // cyber
      const strikes = [
        { delay: 0, freq: 739.99, shimmer: 1479.98, kick: 0.2, gain: 0.15 },
        { delay: 0.105, freq: 987.77, shimmer: 1975.53, kick: 0.26, gain: 0.19 },
      ]
      for (const s of strikes) {
        playNoiseBurst({
          duration: 0.04,
          gain: 0.14,
          delay: s.delay,
          filterType: 'highpass',
          startFreq: 2000,
          q: 1.1,
        })
        playOsc(175, 0.075, {
          type: 'sine',
          gain: s.kick,
          delay: s.delay,
          endFreq: 72,
        })
        playOsc(s.freq, 0.12, { type: 'triangle', gain: s.gain, delay: s.delay })
        playOsc(s.shimmer, 0.11, {
          type: 'sine',
          gain: s.gain * 0.48,
          delay: s.delay + 0.008,
        })
      }
      return
    }

    case 'triple': {
      if (preset === 'ding') {
        // Iconic crystal "叮—叮—叮!!" (3 sparkling ascending bells: C6 -> E6 -> G6 + C7 shimmer)
        playDingHit(1046.5, 0, 0.15, 0.18)
        playDingHit(1318.51, 0.095, 0.15, 0.2)
        playDingHit(1567.98, 0.19, 0.34, 0.24)
        playOsc(2093.0, 0.34, { type: 'sine', gain: 0.1, delay: 0.2 })
        return
      }
      if (preset === 'pew') {
        // Classic arcade "啾—啾—啾!!" (3 escalating laser pews + bright finish)
        playPewHit(1600, 680, 0, 0.085, 0.18)
        playPewHit(2050, 880, 0.095, 0.085, 0.2)
        playPewHit(2750, 1180, 0.19, 0.17, 0.24)
        playDingHit(1760, 0.22, 0.24, 0.12)
        return
      }
      // cyber
      const strikes = [
        { delay: 0, freq: 659.25, shimmer: 1318.51, kick: 0.2, gain: 0.14, dur: 0.085, isFinal: false },
        { delay: 0.095, freq: 830.61, shimmer: 1661.22, kick: 0.24, gain: 0.16, dur: 0.085, isFinal: false },
        { delay: 0.19, freq: 1318.51, shimmer: 1975.53, kick: 0.32, gain: 0.2, dur: 0.26, isFinal: true },
      ]
      for (const s of strikes) {
        playNoiseBurst({
          duration: s.isFinal ? 0.14 : 0.038,
          gain: s.isFinal ? 0.2 : 0.14,
          delay: s.delay,
          filterType: s.isFinal ? 'bandpass' : 'highpass',
          startFreq: s.isFinal ? 4800 : 2200,
          endFreq: s.isFinal ? 950 : undefined,
          q: s.isFinal ? 2.0 : 1.1,
        })
        playOsc(s.isFinal ? 190 : 175, s.isFinal ? 0.18 : 0.07, {
          type: 'sine',
          gain: s.kick,
          delay: s.delay,
          endFreq: s.isFinal ? 48 : 72,
        })
        playOsc(s.freq, s.dur + 0.04, {
          type: 'triangle',
          gain: s.gain,
          delay: s.delay,
        })
        playOsc(s.shimmer, s.dur + 0.03, {
          type: 'sine',
          gain: s.gain * 0.55,
          delay: s.delay + 0.008,
        })
      }
      return
    }

    case 's_bull': {
      // DARTSLIVE3 S50 (Outer Bull): Deep punchy bull boom + bright crystal/laser ring
      playOsc(150, 0.24, { type: 'sine', gain: 0.3, endFreq: 46 })
      if (preset === 'pew') {
        playPewHit(2600, 980, 0, 0.16, 0.22)
        playDingHit(1479.98, 0.05, 0.32, 0.16)
      } else {
        playDingHit(987.77, 0, 0.26, 0.2)
        playDingHit(1479.98, 0.05, 0.34, 0.2)
      }
      return
    }

    case 'd_bull': {
      // DARTSLIVE3 D50 (Inner / Black Bull): Massive sub-drop + explosive sparkle chord!
      playOsc(195, 0.34, { type: 'sine', gain: 0.36, endFreq: 36 })
      playNoiseBurst({
        duration: 0.2,
        gain: 0.2,
        filterType: 'bandpass',
        startFreq: 5800,
        endFreq: 850,
        q: 1.8,
      })
      if (preset === 'pew') {
        playPewHit(3100, 1100, 0, 0.14, 0.22)
        playPewHit(3600, 1480, 0.075, 0.18, 0.22)
        playDingHit(1975.53, 0.11, 0.42, 0.2)
      } else {
        playDingHit(987.77, 0, 0.32, 0.18)
        playDingHit(1318.51, 0.045, 0.38, 0.2)
        playDingHit(1975.53, 0.09, 0.48, 0.22)
      }
      return
    }

    case 'change': {
      // DARTSLIVE-style futuristic player/round transition swoosh + bright 3-note cadence
      playNoiseBurst({
        duration: 0.22,
        gain: 0.16,
        filterType: 'bandpass',
        startFreq: 420,
        endFreq: 3200,
        q: 1.8,
        attackRatio: 0.3,
      })
      playOsc(140, 0.14, { type: 'sine', gain: 0.2, endFreq: 70 })

      if (preset === 'pew') {
        playPewHit(1100, 2200, 0.03, 0.12, 0.18)
        playDingHit(1318.51, 0.13, 0.24, 0.18)
        playDingHit(1661.22, 0.21, 0.3, 0.2)
      } else {
        // Sparkling ascending arcade transition (E5 -> G#5 -> B5 -> E6)
        playOsc(659.25, 0.11, {
          type: 'triangle',
          gain: 0.17,
          delay: 0.02,
        })
        playOsc(830.61, 0.12, {
          type: 'triangle',
          gain: 0.18,
          delay: 0.095,
        })
        playDingHit(987.77, 0.165, 0.22, 0.19)
        playDingHit(1318.51, 0.225, 0.32, 0.22)
      }
      return
    }
  }
}

export function hitToSoundSlot(hit: DartHit): SoundSlot {
  switch (hit.ring) {
    case 'INNER_BULL':
      return 'd_bull'
    case 'OUTER_BULL':
      return 's_bull'
    case 'TRIPLE':
      return 'triple'
    case 'DOUBLE':
      return 'double'
    case 'MISS':
      return 'miss'
    case 'INNER_SINGLE':
    case 'OUTER_SINGLE':
      return 'single'
  }
}

export function playHitSound(
  hit: DartHit,
  profile?: SoundProfileOverride,
): void {
  playSlotSound(hitToSoundSlot(hit), profile)
}

export function playChangeSound(profile?: SoundProfileOverride): void {
  playSlotSound('change', profile)
}

export function playBustSound(): void {
  playOsc(240, 0.22, { type: 'sawtooth', gain: 0.14, endFreq: 145, filterFreq: 1200 })
  playOsc(160, 0.36, {
    type: 'sawtooth',
    gain: 0.15,
    delay: 0.18,
    endFreq: 75,
    filterFreq: 900,
  })
}

export function playVictorySound(): void {
  playAwardFanfare('legendary')
}

/**
 * Cartoon-arcade cannon / pirate barrel / bomb explosion SFX for Party Games!
 */
export function playExplosionSound(): void {
  // Massive sub-bass boom drop
  playOsc(160, 0.72, { type: 'sine', gain: 0.42, endFreq: 24, attack: 0.004 })
  playOsc(95, 0.65, {
    type: 'sawtooth',
    gain: 0.24,
    endFreq: 28,
    filterFreq: 680,
    attack: 0.004,
  })
  // Explosive debris rumble burst
  playNoiseBurst({
    duration: 0.82,
    gain: 0.34,
    filterType: 'lowpass',
    startFreq: 2600,
    endFreq: 180,
    q: 1.0,
    attackRatio: 0.02,
  })
  // Comic "pirate pop / spring" boing accent right after the blast
  playOsc(240, 0.24, {
    type: 'triangle',
    gain: 0.2,
    delay: 0.14,
    endFreq: 880,
    attack: 0.01,
  })
}

/**
 * Crisp crystalline brick shatter / territory steal power chime for Party Games!
 */
export function playBrickSmashSound(): void {
  playNoiseBurst({
    duration: 0.09,
    gain: 0.2,
    filterType: 'highpass',
    startFreq: 2800,
    q: 1.2,
  })
  playDingHit(1318.51, 0, 0.14, 0.17)
  playDingHit(1760, 0.055, 0.18, 0.2)
  playDingHit(2093, 0.11, 0.24, 0.2)
}

/**
 * Cascading stone/brick rumble + tumbling clatter SFX when unsupported bricks collapse!
 */
export function playBrickCollapseSound(collapsedCount = 3): void {
  const clacks = Math.min(8, Math.max(2, collapsedCount))
  // Low structural rumble underneath
  playNoiseBurst({
    duration: 0.45 + clacks * 0.05,
    gain: 0.2,
    delay: 0.08,
    filterType: 'lowpass',
    startFreq: 950,
    endFreq: 220,
    q: 1.1,
    attackRatio: 0.12,
  })
  // Cascading descending brick clacks + rising bonus sparkles
  for (let i = 0; i < clacks; i++) {
    const t = 0.09 + i * 0.065
    playNoiseBurst({
      duration: 0.045,
      gain: 0.14,
      delay: t,
      filterType: 'bandpass',
      startFreq: 1800 - i * 110,
      q: 2.2,
    })
    playOsc(420 - i * 24, 0.08, {
      type: 'triangle',
      gain: 0.12,
      delay: t,
      endFreq: 160,
    })
    playDingHit(987.77 + i * 130, t + 0.02, 0.14, 0.11)
  }
}

/**
 * Classic realistic metallic coin flick & airborne spinning ring
 * (Bessel-mode inharmonic metallic partials + 14 Hz spin flutter, ~1.0s).
 */
export function playCoinFlipSound(): void {
  const engine = getAudioEngine()
  if (!engine) return
  const { ctx, dest } = engine
  const now = ctx.currentTime

  // 1. Crisp thumb-nail flick transient
  playNoiseBurst({
    duration: 0.024,
    gain: 0.24,
    filterType: 'bandpass',
    startFreq: 4800,
    endFreq: 2600,
    q: 2.2,
    attackRatio: 0.05,
  })
  playOsc(1650, 0.032, { type: 'triangle', gain: 0.16, endFreq: 3100, attack: 0.002 })

  // 2. Spinning metallic coin ring (inharmonic silver/brass coin partials + LFO spin flutter)
  const duration = 0.98
  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(0.0008, now)
  masterGain.gain.exponentialRampToValueAtTime(0.32, now + 0.008)
  masterGain.gain.exponentialRampToValueAtTime(0.0008, now + duration)

  // Subtle amplitude modulation to emulate the coin spinning in mid-air
  const lfo = ctx.createOscillator()
  const lfoDepth = ctx.createGain()
  const amGain = ctx.createGain()
  amGain.gain.setValueAtTime(0.84, now)
  lfo.frequency.setValueAtTime(15, now)
  lfo.frequency.exponentialRampToValueAtTime(9.5, now + duration)
  lfoDepth.gain.setValueAtTime(0.16, now)
  lfo.connect(lfoDepth)
  lfoDepth.connect(amGain.gain)

  masterGain.connect(amGain)
  amGain.connect(dest)

  // Classic circular metal coin resonant overtones
  const partials: Array<{ freq: number; amp: number; decay: number }> = [
    { freq: 2640, amp: 0.34, decay: 0.96 },
    { freq: 4195, amp: 0.28, decay: 0.88 },
    { freq: 6180, amp: 0.2, decay: 0.72 },
    { freq: 7860, amp: 0.12, decay: 0.52 },
    { freq: 10420, amp: 0.07, decay: 0.3 },
  ]

  for (const p of partials) {
    const osc = ctx.createOscillator()
    const pGain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(p.freq, now)
    // Tiny upward shimmer right at flick
    osc.frequency.exponentialRampToValueAtTime(p.freq * 1.006, now + 0.06)
    osc.frequency.exponentialRampToValueAtTime(p.freq, now + p.decay)

    pGain.gain.setValueAtTime(p.amp, now)
    pGain.gain.exponentialRampToValueAtTime(0.0005, now + p.decay)

    osc.connect(pGain)
    pGain.connect(masterGain)
    osc.start(now)
    osc.stop(now + p.decay + 0.03)
  }

  lfo.start(now)
  lfo.stop(now + duration + 0.03)
}

/**
 * Crisp metallic coin catch / landing double-clink when the coin toss result locks in.
 */
export function playCoinResultSound(): void {
  // Catch / slap metallic clink
  playNoiseBurst({
    duration: 0.035,
    gain: 0.18,
    filterType: 'bandpass',
    startFreq: 3400,
    endFreq: 1600,
    q: 1.8,
  })
  playOsc(2640, 0.14, { type: 'sine', gain: 0.15, attack: 0.002 })
  playOsc(4195, 0.11, { type: 'sine', gain: 0.11, attack: 0.002 })
  // Bright result lock-in chime
  playDingHit(1318.51, 0.06, 0.22, 0.16)
  playDingHit(1760, 0.13, 0.3, 0.19)
}

/**
 * Distinct ~1.05s dramatic Final Round warning SFX played at the start of the last round.
 */
export function playFinalRoundSound(): void {
  // Deep dramatic heartbeat sub-pulses
  playOsc(135, 0.34, { type: 'sine', gain: 0.34, delay: 0, endFreq: 42 })
  playOsc(150, 0.42, { type: 'sine', gain: 0.36, delay: 0.38, endFreq: 40 })

  // Rising arcade tension whoosh
  playNoiseBurst({
    duration: 0.48,
    gain: 0.16,
    delay: 0.04,
    filterType: 'bandpass',
    startFreq: 380,
    endFreq: 4200,
    q: 2.0,
    attackRatio: 0.45,
  })

  // Unmistakable dramatic 4-hit Final Round brassy alert cadence (~1.05s total)
  const hits: Array<{ freq: number; delay: number; dur: number; gain: number }> = [
    { freq: 739.99, delay: 0.0, dur: 0.16, gain: 0.2 }, // F#5
    { freq: 739.99, delay: 0.19, dur: 0.16, gain: 0.21 }, // F#5
    { freq: 987.77, delay: 0.38, dur: 0.2, gain: 0.23 }, // B5
    { freq: 1479.98, delay: 0.58, dur: 0.48, gain: 0.25 }, // F#6 (climax hold)
  ]

  for (const h of hits) {
    playOsc(h.freq, h.dur, {
      type: 'sawtooth',
      gain: h.gain * 0.42,
      delay: h.delay,
      filterFreq: 3800,
      attack: 0.004,
    })
    playDingHit(h.freq, h.delay, h.dur, h.gain)
  }
}

export function playGameStartSound(): void {
  // Crisp "GAME ON" intro chord when Rating Splash appears
  playNoiseBurst({
    duration: 0.24,
    gain: 0.14,
    filterType: 'bandpass',
    startFreq: 500,
    endFreq: 3600,
    q: 1.6,
    attackRatio: 0.28,
  })
  playOsc(150, 0.2, { type: 'sine', gain: 0.24, endFreq: 58 })
  playDingHit(783.99, 0.03, 0.18, 0.16)
  playDingHit(1046.5, 0.11, 0.22, 0.19)
  playDingHit(1567.98, 0.19, 0.38, 0.22)
}

export function playRoundMoodStinger(total: number): void {
  if (total < 20) {
    playOsc(260, 0.22, { type: 'triangle', gain: 0.14, delay: 0.04, endFreq: 210 })
    playOsc(195, 0.36, { type: 'triangle', gain: 0.14, delay: 0.26, endFreq: 130 })
    return
  }
  if (total >= 60) {
    playDingHit(1046.5, 0, 0.14, 0.13)
    playDingHit(1318.51, 0.06, 0.2, 0.15)
  }
}

export function playAwardFanfare(tier: AwardTier): void {
  if (tier === 'legendary') {
    playOsc(140, 0.36, { type: 'sine', gain: 0.3, endFreq: 42 })
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
    notes.forEach((f, idx) => {
      playOsc(f, 0.28, {
        type: 'sawtooth',
        gain: 0.1,
        delay: idx * 0.055,
        filterFreq: 5200,
      })
      playOsc(f, 0.32, { type: 'triangle', gain: 0.14, delay: idx * 0.055 })
    })
    playNoiseBurst({
      duration: 1.5,
      gain: 0.16,
      delay: 0.1,
      filterType: 'bandpass',
      startFreq: 1150,
      q: 0.85,
      attackRatio: 0.28,
    })
    return
  }
  if (tier === 'epic') {
    playOsc(130, 0.28, { type: 'sine', gain: 0.25, endFreq: 48 })
    playOsc(523.25, 0.15, { type: 'sawtooth', gain: 0.09, filterFreq: 4200 })
    playOsc(659.25, 0.16, { type: 'triangle', gain: 0.16, delay: 0.055 })
    playOsc(783.99, 0.18, { type: 'triangle', gain: 0.17, delay: 0.11 })
    playOsc(1046.5, 0.38, { type: 'triangle', gain: 0.19, delay: 0.165 })
    playNoiseBurst({
      duration: 1.15,
      gain: 0.14,
      delay: 0.1,
      filterType: 'bandpass',
      startFreq: 1100,
      q: 0.9,
      attackRatio: 0.26,
    })
    return
  }
  if (tier === 'rare') {
    playOsc(145, 0.22, { type: 'sine', gain: 0.2, endFreq: 60 })
    playOsc(440, 0.13, { type: 'triangle', gain: 0.15 })
    playOsc(554.37, 0.15, { type: 'triangle', gain: 0.16, delay: 0.055 })
    playOsc(659.25, 0.28, { type: 'triangle', gain: 0.17, delay: 0.11 })
    playNoiseBurst({
      duration: 0.8,
      gain: 0.1,
      delay: 0.08,
      filterType: 'bandpass',
      startFreq: 1050,
      q: 0.9,
      attackRatio: 0.25,
    })
  }
}
