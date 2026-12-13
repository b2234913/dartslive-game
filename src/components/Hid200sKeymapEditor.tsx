import { ChevronDown, ChevronUp, Sliders, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  findBoundSignatureForTarget,
  isSameHidTarget,
  type Hid200sKeymap,
  type Hid200sTarget,
} from '../board/hid200sAdapter'
import type { SegmentRing } from '../board/types'

interface Hid200sKeymapEditorProps {
  keymap: Hid200sKeymap
  learningTarget: Hid200sTarget | null
  onSelectTargetForBind: (target: Hid200sTarget) => void
  onUnbindTarget: (target: Hid200sTarget) => void
}

type FilterMode = 'all' | 'unbound' | 'bound'

const NUMBERS_DESC = Array.from({ length: 20 }, (_, i) => 20 - i)

const SPECIAL_TARGETS: Array<{
  label: string
  sub: string
  target: Hid200sTarget
}> = [
  { label: 'CHANGE', sub: '換人鍵', target: { type: 'CHANGE' } },
  {
    label: 'S-BULL',
    sub: '外紅心',
    target: { type: 'HIT', number: 25, ring: 'OUTER_BULL' },
  },
  {
    label: 'D-BULL',
    sub: '內紅心',
    target: { type: 'HIT', number: 25, ring: 'INNER_BULL' },
  },
]

