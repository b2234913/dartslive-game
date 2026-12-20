import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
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
import { getFlightFromRating } from '../game/rating'
import {
  buildAllTimeSummary,
  buildDailySummaries,
  computeUserLiveRating,
  findUserProfileByName,
  getSessionSingleLegRating,
  toLocalDateKey,
  type CricketMarkCountKey,
  type DailySummary,
  type RatingStatsMode,
  type SessionKind,
  type SessionRecord,
  type UserRecordsStore,
} from '../storage/userRecords'
import type { SoundPreset, SoundSlot } from '../utils/sound'
import { PlayerAvatar } from './PlayerAvatar'
import { RatingGauge } from './RatingGauge'
import { SessionDetailModal } from './SessionDetailModal'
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

const SESSION_GROUP_ORDER: SessionKind[] = [
  '501',
  '701',
  '301',
  'cricket',
  'count_up',
  'cricket_count_up',
  'shoot_out',
  'half_it',
  'around_the_clock',
  'practice',
]

const SESSION_GROUP_META: Record<
  SessionKind,
  { title: string; headerCls: string; metricUnit: string }
> = {
  '301': {
    title: '301',
    headerCls: 'bg-gradient-to-r from-red-700 via-red-600 to-rose-700',
    metricUnit: 'PPR',
  },
  '501': {
    title: '501',
    headerCls: 'bg-gradient-to-r from-red-700 via-red-600 to-rose-700',
    metricUnit: 'PPR',
  },
  '701': {
    title: '701',
    headerCls: 'bg-gradient-to-r from-rose-700 via-red-600 to-rose-800',
    metricUnit: 'PPR',
  },
  cricket: {
    title: 'STANDARD CRICKET',
    headerCls: 'bg-gradient-to-r from-blue-700 via-blue-600 to-sky-700',
    metricUnit: 'MPR',
  },
  count_up: {
    title: 'COUNT-UP',
    headerCls: 'bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700',
    metricUnit: 'SCORE',
  },
  cricket_count_up: {
    title: 'CRICKET COUNT-UP',
    headerCls: 'bg-gradient-to-r from-teal-700 via-cyan-600 to-sky-700',
    metricUnit: 'MPR',
  },
  shoot_out: {
    title: 'SHOOT OUT',
    headerCls: 'bg-gradient-to-r from-purple-700 via-purple-600 to-fuchsia-700',
    metricUnit: 'SCORE',
  },
  half_it: {
    title: 'HALF-IT',
    headerCls: 'bg-gradient-to-r from-orange-700 via-orange-600 to-amber-700',
    metricUnit: 'SCORE',
  },
  around_the_clock: {
    title: 'AROUND THE CLOCK',
    headerCls: 'bg-gradient-to-r from-indigo-700 via-indigo-600 to-blue-700',
    metricUnit: 'DARTS',
  },
  practice: {
    title: '自由練靶 (舊紀錄)',
    headerCls: 'bg-gradient-to-r from-amber-700 via-amber-600 to-yellow-700',
    metricUnit: 'PPR',
  },
}

