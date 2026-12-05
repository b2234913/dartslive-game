import {
  Camera,
  ChevronDown,
  ChevronUp,
  Music2,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react'
import { useState } from 'react'
import type { UserProfile } from '../storage/userRecords'
import { processAvatarFile } from '../utils/avatar'
import {
  decodeAndValidateAudioFile,
  playSlotSound,
  SOUND_PRESETS,
  SOUND_SLOT_META,
  type SoundPreset,
  type SoundSlot,
} from '../utils/sound'
import { PlayerAvatar } from './PlayerAvatar'

interface UserProfilePersonalizationCardProps {
  profile: UserProfile
  onUpdateAvatar: (userId: string, avatarDataUrl: string | undefined) => boolean
  onUpdateSoundPreset: (userId: string, preset: SoundPreset | null) => boolean
  onSetCustomSoundClip: (
    userId: string,
    slot: SoundSlot,
    dataUrl: string,
  ) => boolean
  onClearCustomSoundClip: (userId: string, slot: SoundSlot) => void
  onClearAllCustomSounds: (userId: string) => void
}

export function UserProfilePersonalizationCard({
  profile,
  onUpdateAvatar,
  onUpdateSoundPreset,
  onSetCustomSoundClip,
  onClearCustomSoundClip,
  onClearAllCustomSounds,
}: UserProfilePersonalizationCardProps) {
  const [soundExpanded, setSoundExpanded] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const soundConfig = profile.soundConfig
  const activePreset = soundConfig?.preset ?? null
  const customClips = soundConfig?.customClips ?? {}
  const customCount = Object.keys(customClips).length

  const activePresetLabel = activePreset
    ? (SOUND_PRESETS.find((p) => p.id === activePreset)?.shortName ??
      activePreset)
    : '跟隨全域'

  const soundSummaryText =
    !activePreset && customCount === 0
      ? '跟隨全域音效設定'
      : customCount > 0
        ? `${activePresetLabel} + ${customCount} 個自訂音檔`
        : `專屬風格：${activePresetLabel}`

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return
    setIsBusy(true)
    setStatusMsg('正在處理並壓縮大頭貼…')
    const res = await processAvatarFile(file)
    setIsBusy(false)
    if (!res.ok) {
      setStatusMsg(res.error)
      return
    }
    const saved = onUpdateAvatar(profile.id, res.dataUrl)
    if (!saved) {
      setStatusMsg('瀏覽器儲存空間不足，請先清除部分自訂音檔後再試')
      return
    }
    setStatusMsg(`已更新「${profile.name}」的大頭貼！`)
  }

  const handleRemoveAvatar = () => {
    onUpdateAvatar(profile.id, undefined)
    setStatusMsg(`已移除「${profile.name}」的大頭貼`)
  }

  const handleSelectPreset = (preset: SoundPreset | null) => {
    const saved = onUpdateSoundPreset(profile.id, preset)
    if (!saved) {
      setStatusMsg('儲存失敗：瀏覽器空間不足')
      return
    }
    const previewConfig = {
      preset,
      customClips: soundConfig?.customClips,
    }
    playSlotSound('triple', previewConfig)
    setStatusMsg(
      preset
        ? `「${profile.name}」專屬音效已切換為「${SOUND_PRESETS.find((p) => p.id === preset)?.name ?? preset}」`
        : `「${profile.name}」已改回跟隨全域音效風格`,
    )
  }

  const handleUploadSoundClip = async (
    slot: SoundSlot,
    file: File | undefined,
  ) => {
    if (!file) return
    setIsBusy(true)
    setStatusMsg(`正在解碼「${slot.toUpperCase()}」自訂音效…`)
    const res = await decodeAndValidateAudioFile(file)
    setIsBusy(false)
    if (!res.ok) {
      setStatusMsg(res.error)
      return
    }
    const saved = onSetCustomSoundClip(profile.id, slot, res.dataUrl)
    if (!saved) {
      setStatusMsg(
        '瀏覽器儲存空間不足（建議單一音效檔控制在 150 KB 以內的短 MP3）',
      )
      return
    }
    setStatusMsg(`已為「${profile.name}」套用 ${slot.toUpperCase()} 自訂音效！`)
    playSlotSound(slot, {
      preset: activePreset,
      customClips: { ...customClips, [slot]: res.dataUrl },
    })
  }

  return (
    <section className="rounded-2xl border border-cyan-500/25 bg-slate-900/80 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Avatar + Player Name + Quick Upload/Remove */}
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative group shrink-0">
            <PlayerAvatar
              name={profile.name}
              avatarDataUrl={profile.avatarDataUrl}
              size="xl"
              shape="circle"
              className="ring-2 ring-cyan-400/50"
            />
            <label
              className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shadow-lg cursor-pointer hover:bg-cyan-400 active:scale-95 transition"
              title="上傳大頭貼"
            >
              <Camera className="h-3.5 w-3.5" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={isBusy}
                onChange={(e) => {
                  void handleAvatarUpload(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-white truncate">
                {profile.name}
              </h3>
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
                個人化檔案
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition">
                <Upload className="h-3.5 w-3.5 text-cyan-400" />
                上傳大頭貼
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={isBusy}
                  onChange={(e) => {
                    void handleAvatarUpload(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>

              {profile.avatarDataUrl && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-400 hover:text-rose-300 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  移除頭貼
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Per-User Sound Toggle Summary */}
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Music2 className="h-3.5 w-3.5 text-amber-400" />
              專屬對戰音效
            </div>
            <div className="mt-0.5 font-bold text-amber-200">
              {soundSummaryText}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSoundExpanded((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
              soundExpanded
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            <Volume2 className="h-4 w-4 text-cyan-400" />
            設定專屬音效
            {soundExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-200">
          {statusMsg}
        </div>
      )}

      {/* Expandable Per-User Sound Configurator */}
      {soundExpanded && (
        <div className="pt-3 border-t border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-400">
              同一場比賽中輪到{' '}
              <strong className="text-white">{profile.name}</strong>{' '}
              投鏢時，將自動播放這裡設定的專屬音效（未上傳的分區會依上方風格播放）。
            </p>
            {(activePreset !== null || customCount > 0) && (
              <button
                type="button"
                onClick={() => {
                  onClearAllCustomSounds(profile.id)
                  setStatusMsg(`已將「${profile.name}」的音效全部重設為跟隨全域`)
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-rose-300 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                全部重設為全域
              </button>
            )}
          </div>

          {/* Preset Selector (Inherit Global + 3 built-in styles) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleSelectPreset(null)}
              className={`rounded-xl border px-3 py-2 text-left transition ${
                activePreset === null
                  ? 'border-cyan-400 bg-cyan-500/20 text-white shadow shadow-cyan-500/15'
                  : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:bg-slate-800'
              }`}
            >
              <div className="text-xs font-bold">跟隨全域設定</div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                使用頂部音效鈕的設定
              </div>
            </button>

            {SOUND_PRESETS.map((p) => {
              const active = activePreset === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p.id)}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/20 text-white shadow shadow-cyan-500/15'
                      : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold leading-snug">{p.name}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400 leading-tight">
                    {p.desc}
                  </div>
                </button>
              )
            })}
          </div>

          {/* Per-Slot Custom Audio Uploads */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {SOUND_SLOT_META.map(({ slot, title, subtitle, accent }) => {
              const hasCustom = Boolean(customClips[slot])
              return (
                <div
                  key={slot}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/65 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${accent}`}
                      >
                        {title}
                      </span>
                      {hasCustom && (
                        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          專屬音檔
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400 truncate">
                      {subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => playSlotSound(slot, soundConfig)}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 active:scale-95 transition"
                      title="試聽此玩家在此分區的音效"
                    >
                      <Play className="h-3 w-3" />
                      試聽
                    </button>

                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 transition">
                      <Upload className="h-3 w-3" />
                      上傳
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        disabled={isBusy}
                        onChange={(e) => {
                          void handleUploadSoundClip(slot, e.target.files?.[0])
                          e.target.value = ''
                        }}
                      />
                    </label>

                    {hasCustom && (
                      <button
                        type="button"
                        onClick={() => {
                          onClearCustomSoundClip(profile.id, slot)
                          setStatusMsg(
                            `已移除「${profile.name}」的 ${slot.toUpperCase()} 專屬音檔`,
                          )
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:text-rose-300 transition"
                        title="移除此分區專屬音檔"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