export function Hid200sKeymapEditor({
  keymap,
  learningTarget,
  onSelectTargetForBind,
  onUnbindTarget,
}: Hid200sKeymapEditorProps) {
  const [expanded, setExpanded] = useState(false)
  const [filterMode, setFilterMode] = useState<FilterMode>('all')
  const [includeInnerSingle, setIncludeInnerSingle] = useState(false)

  const ringColumns = useMemo<Array<{ ring: SegmentRing; label: string }>>(() => {
    const cols: Array<{ ring: SegmentRing; label: string }> = [
      { ring: 'OUTER_SINGLE', label: '單倍' },
    ]
    if (includeInnerSingle) {
      cols.push({ ring: 'INNER_SINGLE', label: '內單倍' })
    }
    cols.push(
      { ring: 'DOUBLE', label: '雙倍' },
      { ring: 'TRIPLE', label: '三倍' },
    )
    return cols
  }, [includeInnerSingle])

  const stats = useMemo(() => {
    const total = SPECIAL_TARGETS.length + 20 * ringColumns.length
    let bound = 0
    for (const s of SPECIAL_TARGETS) {
      if (findBoundSignatureForTarget(keymap, s.target)) bound += 1
    }
    for (const num of NUMBERS_DESC) {
      for (const col of ringColumns) {
        if (
          findBoundSignatureForTarget(keymap, {
            type: 'HIT',
            number: num,
            ring: col.ring,
          })
        ) {
          bound += 1
        }
      }
    }
    return { total, bound, unbound: Math.max(0, total - bound) }
  }, [keymap, ringColumns])

  const matchesFilter = (sig: string | null): boolean => {
    if (filterMode === 'all') return true
    if (filterMode === 'bound') return sig !== null
    return sig === null
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-slate-800/60 transition"
      >
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-amber-300 shrink-0" />
          <span className="text-xs sm:text-sm font-bold text-white">
            獨立編輯單一靶位按鍵（任選一格重綁或清除，免重來）
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-950 border border-slate-700 px-2.5 py-0.5 text-[11px] font-mono text-emerald-300">
            {stats.bound} / {stats.total}
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-800 p-3 space-y-3">
          {/* Filter Tabs + Inner Single Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-slate-950 p-0.5 border border-slate-800 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`rounded-md px-2.5 py-1 transition ${
                  filterMode === 'all'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                全部 ({stats.total})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('unbound')}
                className={`rounded-md px-2.5 py-1 transition ${
                  filterMode === 'unbound'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                未綁定 ({stats.unbound})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('bound')}
                className={`rounded-md px-2.5 py-1 transition ${
                  filterMode === 'bound'
                    ? 'bg-emerald-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                已綁定 ({stats.bound})
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeInnerSingle}
                onChange={(e) => setIncludeInnerSingle(e.target.checked)}
                className="accent-amber-400 rounded"
              />
              分開編輯「內單倍 (In)」
            </label>
          </div>

          {/* Special Targets: CHANGE / S-BULL / D-BULL */}
          <div className="grid grid-cols-3 gap-2">
            {SPECIAL_TARGETS.map((item) => {
              const sig = findBoundSignatureForTarget(keymap, item.target)
              if (!matchesFilter(sig)) return null
              const isLearning = isSameHidTarget(learningTarget, item.target)
              return (
                <div
                  key={item.label}
                  className={`flex items-center justify-between gap-1 rounded-lg border px-2.5 py-2 transition ${
                    isLearning
                      ? 'border-amber-400 bg-amber-500/25 ring-2 ring-amber-400/50 animate-pulse'
                      : sig
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-950/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTargetForBind(item.target)}
                    className="flex-1 min-w-0 text-left"
                    title={`點此單獨綁定 ${item.label}`}
                  >
                    <div className="text-xs font-black text-white leading-tight">
                      {item.label}{' '}
                      <span className="text-[10px] font-normal text-slate-400">
                        {item.sub}
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 text-[11px] font-mono truncate ${
                        isLearning
                          ? 'text-amber-200 font-bold'
                          : sig
                            ? 'text-emerald-300 font-bold'
                            : 'text-slate-500'
                      }`}
                    >
                      {isLearning ? '請戳實靶…' : (sig ?? '點擊綁定')}
                    </div>
                  </button>
                  {sig && (
                    <button
                      type="button"
                      onClick={() => onUnbindTarget(item.target)}
                      className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400 transition"
                      title={`清除 ${item.label} 綁定`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {/* 20..1 Per-Segment Grid */}
          <div className="max-h-72 overflow-y-auto pr-1 space-y-1.5">
            {NUMBERS_DESC.map((num) => {
              const cells = ringColumns.map((col) => {
                const target: Hid200sTarget = {
                  type: 'HIT',
                  number: num,
                  ring: col.ring,
                }
                const sig = findBoundSignatureForTarget(keymap, target)
                return { col, target, sig }
              })
              const visibleCells = cells.filter((c) => matchesFilter(c.sig))
              if (visibleCells.length === 0) return null

              return (
                <div
                  key={num}
                  className="grid grid-cols-[36px_1fr] items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-950/55 px-2 py-1.5"
                >
                  <div className="text-center font-mono text-sm font-black text-slate-200">
                    {num}
                  </div>
                  <div
                    className={`grid gap-1.5 ${
                      includeInnerSingle ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                    }`}
                  >
                    {cells.map(({ col, target, sig }) => {
                      const hidden = !matchesFilter(sig)
                      const isLearning = isSameHidTarget(learningTarget, target)
                      return (
                        <div
                          key={col.ring}
                          className={`flex items-center justify-between gap-1 rounded-md border px-2 py-1 text-left transition ${
                            hidden
                              ? 'opacity-25 border-slate-800/40 bg-slate-950/30'
                              : isLearning
                                ? 'border-amber-400 bg-amber-500/25 ring-1 ring-amber-400 animate-pulse'
                                : sig
                                  ? 'border-emerald-500/35 bg-emerald-500/10 hover:border-emerald-400/60'
                                  : 'border-slate-800 bg-slate-900/70 hover:border-cyan-500/45'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectTargetForBind(target)}
                            className="flex-1 min-w-0 text-left"
                            title={`點此單獨綁定 #${num} ${col.label}`}
                          >
                            <div className="text-[10px] font-bold text-slate-400 leading-none">
                              {col.label}
                            </div>
                            <div
                              className={`mt-0.5 text-[11px] font-mono truncate leading-tight ${
                                isLearning
                                  ? 'text-amber-200 font-bold'
                                  : sig
                                    ? 'text-emerald-300 font-bold'
                                    : 'text-slate-500'
                              }`}
                            >
                              {isLearning ? '戳實靶…' : (sig ?? '未綁定')}
                            </div>
                          </button>
                          {sig && !hidden && (
                            <button
                              type="button"
                              onClick={() => onUnbindTarget(target)}
                              className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400 transition"
                              title={`清除 #${num} ${col.label} 綁定`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
