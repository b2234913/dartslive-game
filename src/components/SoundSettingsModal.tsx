import { Play, RotateCcw, Upload, Volume2, X } from 'lucide-react'
import { useState } from 'react'
import {
  clearAllCustomSounds,
  clearCustomSound,
  getCustomSoundSlots,
  getSoundPreset,
  playAwardFanfare,
  playSlotSound,
  saveCustomSound,
  setSoundPreset,
  type SoundPreset,
  type SoundSlot,
} from '../utils/sound'

interface SoundSettingsModalProps {
  open: boolean
  onClose: () => void
}

const PRESETS: Array<{ id: SoundPreset; name: string; desc: string }> = [
  {
    id: 'ding',
    name: '叮叮叮 (清脆鈴響)',
    desc: '2倍「叮叮」、3倍「叮叮叮！」',
  },
  {
    id: 'pew',
    name: '啾啾啾 (街機雷射)',
    desc: '2倍「啾啾」、3倍「啾啾啾！」',
  },
  {
    id: 'cyber',
    name: '重低音衝擊',
    desc: '2倍 / 3倍低音斬擊連發',
  },
]

const SLOTS: Array<{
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

export function SoundSettingsModal({ open, onClose }: SoundSettingsModalProps) {
  const [preset, setPresetState] = useState<SoundPreset>(() => getSoundPreset())
  const [customSlots, setCustomSlots] = useState<SoundSlot[]>(() =>
    getCustomSoundSlots(),
  )
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  if (!open) return null

  const handleSelectPreset = (next: SoundPreset) => {
    setSoundPreset(next)
    setPresetState(next)
    setStatusMsg(
      `已切換為「${PRESETS.find((p) => p.id === next)?.name ?? next}」風格`,
    )
    playSlotSound('triple', next)
  }

  const handleUpload = async (slot: SoundSlot, file: File | undefined) => {
    if (!file) return
    setStatusMsg('正在載入自訂音效…')
    const res = await saveCustomSound(slot, file)
    if (res.ok) {
      setCustomSlots(getCustomSoundSlots())
      setStatusMsg(`已套用自訂音效至 ${slot.toUpperCase()}！`)
      playSlotSound(slot)
    } else {
      setStatusMsg(res.error ?? '匯入失敗')
    }
  }

  const handleResetSlot = (slot: SoundSlot) => {
    clearCustomSound(slot)
    setCustomSlots(getCustomSoundSlots())
    setStatusMsg(`已還原 ${slot.toUpperCase()} 為內建 DARTSLIVE3 風格音效`)
  }

  const handleResetAll = () => {
    clearAllCustomSounds()
    setCustomSlots([])
    setStatusMsg('已全部還原為內建 DARTSLIVE3 風格音效')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Volume2 className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                音效試聽與自訂音效包
              </h2>
              <p className="text-xs text-slate-400">
                內建 DARTSLIVE3 街機電子風格；也可上傳自己的 MP3 / WAV 覆蓋任一分區
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
            aria-label="關閉音效設定"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Pinned Built-in Sound Style Preset Switcher (always visible) */}
        <div className="border-b border-slate-800 bg-slate-950/70 px-5 py-3.5">
          <div className="text-xs font-semibold text-cyan-300 mb-2">
            切換內建音效風格（點選直接試聽 3 倍區）
          </div>
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((p) => {
              const active = preset === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p.id)}
                  className={`rounded-xl border px-2.5 py-2 text-left transition ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/20 text-white shadow shadow-cyan-500/15'
                      : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold leading-snug">{p.name}</div>
                  <div className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 leading-tight">
                    {p.desc}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {statusMsg && (
            <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-200">
              {statusMsg}
            </div>
          )}

          {SLOTS.map(({ slot, title, subtitle, accent }) => {
            const hasCustom = customSlots.includes(slot)
            return (
              <div
                key={slot}
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-bold ${accent}`}
                    >
                      {title}
                    </span>
                    {hasCustom && (
                      <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        自訂音檔
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => playSlotSound(slot)}
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 border border-cyan-500/40 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 active:scale-95 transition"
                  >
                    <Play className="h-3.5 w-3.5" />
                    試聽
                  </button>

                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition">
                    <Upload className="h-3.5 w-3.5" />
                    自訂檔
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleUpload(slot, e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                  </label>

                  {hasCustom && (
                    <button
                      type="button"
                      onClick={() => handleResetSlot(slot)}
                      className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-rose-300 transition"
                      title="還原內建音效"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}

          {/* Award Fanfare quick auditions */}
          <div className="pt-2 border-t border-slate-800">
            <div className="text-xs font-semibold text-slate-300 mb-2">
              大獎音效試聽（Award Fanfare）
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => playAwardFanfare('rare')}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition"
              >
                ▶ LOW TON
              </button>
              <button
                type="button"
                onClick={() => playAwardFanfare('epic')}
                className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/15 px-3 py-1.5 text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 transition"
              >
                ▶ HIGH TON / HAT TRICK
              </button>
              <button
                type="button"
                onClick={() => playAwardFanfare('legendary')}
                className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition"
              >
                ▶ TON 80 / 3 IN THE BLACK
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3 bg-slate-950/60">
          <button
            type="button"
            onClick={handleResetAll}
            disabled={customSlots.length === 0}
            className="text-xs text-slate-400 hover:text-rose-300 disabled:opacity-40 transition"
          >
            全部還原內建音效
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  )
}
