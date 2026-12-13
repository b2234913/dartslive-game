import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Music2,
  Pencil,
  Plus,
  Target,
  Trash2,
  Trophy,
  Upload,
  User,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { AwardId } from '../game/awards'
import {
  buildAllTimeSummary,
  buildDailySummaries,
  computeUserLiveRating,
  findUserProfileByName,
  toLocalDateKey,
  type CricketMarkCountKey,
  type DailySummary,
  type RatingStatsMode,
  type SessionKind,
  type UserRecordsStore,
} from '../storage/userRecords'
import type { SoundPreset, SoundSlot } from '../utils/sound'
import { PlayerAvatar } from './PlayerAvatar'
import { RatingGauge } from './RatingGauge'
import { ShinyText, SpotlightCard } from './ReactBitsUI'
import { UserProfilePersonalizationCard } from './UserProfilePersonalizationCard'

interface DailyRecordsViewProps {
  store: UserRecordsStore
  selectedUser: string
  ratingStatsMode: RatingStatsMode
  onChangeRatingStatsMode: (mode: RatingStatsMode) => void
  onSelectUser: (name: string) => void
  onAddUser: (name: string) => void
  onRenameUser: (userId: string, newName: string) => void
  onDeleteUser: (userId: string) => void
  onUpdateAvatar: (userId: string, avatarDataUrl: string | undefined) => boolean
  onUpdateSoundPreset: (userId: string, preset: SoundPreset | null) => boolean
  onSetCustomSoundClip: (
    userId: string,
    slot: SoundSlot,
    dataUrl: string,
  ) => boolean
  onClearCustomSoundClip: (userId: string, slot: SoundSlot) => void
  onClearAllCustomSounds: (userId: string) => void
  onDeleteRecord: (recordId: string) => void
  onImportStore: (imported: UserRecordsStore) => void
}

const WEEKDAYS = ['週日', '週一', '週二', '週三', '週四', '週五', '週六']

const AWARD_DISPLAY_ORDER: Array<{ id: AwardId; label: string }> = [
  { id: 'LOW_TON', label: 'LOW TON' },
  { id: 'HIGH_TON', label: 'HIGH TON' },
  { id: 'HAT_TRICK', label: 'HAT TRICK' },
  { id: 'TON_80', label: 'TON 80' },
  { id: 'THREE_IN_A_BED', label: 'THREE IN A BED' },
  { id: 'WHITE_HORSE', label: 'WHITE HORSE' },
  { id: 'THREE_IN_THE_BLACK', label: 'THREE IN THE BLACK' },
  { id: 'ONE_BULL', label: 'NICE ONE (1 BULL)' },
]