function formatParticipantPrimaryMetric(
  kind: SessionKind,
  ratingStatsMode: RatingStatsMode,
  p: {
    ppd?: number
    ppr?: number
    ppr80?: number
    mpr?: number
    mpr80?: number
    finalScore: number
    dartsThrown: number
  },
): string {
  if (kind === '301' || kind === '501' || kind === '701') {
    if (ratingStatsMode === '100') {
      const ppd = p.ppd ?? (p.ppr !== undefined ? p.ppr / 3 : 0)
      return ppd.toFixed(2)
    }
    const val = p.ppr80 ?? p.ppr
    return (val ?? 0).toFixed(2)
  }
  if (kind === 'cricket') {
    const val = ratingStatsMode === '80' ? (p.mpr80 ?? p.mpr) : p.mpr
    return (val ?? 0).toFixed(2)
  }
  if (kind === 'cricket_count_up') {
    return `${(p.mpr ?? 0).toFixed(2)} (${p.finalScore}pt)`
  }
  if (kind === 'around_the_clock') {
    return `${p.dartsThrown} 鏢`
  }
  if (kind === 'practice') {
    return (p.ppr ?? 0).toFixed(1)
  }
  return `${p.finalScore}`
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
  const [selectedSession, setSelectedSession] = useState<SessionRecord | null>(
    null,
  )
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
      <section className="dl-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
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

      {/* DARTSLIVE Live Rating Hero Card (Official DARTSLIVE Home Dashboard Style) */}
      <section className="dl-panel rounded-2xl border-t-2 border-t-red-600 p-6">
        <div className="flex flex-col items-center text-center">
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 text-xs font-black tracking-[0.14em] uppercase text-slate-200">
            <span className="h-3.5 w-1 bg-red-600" />
            <span>
              {liveStats.userName} • LIVE DARTSLIVE RATING（近 30 局即時評分）
            </span>
          </div>

          {/* 80% vs 100% Stats Mode Switcher */}
          <div className="inline-flex rounded-lg bg-black/75 p-1 border border-white/12">
            <button
              type="button"
              onClick={() => onChangeRatingStatsMode('80')}
              className={`rounded-md px-3 py-1 text-xs font-black transition-all ${
                ratingStatsMode === '80'
                  ? 'bg-red-600 text-white shadow-[0_0_14px_rgba(220,38,38,0.45)]'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="DARTSLIVE 官方 80% 統計：01 減至剩餘 20% 以內凍結、Cricket 達 80% 進度即凍結"
            >
              80% 統計 (官方標準)
            </button>
            <button
              type="button"
              onClick={() => onChangeRatingStatsMode('100')}
              className={`rounded-md px-3 py-1 text-xs font-black transition-all ${
                ratingStatsMode === '100'
                  ? 'bg-blue-600 text-white shadow-[0_0_14px_rgba(37,99,235,0.45)]'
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
            ? '目前套用官方 80% 換算表（近 30 局逐場平均）：01 剩餘 ≤20% 凍結、Cricket 達 80% 凍結'
            : '目前套用官方 100% 換算表（近 30 局逐場平均）：計入結鏢每一鏢，01 依官方以 PPD 顯示'}
        </div>

        {/* 3 Official DARTSLIVE Stat Columns */}
        <div className="mt-6 grid grid-cols-3 gap-4 sm:gap-10 w-full max-w-xl pt-5 border-t border-slate-800/80">
          <div>
            <div className="text-xs sm:text-sm font-black tracking-wider text-red-500">
              01 GAMES
            </div>
            <div className="mt-1 text-2xl sm:text-3xl font-black font-mono tabular-nums text-white">
              {ratingStatsMode === '100'
                ? liveStats.zeroOnePPD !== null
                  ? liveStats.zeroOnePPD.toFixed(2)
                  : '-.--'
                : liveStats.zeroOnePPR !== null
                  ? liveStats.zeroOnePPR.toFixed(2)
                  : '-.--'}
            </div>
            <div className="text-[11px] text-slate-500">
              近 {liveStats.zeroOneGamesCount} 局{' '}
              {ratingStatsMode === '100' ? 'PPD (100%)' : 'PPR (80%)'}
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
      </section>

      {/* Monthly Rating Calendar + Selected Day Detail & Awards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: DARTSLIVE Monthly Rating Calendar */}
        <section className="lg:col-span-6 dl-panel rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 bg-black/55">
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
          <div className="dl-panel rounded-2xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-white/10 bg-black/55">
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
                  完成 01 Game、Cricket 或練習模式（如 Count-Up），就會自動紀錄在此！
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
                    <div className="text-[10px] text-red-400">
                      {ratingStatsMode === '100' ? '01 PPD (100%)' : '01 PPR (80%)'}
                    </div>
                    <div className="text-lg font-black font-mono text-white">
                      {ratingStatsMode === '100'
                        ? activeSummary.avgPPD !== null
                          ? activeSummary.avgPPD.toFixed(2)
                          : '-.--'
                        : activeSummary.avgPPR !== null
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

                {/* DARTSLIVE-style Grouped Game Results ("結果") — click any game for round-by-round details */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-white">
                        結果
                      </span>
                      <span className="text-xs font-bold text-slate-400">
                        {viewScope === 'all'
                          ? `全部對戰明細 (${activeSummary.sessions.length} 局)`
                          : `當日逐局結果 (${activeSummary.sessions.length} 局)`}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      點擊任一局可查看單局 Rating、走勢圖與逐回合明細
                    </span>
                  </div>

                  {(() => {
                    const visibleSessions =
                      viewScope === 'all' && !showAllSessions
                        ? activeSummary.sessions.slice(0, 24)
                        : activeSummary.sessions

                    const grouped = SESSION_GROUP_ORDER.map((kind) => ({
                      kind,
                      meta: SESSION_GROUP_META[kind],
                      items: visibleSessions.filter((s) => s.kind === kind),
                    })).filter((g) => g.items.length > 0)

                    return (
                      <div className="space-y-4">
                        {grouped.map((group) => (
                          <div
                            key={group.kind}
                            className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/75 shadow-lg"
                          >
                            {/* Bold DARTSLIVE Mode Header Bar (e.g. Crimson 501 / Blue CRICKET) */}
                            <div
                              className={`flex items-center justify-between px-4 py-2 text-white ${group.meta.headerCls}`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-sm sm:text-base font-black tracking-wide">
                                  {group.meta.title}
                                </span>
                                <span className="rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-bold">
                                  {group.items.length} 局
                                </span>
                              </div>
                              <span className="text-[11px] font-black tracking-wider uppercase text-white/85 font-mono">
                                {(group.kind === '301' ||
                                  group.kind === '501' ||
                                  group.kind === '701') &&
                                ratingStatsMode === '100'
                                  ? 'PPD'
                                  : group.meta.metricUnit}
                                {(group.kind === '301' ||
                                  group.kind === '501' ||
                                  group.kind === '701' ||
                                  group.kind === 'cricket') &&
                                  ` (${ratingStatsMode}%)`}
                              </span>
                            </div>

                            {/* Individual Leg Cards */}
                            <div className="divide-y divide-slate-800/90">
                              {group.items.map((s) => {
                                const singleRating = getSessionSingleLegRating(
                                  s,
                                  ratingStatsMode,
                                )
                                const flight =
                                  singleRating !== null
                                    ? getFlightFromRating(singleRating)
                                    : null
                                const participants =
                                  s.legDetail?.participants ?? null

                                return (
                                  <div
                                    key={s.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => setSelectedSession(s)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault()
                                        setSelectedSession(s)
                                      }
                                    }}
                                    className="group cursor-pointer px-3.5 py-2.5 hover:bg-slate-900/90 transition"
                                  >
                                    {/* Top Meta Row: Time + Single-Leg Rating + Inspect + Delete */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-800/60 text-[11px]">
                                      <div className="flex items-center gap-2">
                                        <span className="font-mono text-slate-400">
                                          {viewScope === 'all'
                                            ? `${s.dateKey.slice(5)} ${formatClock(s.timestamp)}`
                                            : formatClock(s.timestamp)}
                                        </span>
                                        {selectedUser === '__ALL__' && (
                                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                                            視角: {s.userName}
                                          </span>
                                        )}
                                        {singleRating !== null && flight && (
                                          <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-slate-900 px-1.5 py-0.5 font-mono">
                                            <span className="text-[10px] text-slate-400">
                                              單局 Rt.
                                            </span>
                                            <span className="font-black text-white tabular-nums">
                                              {singleRating.toFixed(2)}
                                            </span>
                                            <span
                                              className={`rounded border px-1 text-[10px] font-black ${flight.ribbonBg}`}
                                            >
                                              {flight.code}
                                            </span>
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-2">
                                        <span className="inline-flex items-center gap-0.5 text-cyan-400/80 group-hover:text-cyan-300 font-bold transition">
                                          遊戲詳情
                                          <ChevronRight className="h-3.5 w-3.5" />
                                        </span>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            onDeleteRecord(s.id)
                                          }}
                                          className="rounded p-1 text-slate-600 hover:bg-rose-500/15 hover:text-rose-400 transition"
                                          title="刪除此筆紀錄"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    {/* Participant Rows (DARTSLIVE 結果 Layout: Crown / Rank + Name + Stat) */}
                                    {participants && participants.length > 0 ? (
                                      <div className="space-y-1">
                                        {participants.map((p) => {
                                          const isOwner = p.name === s.userName
                                          return (
                                            <div
                                              key={p.name}
                                              className="flex items-center justify-between gap-2 py-0.5 text-sm"
                                            >
                                              <div className="flex items-center gap-2.5 min-w-0">
                                                <span className="w-5 shrink-0 flex items-center justify-center">
                                                  {p.won ? (
                                                    <Crown className="h-4 w-4 text-amber-400" />
                                                  ) : (
                                                    <span className="text-xs font-mono font-bold text-slate-500">
                                                      {p.rank}
                                                    </span>
                                                  )}
                                                </span>
                                                <span
                                                  className={`truncate ${
                                                    isOwner
                                                      ? 'font-black text-rose-400'
                                                      : 'font-semibold text-slate-200'
                                                  }`}
                                                >
                                                  {p.name}
                                                </span>
                                              </div>
                                              <span
                                                className={`font-mono font-black tabular-nums ${
                                                  isOwner
                                                    ? 'text-rose-400'
                                                    : 'text-sky-300'
                                                }`}
                                              >
                                                {formatParticipantPrimaryMetric(
                                                  s.kind,
                                                  ratingStatsMode,
                                                  p,
                                                )}
                                              </span>
                                            </div>
                                          )
                                        })}
                                      </div>
                                    ) : (
                                      /* Legacy record without legDetail snapshot */
                                      <div className="flex items-center justify-between gap-2 py-0.5 text-sm">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          <span className="w-5 shrink-0 flex items-center justify-center">
                                            {s.won ? (
                                              <Crown className="h-4 w-4 text-amber-400" />
                                            ) : (
                                              <span className="text-xs font-mono font-bold text-slate-500">
                                                —
                                              </span>
                                            )}
                                          </span>
                                          <span className="truncate font-black text-rose-400">
                                            {s.userName}
                                          </span>
                                          <span className="text-[11px] font-mono text-slate-500">
                                            ({s.dartsThrown}鏢)
                                          </span>
                                        </div>
                                        <span className="font-mono font-black tabular-nums text-rose-400">
                                          {formatParticipantPrimaryMetric(
                                            s.kind,
                                            ratingStatsMode,
                                            {
                                              ppd: s.ppd,
                                              ppr: s.ppr,
                                              ppr80: s.ppr80,
                                              mpr: s.mpr,
                                              mpr80: s.mpr80,
                                              finalScore: s.pointsScored,
                                              dartsThrown: s.dartsThrown,
                                            },
                                          )}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  })()}

                  {viewScope === 'all' &&
                    !showAllSessions &&
                    activeSummary.sessions.length > 24 && (
                      <button
                        type="button"
                        onClick={() => setShowAllSessions(true)}
                        className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-slate-300 hover:border-cyan-400/50 hover:text-white transition"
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

      {/* === DARTSLIVE-STYLE SINGLE-GAME DETAIL MODAL === */}
      {selectedSession && (
        <SessionDetailModal
          record={selectedSession}
          defaultStatsMode={ratingStatsMode}
          onClose={() => setSelectedSession(null)}
        />
      )}
    </div>
  )
}