const KIND_BADGE: Record<SessionKind, { label: string; cls: string }> = {
  '301': {
    label: '301',
    cls: 'border-red-500/40 bg-red-500/15 text-red-300',
  },
  '501': {
    label: '501',
    cls: 'border-red-500/40 bg-red-500/15 text-red-300',
  },
  '701': {
    label: '701',
    cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  cricket: {
    label: 'CRICKET',
    cls: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  count_up: {
    label: 'COUNT-UP',
    cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  cricket_count_up: {
    label: 'CRK COUNT-UP',
    cls: 'border-teal-500/40 bg-teal-500/15 text-teal-300',
  },
  shoot_out: {
    label: 'SHOOT OUT',
    cls: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  },
  half_it: {
    label: 'HALF-IT',
    cls: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
  },
  around_the_clock: {
    label: 'CLOCK',
    cls: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
  },
  practice: {
    label: '自由練靶',
    cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
}

function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString('zh-TW', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  })
}

function computeStreakDays(summaries: DailySummary[], todayKey: string): number {
  if (summaries.length === 0) return 0
  const dateSet = new Set(summaries.map((s) => s.dateKey))

  const cursor = new Date()
  if (!dateSet.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1)
  }

  let streak = 0
  while (dateSet.has(toLocalDateKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function buildMonthCalendarCells(
  year: number,
  monthZeroBased: number,
): Array<{ dateKey: string; day: number; inMonth: boolean }> {
  const firstDay = new Date(year, monthZeroBased, 1)
  const startOffset = firstDay.getDay() // 0 = Sun
  const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate()

  const cells: Array<{ dateKey: string; day: number; inMonth: boolean }> = []

  // Leading days from previous month
  const prevMonthDays = new Date(year, monthZeroBased, 0).getDate()
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = new Date(year, monthZeroBased - 1, prevMonthDays - i)
    cells.push({
      dateKey: toLocalDateKey(d),
      day: d.getDate(),
      inMonth: false,
    })
  }

  // Current month days
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthZeroBased, day)
    cells.push({ dateKey: toLocalDateKey(d), day, inMonth: true })
  }

  // Trailing days to complete 7-col rows
  const remainder = cells.length % 7
  if (remainder > 0) {
    const needed = 7 - remainder
    for (let i = 1; i <= needed; i++) {
      const d = new Date(year, monthZeroBased + 1, i)
      cells.push({ dateKey: toLocalDateKey(d), day: i, inMonth: false })
    }
  }

  return cells
}

export function DailyRecordsView({
  store,
  selectedUser,
  ratingStatsMode,
  onChangeRatingStatsMode,
  onSelectUser,
  onAddUser,
  onRenameUser,
  onDeleteUser,
  onUpdateAvatar,
  onUpdateSoundPreset,
  onSetCustomSoundClip,
  onClearCustomSoundClip,
  onClearAllCustomSounds,
  onDeleteRecord,
  onImportStore,
}: DailyRecordsViewProps) {
  const [newUserName, setNewUserName] = useState('')
  const [editingUserId, setEditingUserId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [importMsg, setImportMsg] = useState<string | null>(null)
  const [todayKey] = useState(() => toLocalDateKey())
  const [viewScope, setViewScope] = useState<'day' | 'all'>('day')
  const [showAllSessions, setShowAllSessions] = useState(false)
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    toLocalDateKey(),
  )
  const [calMonth, setCalMonth] = useState<{ year: number; month: number }>(
    () => {
      const now = new Date()
      return { year: now.getFullYear(), month: now.getMonth() }
    },
  )

  const filterUser = selectedUser === '__ALL__' ? null : selectedUser
  const activeProfile = useMemo(
    () => (filterUser ? findUserProfileByName(store.users, filterUser) : undefined),
    [store.users, filterUser],
  )

  const liveStats = useMemo(
    () => computeUserLiveRating(store.records, filterUser, ratingStatsMode),
    [store.records, filterUser, ratingStatsMode],
  )

  const summaries = useMemo(
    () => buildDailySummaries(store.records, filterUser, ratingStatsMode),
    [store.records, filterUser, ratingStatsMode],
  )

  const allTimeSummary = useMemo(
    () => buildAllTimeSummary(store.records, filterUser, ratingStatsMode),
    [store.records, filterUser, ratingStatsMode],
  )

  const summaryByDate = useMemo(
    () => new Map(summaries.map((s) => [s.dateKey, s])),
    [summaries],
  )

  const selectedDaySummary = summaryByDate.get(selectedDateKey) ?? null
  const activeSummary = viewScope === 'all' ? allTimeSummary : selectedDaySummary
  const streakDays = useMemo(
    () => computeStreakDays(summaries, todayKey),
    [summaries, todayKey],
  )

  const calendarCells = useMemo(
    () => buildMonthCalendarCells(calMonth.year, calMonth.month),
    [calMonth],
  )

  const shiftMonth = (delta: number) => {
    setCalMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  const handleCreateUser = () => {
    const trimmed = newUserName.trim()
    if (!trimmed) return
    onAddUser(trimmed)
    onSelectUser(trimmed)
    setNewUserName('')
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `dartslive-records-${todayKey}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as Partial<UserRecordsStore>
      if (!Array.isArray(parsed.users) || !Array.isArray(parsed.records)) {
        setImportMsg('匯入失敗：檔案格式不正確')
        return
      }
      onImportStore({ users: parsed.users, records: parsed.records })
      setImportMsg(`已成功匯入 ${parsed.records.length} 筆練鏢紀錄！`)
    } catch {
      setImportMsg('匯入失敗：無法解析 JSON 檔案')
    }
  }

  // Build DARTSLIVE-style Awards rows for the active scope (selected day or all-time)
  const activeAwardRows = useMemo(() => {
    if (!activeSummary) return []
    const rows: Array<{ label: string; value: number; highlight?: boolean }> = [
      { label: 'S-BULL', value: activeSummary.sBullCount },
      { label: 'D-BULL', value: activeSummary.dBullCount },
      {
        label: 'BULL 合計',
        value: activeSummary.bullCount,
        highlight: true,
      },
    ]

    for (const item of AWARD_DISPLAY_ORDER) {
      const count = activeSummary.awardCounts[item.id] ?? 0
      if (count > 0) {
        rows.push({ label: item.label, value: count })
      }
    }

    for (const cnt of [5, 6, 7, 8, 9] as CricketMarkCountKey[]) {
      const val = activeSummary.cricketCounts[cnt]
      if (val > 0) {
        rows.push({ label: `${cnt} COUNT`, value: val })
      }
    }

    return rows
  }, [activeSummary])

  return (
    <div className="space-y-5">
      {/* User Profile Bar */}
      <section className="rb-glass-panel rounded-3xl border border-white/[0.09] p-4 sm:p-5 space-y-3.5 shadow-[0_14px_45px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              玩家管理與數據檔案
            </h2>
            {streakDays > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/40 bg-orange-500/15 px-2.5 py-0.5 text-xs font-bold text-orange-300">
                <Flame className="h-3.5 w-3.5" />
                連續練鏢 {streakDays} 天
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
            >
              <Download className="h-3.5 w-3.5" />
              匯出備份
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition">
              <Upload className="h-3.5 w-3.5" />
              匯入還原
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  void handleImportJson(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
          </div>
        </div>

        {/* User Pills (select / rename / delete) + Add User */}
        <div className="flex flex-wrap items-center gap-2">
          {store.users.map((u) => {
            const active = selectedUser === u.name
            const isEditing = editingUserId === u.id

            if (isEditing) {
              return (
                <div
                  key={u.id}
                  className="inline-flex items-center gap-1 rounded-xl border border-cyan-400 bg-slate-950 px-2 py-1"
                >
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const trimmed = editingName.trim()
                        if (trimmed) {
                          onRenameUser(u.id, trimmed)
                          if (selectedUser === u.name) onSelectUser(trimmed)
                        }
                        setEditingUserId(null)
                      } else if (e.key === 'Escape') {
                        setEditingUserId(null)
                      }
                    }}
                    maxLength={16}
                    autoFocus
                    className="w-24 bg-transparent text-xs sm:text-sm font-bold text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = editingName.trim()
                      if (trimmed) {
                        onRenameUser(u.id, trimmed)
                        if (selectedUser === u.name) onSelectUser(trimmed)
                      }
                      setEditingUserId(null)
                    }}
                    className="p-0.5 text-emerald-400 hover:text-emerald-300"
                    title="確認改名"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingUserId(null)}
                    className="p-0.5 text-slate-500 hover:text-slate-300"
                    title="取消"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )
            }

            const hasCustomSound = Boolean(
              u.soundConfig?.preset ||
                (u.soundConfig?.customClips &&
                  Object.keys(u.soundConfig.customClips).length > 0),
            )

            return (
              <div
                key={u.id}
                className={`inline-flex items-center rounded-xl border transition ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectUser(u.name)}
                  className="inline-flex items-center gap-1.5 pl-2 pr-2.5 py-1.5 text-xs sm:text-sm font-bold"
                >
                  <PlayerAvatar
                    name={u.name}
                    avatarDataUrl={u.avatarDataUrl}
                    size="xs"
                  />
                  <span>{u.name}</span>
                  {hasCustomSound && (
                    <Music2
                      className="h-3 w-3 text-amber-400 shrink-0"
                      aria-label="已設定專屬音效"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingUserId(u.id)
                    setEditingName(u.name)
                  }}
                  className="pr-1.5 text-slate-500 hover:text-cyan-300 transition"
                  title="修改玩家名稱"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteUser(u.id)
                    if (selectedUser === u.name) {
                      const fallback = store.users.find((x) => x.id !== u.id)
                      onSelectUser(fallback?.name ?? '__ALL__')
                    }
                  }}
                  className="pr-2 text-slate-500 hover:text-rose-400 transition"
                  title="移除此玩家檔案"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )
          })}

          <button
            type="button"
            onClick={() => onSelectUser('__ALL__')}
            className={`rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-bold transition ${
              selectedUser === '__ALL__'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
            }`}
          >
            全部玩家
          </button>

          <div className="flex items-center gap-1.5 ml-auto">
            <input
              type="text"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateUser()
              }}
              placeholder="新增玩家名稱…"
              maxLength={16}
              className="w-36 sm:w-44 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCreateUser}
              className="inline-flex items-center gap-1 rounded-xl bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              新增
            </button>
          </div>
        </div>

        {importMsg && (
          <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
            {importMsg}
          </div>
        )}
      </section>

      {/* Selected Player Personalization Card (Avatar Upload + Per-User Custom Sound) */}
      {activeProfile && (
        <UserProfilePersonalizationCard
          key={activeProfile.id}
          profile={activeProfile}
          onUpdateAvatar={onUpdateAvatar}
          onUpdateSoundPreset={onUpdateSoundPreset}
          onSetCustomSoundClip={onSetCustomSoundClip}
          onClearCustomSoundClip={onClearCustomSoundClip}
          onClearAllCustomSounds={onClearAllCustomSounds}
        />
      )}

      {/* DARTSLIVE Live Rating Hero Card (React Bits SpotlightCard + Rotating BorderBeam) */}
      <SpotlightCard
        activeBeam
        beamFrom="#22d3ee"
        beamTo="#a855f7"
        spotlightColor="rgba(34, 211, 238, 0.18)"
        className="rb-glass-panel rounded-3xl border border-white/12 p-6 shadow-[0_18px_55px_rgba(0,0,0,0.5)]"
      >
        <div className="flex flex-col items-center text-center">
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
          <div className="text-xs font-black tracking-[0.14em] uppercase">
            <ShinyText>
              {liveStats.userName} • LIVE DARTSLIVE RATING（近 30 局即時評分）
            </ShinyText>
          </div>

          {/* 80% vs 100% Stats Mode Switcher */}
          <div className="inline-flex rounded-xl bg-black/45 p-1 border border-white/[0.09]">
            <button
              type="button"
              onClick={() => onChangeRatingStatsMode('80')}
              className={`rounded-lg px-3 py-1 text-xs font-black transition-all ${
                ratingStatsMode === '80'
                  ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.35)]'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="DARTSLIVE 官方 80% 統計：01 減至剩餘 20% 以內凍結、Cricket 達 80% 進度即凍結"
            >
              80% 統計 (官方標準)
            </button>
            <button
              type="button"
              onClick={() => onChangeRatingStatsMode('100')}
              className={`rounded-lg px-3 py-1 text-xs font-black transition-all ${
                ratingStatsMode === '100'
                  ? 'bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="100% 全程統計：包含結鏢與收尾回合的每一鏢皆計入 Rating"
            >
              100% 全程統計
            </button>
          </div>
        </div>

        <RatingGauge rating={liveStats.rating} size="lg" />

        <div className="mt-2.5 text-[11px] text-slate-400">
          {ratingStatsMode === '80'
            ? '目前套用 80% Stats：01 剩餘分數 ≤20% 後凍結計分、Cricket 達 80% 關門後凍結，避免結鏢拖累 Rating'
            : '目前套用 100% Stats：完整計算每場對局從開局到結鏢收尾的所有鏢數'}
        </div>

        {/* 3 Official DARTSLIVE Stat Columns */}
        <div className="mt-6 grid grid-cols-3 gap-4 sm:gap-10 w-full max-w-xl pt-5 border-t border-slate-800/80">
          <div>
            <div className="text-xs sm:text-sm font-black tracking-wider text-red-500">
              01 GAMES
            </div>
            <div className="mt-1 text-2xl sm:text-3xl font-black font-mono tabular-nums text-white">
              {liveStats.zeroOnePPR !== null
                ? liveStats.zeroOnePPR.toFixed(2)
                : '-.--'}
            </div>
            <div className="text-[11px] text-slate-500">
              近 {liveStats.zeroOneGamesCount} 局 PPR ({ratingStatsMode}%)
            </div>
          </div>

          <div>
            <div className="text-xs sm:text-sm font-black tracking-wider text-sky-400">
              CRICKET
            </div>
            <div className="mt-1 text-2xl sm:text-3xl font-black font-mono tabular-nums text-white">
              {liveStats.cricketMPR !== null
                ? liveStats.cricketMPR.toFixed(2)
                : '-.--'}
            </div>
            <div className="text-[11px] text-slate-500">
              近 {liveStats.cricketGamesCount} 局 MPR ({ratingStatsMode}%)
            </div>
          </div>

          <div>
            <div className="text-xs sm:text-sm font-black tracking-wider text-emerald-400">
              COUNT-UP
            </div>
            <div className="mt-1 text-2xl sm:text-3xl font-black font-mono tabular-nums text-white">
              {liveStats.countUpAvg !== null
                ? liveStats.countUpAvg.toFixed(2)
                : '-.--'}
            </div>
            <div className="text-[11px] text-slate-500">
              {liveStats.countUpGamesCount > 0
                ? `近 ${liveStats.countUpGamesCount} 局平均`
                : `累計 ${liveStats.totalDarts} 鏢`}
            </div>
          </div>
        </div>
        </div>
      </SpotlightCard>

      {/* Monthly Rating Calendar + Selected Day Detail & Awards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: DARTSLIVE Monthly Rating Calendar */}
        <section className="lg:col-span-6 rb-glass-panel rounded-3xl border border-white/[0.09] overflow-hidden shadow-[0_14px_45px_rgba(0,0,0,0.45)]">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.08] bg-black/35">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-cyan-400" />
              <h3 className="text-base font-black text-white">
                {calMonth.year}年 {calMonth.month + 1}月
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition"
                aria-label="上個月"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date()
                  setCalMonth({ year: now.getFullYear(), month: now.getMonth() })
                  setSelectedDateKey(todayKey)
                  setViewScope('day')
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  viewScope === 'day' && selectedDateKey === todayKey
                    ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                今天
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewScope('all')
                  setShowAllSessions(false)
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  viewScope === 'all'
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                全部數據
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition"
                aria-label="下個月"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 border-b border-slate-800 bg-slate-950/40 text-center py-2 text-[11px] font-semibold text-slate-400">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-800/70">
            {calendarCells.map((cell) => {
              const summary = summaryByDate.get(cell.dateKey)
              const isToday = cell.dateKey === todayKey
              const isSelected =
                viewScope === 'day' && cell.dateKey === selectedDateKey

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => {
                    setSelectedDateKey(cell.dateKey)
                    setViewScope('day')
                  }}
                  className={`h-16 sm:h-20 p-1.5 flex flex-col items-center justify-between transition text-center ${
                    isSelected
                      ? 'bg-cyan-500/20 ring-2 ring-inset ring-cyan-400'
                      : cell.inMonth
                        ? 'bg-slate-950/50 hover:bg-slate-800/60'
                        : 'bg-slate-950/20 opacity-40 hover:opacity-70'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                      isToday
                        ? 'bg-rose-500 text-white'
                        : 'text-slate-400'
                    }`}
                  >
                    {cell.day}
                  </span>

                  <div className="pb-0.5">
                    {summary?.dailyRating !== null &&
                    summary?.dailyRating !== undefined ? (
                      <span className="text-xs sm:text-sm font-black font-mono text-white">
                        {summary.dailyRating.toFixed(2)}
                      </span>
                    ) : summary && summary.totalDarts > 0 ? (
                      <span className="text-[10px] font-mono text-emerald-400">
                        {summary.totalDarts}鏢
                      </span>
                    ) : isToday ? (
                      <span className="text-xs font-mono text-slate-500">
                        -.--
                      </span>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Right: Selected Day OR All-Time Career Data + DARTSLIVE Awards Table */}
        <section className="lg:col-span-6 space-y-4">
          <div className="rb-glass-panel rounded-3xl border border-white/[0.09] overflow-hidden shadow-[0_14px_45px_rgba(0,0,0,0.45)]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-white/[0.08] bg-black/35">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-black text-white">
                    {viewScope === 'all'
                      ? '全部累計數據'
                      : selectedDateKey === todayKey
                        ? '今日的數據'
                        : `${selectedDateKey} 的數據`}
                  </h3>

                  {/* Scope Switcher: Single Day vs All-Time */}
                  <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setViewScope('day')}
                      className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold transition ${
                        viewScope === 'day'
                          ? 'bg-cyan-500 text-slate-950 shadow'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {selectedDateKey === todayKey ? '今日' : '選定日期'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setViewScope('all')
                        setShowAllSessions(false)
                      }}
                      className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold transition ${
                        viewScope === 'all'
                          ? 'bg-amber-400 text-slate-950 shadow'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      全部數據
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  {viewScope === 'all'
                    ? `彙整全部歷史紀錄（共 ${summaries.length} 個練鏢日、${allTimeSummary?.sessions.length ?? 0} 筆場次）`
                    : '點選左側月曆任一日期檢視單日數據，或切換「全部數據」檢視生涯累計'}
                </p>
              </div>
              {activeSummary?.dailyRating !== null &&
                activeSummary?.dailyRating !== undefined && (
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      {viewScope === 'all' ? 'ALL-TIME RT' : 'DAILY RT'}
                    </div>
                    <div
                      className={`text-2xl font-black font-mono ${
                        viewScope === 'all' ? 'text-amber-300' : 'text-cyan-300'
                      }`}
                    >
                      {activeSummary.dailyRating.toFixed(2)}
                    </div>
                  </div>
                )}
            </div>

            {!activeSummary ? (
              <div className="p-8 text-center space-y-2">
                <Target className="h-8 w-8 text-slate-600 mx-auto" />
                <div className="text-sm font-semibold text-slate-300">
                  {viewScope === 'all'
                    ? '尚無任何歷史練鏢紀錄'
                    : '這一天尚無練鏢紀錄'}
                </div>
                <p className="text-xs text-slate-500">
                  完成 01 Game、Cricket 或在「連線 / 練靶」完成 3 鏢試投，就會自動紀錄在此！
                </p>
              </div>
            ) : (
              <div className="p-4 space-y-4">
                {/* Quick Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-400">
                      {viewScope === 'all' ? '累計投鏢' : '當日投鏢'}
                    </div>
                    <div className="text-lg font-black font-mono text-white">
                      {activeSummary.totalDarts}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5">
                    <div className="text-[10px] text-red-400">01 PPR</div>
                    <div className="text-lg font-black font-mono text-white">
                      {activeSummary.avgPPR !== null
                        ? activeSummary.avgPPR.toFixed(2)
                        : '-.--'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5">
                    <div className="text-[10px] text-sky-400">CRICKET MPR</div>
                    <div className="text-lg font-black font-mono text-white">
                      {activeSummary.avgMPR !== null
                        ? activeSummary.avgMPR.toFixed(2)
                        : '-.--'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5">
                    <div className="text-[10px] text-amber-400">勝場 / 完賽</div>
                    <div className="text-lg font-black font-mono text-white">
                      {activeSummary.wins} / {activeSummary.totalGames}
                    </div>
                  </div>
                </div>

                {/* Official DARTSLIVE-style AWARDS Table */}
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-black tracking-wider text-white uppercase mb-2">
                    <Trophy className="h-3.5 w-3.5 text-amber-400" />
                    {viewScope === 'all' ? '累計 AWARDS' : 'AWARDS'}
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/75 divide-y divide-slate-800/80">
                    {activeAwardRows.map((row) => (
                      <div
                        key={row.label}
                        className={`flex items-center justify-between px-4 py-2.5 text-sm ${
                          row.highlight ? 'bg-slate-900/70' : ''
                        }`}
                      >
                        <span
                          className={
                            row.highlight
                              ? 'font-bold text-white'
                              : 'font-medium text-slate-300'
                          }
                        >
                          {row.label}
                        </span>
                        <span
                          className={`font-black font-mono text-base tabular-nums ${
                            row.highlight ? 'text-cyan-300' : 'text-white'
                          }`}
                        >
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Individual Sessions List (Day or All-Time with date stamp) */}
                <div>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    {viewScope === 'all'
                      ? `全部場次明細 (${activeSummary.sessions.length})`
                      : `當日場次明細 (${activeSummary.sessions.length})`}
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 divide-y divide-slate-800/70">
                    {(viewScope === 'all' && !showAllSessions
                      ? activeSummary.sessions.slice(0, 20)
                      : activeSummary.sessions
                    ).map((s) => {
                      const badge = KIND_BADGE[s.kind]
                      return (
                        <div
                          key={s.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-500">
                              {viewScope === 'all'
                                ? `${s.dateKey.slice(5)} ${formatClock(s.timestamp)}`
                                : formatClock(s.timestamp)}
                            </span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            {selectedUser === '__ALL__' && (
                              <span className="font-bold text-slate-200">
                                {s.userName}
                              </span>
                            )}
                            {s.won !== undefined && (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  s.won
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {s.won ? 'WIN' : 'LOSE'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2.5 font-mono">
                            <span className="text-slate-300">
                              {s.dartsThrown}鏢
                            </span>
                            {(s.kind === 'cricket' ||
                              s.kind === 'cricket_count_up') &&
                              s.mpr !== undefined && (
                                <span className="text-sky-300">
                                  MPR{' '}
                                  {(s.kind === 'cricket' &&
                                  ratingStatsMode === '80'
                                    ? (s.mpr80 ?? s.mpr)
                                    : s.mpr
                                  ).toFixed(2)}
                                  {s.kind === 'cricket_count_up'
                                    ? ` (${s.pointsScored}pt)`
                                    : ''}
                                </span>
                              )}
                            {(s.kind === 'count_up' ||
                              s.kind === 'shoot_out' ||
                              s.kind === 'half_it') && (
                              <span className="text-emerald-300">
                                {s.pointsScored} pts
                              </span>
                            )}
                            {s.kind === 'around_the_clock' && (
                              <span className="text-indigo-300">
                                {s.pointsScored}/21 關
                              </span>
                            )}
                            {(s.kind === '301' ||
                              s.kind === '501' ||
                              s.kind === '701' ||
                              s.kind === 'practice') &&
                              s.ppr !== undefined && (
                                <span className="text-red-300">
                                  PPR{' '}
                                  {(s.kind !== 'practice' &&
                                  ratingStatsMode === '80'
                                    ? (s.ppr80 ?? s.ppr)
                                    : s.ppr
                                  ).toFixed(1)}
                                </span>
                              )}
                            <button
                              type="button"
                              onClick={() => onDeleteRecord(s.id)}
                              className="text-slate-600 hover:text-rose-400 transition"
                              title="刪除此筆紀錄"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  {viewScope === 'all' &&
                    !showAllSessions &&
                    activeSummary.sessions.length > 20 && (
                      <button
                        type="button"
                        onClick={() => setShowAllSessions(true)}
                        className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-slate-300 hover:border-cyan-400/50 hover:text-white transition"
                      >
                        顯示全部 {activeSummary.sessions.length} 筆歷史場次
                      </button>
                    )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
