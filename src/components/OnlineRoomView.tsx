import {
  Bluetooth,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Globe,
  KeyRound,
  Link2,
  LogOut,
  PartyPopper,
  Play,
  RefreshCw,
  Settings,
  Swords,
  Target,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useState } from 'react'
import { getPartyModeChineseName } from '../game/partyEngine'
import type {
  CricketVariant,
  InOutRule,
  MatchFormat,
  MatchLength,
  PartyMode,
  ZeroOneStartScore,
} from '../game/types'
import {
  buildInviteUrl,
  formatRoomCode,
  getOnlineBoardLabel,
  isValidRoomCode,
  normalizeRoomCode,
  parseRoomCodeInput,
  type OnlineBoardKind,
  type OnlineConfigSnapshot,
  type OnlineMember,
  type OnlineRole,
} from '../multiplayer/protocol'
import {
  clearSupabaseRuntimeConfig,
  getSupabaseConfig,
  hasBuiltInSupabaseConfig,
  saveSupabaseRuntimeConfig,
  type RoomConnectionStatus,
} from '../multiplayer/supabaseRoom'
import type { UserProfile } from '../storage/userRecords'
import { PlayerAvatar } from './PlayerAvatar'

export interface OnlineRoomViewProps {
  savedUsers: UserProfile[]
  localPlayerName: string
  localPlayerTracked: boolean
  localAvatarDataUrl?: string
  localRating: number | null
  localBoardKind: OnlineBoardKind
  localBoardConnected: boolean
  onChangeLocalIdentity: (name: string, tracked: boolean) => void
  onOpenBoardTab: () => void

  // Active room session state
  roomCode: string | null
  role: OnlineRole | null
  roomStatus: RoomConnectionStatus
  roomStatusDetail: string | null
  hostMember: OnlineMember | null
  guestMember: OnlineMember | null
  roomConfig: OnlineConfigSnapshot
  initialJoinCode: string
  onCreateRoom: () => void
  onJoinRoom: (roomCode: string) => void
  onLeaveRoom: () => void
  onUpdateRoomConfig: (next: OnlineConfigSnapshot) => void
  onToggleGuestReady: () => void
  onStartOnlineMatch: () => void
  onRequestResync: () => void
}

const ZERO_ONE_SCORES: ZeroOneStartScore[] = [301, 501, 701]

const PARTY_OPTIONS: Array<{ id: PartyMode; label: string; emoji: string }> = [
  { id: 'pirate_barrel', label: '海盜船砲戰', emoji: '🏴‍☠️' },
  { id: 'brick_breaker', label: '物理打磚塊', emoji: '🧱' },
  { id: 'territory', label: '搶地盤大作戰', emoji: '🚩' },
  { id: 'bomb_panic', label: '定時爆彈傳遞', emoji: '💣' },
]

function MemberSlotCard({
  label,
  accent,
  member,
  isMe,
}: {
  label: string
  accent: 'red' | 'blue'
  member: OnlineMember | null
  isMe: boolean
}) {
  const topBar = accent === 'red' ? 'bg-red-600' : 'bg-blue-600'
  const borderActive =
    accent === 'red' ? 'border-red-500/60' : 'border-blue-500/60'

  if (!member) {
    return (
      <div className="dl-panel relative overflow-hidden rounded-2xl border border-dashed border-white/20 p-5 flex flex-col items-center justify-center text-center min-h-[188px] gap-2.5">
        <span className={`absolute top-0 inset-x-0 h-1 ${topBar} opacity-45`} />
        <div className="h-12 w-12 rounded-full border-2 border-dashed border-blue-400/50 flex items-center justify-center text-blue-300 animate-pulse">
          <Wifi className="h-6 w-6" />
        </div>
        <div className="text-sm sm:text-base font-black text-white">
          等待好友加入房間…
        </div>
        <p className="text-xs text-slate-400 max-w-xs">
          複製上方「邀請連結」或 6 碼房號傳給朋友，點開連結即可直接進入 1v1 房間！
        </p>
      </div>
    )
  }

  return (
    <div
      className={`dl-panel relative overflow-hidden rounded-2xl border-2 p-5 min-h-[188px] flex flex-col justify-between gap-3 ${borderActive}`}
    >
      <span className={`absolute top-0 inset-x-0 h-1 ${topBar}`} />

      <div className="flex items-center justify-between gap-2">
        <span
          className={`rounded px-2 py-0.5 text-[10px] font-black tracking-wider uppercase ${
            accent === 'red'
              ? 'bg-red-600 text-white'
              : 'bg-blue-600 text-white'
          }`}
        >
          {label} {isMe ? '• 你' : ''}
        </span>

        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
            member.online
              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
              : 'border-rose-400/50 bg-rose-500/15 text-rose-300'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              member.online ? 'bg-emerald-400' : 'bg-rose-400'
            }`}
          />
          {member.online ? '在線' : '斷線中'}
        </span>
      </div>

      <div className="flex items-center gap-3.5">
        <PlayerAvatar
          name={member.name}
          avatarDataUrl={member.avatarDataUrl}
          size="lg"
          shape="rounded"
          className="border-2 border-white/20 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="text-xl sm:text-2xl font-black text-white truncate">
            {member.name}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-mono">
            <span className="rounded bg-black/70 border border-white/12 px-2 py-0.5 font-bold text-amber-300">
              RT {member.rating !== null ? member.rating.toFixed(2) : '-.--'}
            </span>
            <span
              className={`rounded border px-2 py-0.5 font-bold ${
                member.boardConnected
                  ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                  : 'border-white/12 bg-black/60 text-slate-300'
              }`}
            >
              {getOnlineBoardLabel(member.boardKind)}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
        <span className="text-slate-400">對戰準備狀態</span>
        {member.role === 'host' ? (
          <span className="inline-flex items-center gap-1 font-black text-red-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            房主主控
          </span>
        ) : member.ready ? (
          <span className="inline-flex items-center gap-1 font-black text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            READY 已就緒
          </span>
        ) : (
          <span className="font-bold text-amber-300">等待按準備…</span>
        )}
      </div>
    </div>
  )
}

export function OnlineRoomView({
  savedUsers,
  localPlayerName,
  localPlayerTracked,
  localAvatarDataUrl,
  localRating,
  localBoardKind,
  localBoardConnected,
  onChangeLocalIdentity,
  onOpenBoardTab,
  roomCode,
  role,
  roomStatus,
  roomStatusDetail,
  hostMember,
  guestMember,
  roomConfig,
  initialJoinCode,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateRoomConfig,
  onToggleGuestReady,
  onStartOnlineMatch,
  onRequestResync,
}: OnlineRoomViewProps) {
  const [joinInput, setJoinInput] = useState<string>(() =>
    parseRoomCodeInput(initialJoinCode),
  )
  const [copiedMode, setCopiedMode] = useState<'link' | 'code' | null>(null)
  const [configVersion, setConfigVersion] = useState(0)
  const [showKeyEditor, setShowKeyEditor] = useState(false)

  const currentSbConfig = (() => {
    void configVersion
    return getSupabaseConfig()
  })()
  const builtInEnv = hasBuiltInSupabaseConfig()

  const [urlDraft, setUrlDraft] = useState<string>(
    () => currentSbConfig?.url ?? '',
  )
  const [keyDraft, setKeyDraft] = useState<string>(
    () => currentSbConfig?.anonKey ?? '',
  )
  const [keySavedMsg, setKeySavedMsg] = useState<string | null>(null)

  const handleSaveSupabaseKeys = () => {
    const cleanUrl = urlDraft.trim()
    const cleanKey = keyDraft.trim()
    if (!cleanUrl || !cleanKey) {
      setKeySavedMsg('請同時填寫 Project URL 與 Publishable / Anon Key')
      return
    }
    if (!cleanUrl.startsWith('https://')) {
      setKeySavedMsg('Project URL 必須是 https:// 開頭（例如 https://xxxx.supabase.co）')
      return
    }
    saveSupabaseRuntimeConfig(cleanUrl, cleanKey)
    setConfigVersion((v) => v + 1)
    setShowKeyEditor(false)
    setKeySavedMsg('已儲存 Supabase 連線設定！現在可以直接開房或加入房間。')
  }

  const handleCopy = (kind: 'link' | 'code') => {
    if (!roomCode) return
    const text =
      kind === 'link'
        ? buildInviteUrl(roomCode, window.location.href)
        : normalizeRoomCode(roomCode)
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedMode(kind)
      window.setTimeout(() => setCopiedMode(null), 1800)
    })
  }

  const isHost = role === 'host'
  const isGuest = role === 'guest'
  const canStartMatch =
    isHost &&
    roomStatus === 'connected' &&
    guestMember !== null &&
    guestMember.online

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="dl-panel rounded-2xl border-t-2 border-t-red-600 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-red-600 to-blue-600 flex items-center justify-center text-white shadow-lg">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black italic tracking-wide text-white">
              ONLINE 1v1 線上對戰
            </h2>
            <p className="text-xs text-slate-400">
              透過 Supabase Realtime 即時同步，支援 Home BLE / 200S HID / 虛擬靶跨機型單挑
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {currentSbConfig && !builtInEnv && !roomCode && (
            <button
              type="button"
              onClick={() => setShowKeyEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white transition"
            >
              <Settings className="h-3.5 w-3.5" />
              連線金鑰設定
            </button>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
              roomStatus === 'connected'
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                : roomStatus === 'connecting'
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : roomStatus === 'error'
                    ? 'border-rose-400/50 bg-rose-500/15 text-rose-300'
                    : currentSbConfig
                      ? 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200'
                      : 'border-amber-400/45 bg-amber-500/10 text-amber-200'
            }`}
          >
            {roomStatus === 'connected' ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            {roomStatus === 'connected'
              ? `房間 ${formatRoomCode(roomCode ?? '')}`
              : roomStatus === 'connecting'
                ? '連線中…'
                : roomStatus === 'error'
                  ? '連線錯誤'
                  : currentSbConfig
                    ? 'Realtime 就緒'
                    : '需設定 Supabase'}
          </span>
        </div>
      </section>

      {roomStatusDetail && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold ${
            roomStatus === 'error'
              ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
              : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200'
          }`}
        >
          {roomStatusDetail}
        </div>
      )}

      {/* Supabase Setup Panel (shown automatically if env vars aren't configured yet) */}
      {(!currentSbConfig || showKeyEditor) && !roomCode && (
        <section className="dl-panel rounded-2xl border border-amber-400/45 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-amber-300" />
              <h3 className="text-sm font-black text-white uppercase tracking-wider">
                Supabase Realtime 連線設定（免費免寫後端）
              </h3>
            </div>
            {currentSbConfig && (
              <button
                type="button"
                onClick={() => {
                  clearSupabaseRuntimeConfig()
                  setUrlDraft('')
                  setKeyDraft('')
                  setConfigVersion((v) => v + 1)
                }}
                className="text-xs font-bold text-rose-300 hover:text-rose-200"
              >
                清除本機金鑰
              </button>
            )}
          </div>

          <ol className="list-decimal list-inside space-y-1 text-xs text-slate-300 leading-relaxed">
            <li>
              到 <strong className="text-white">supabase.com</strong> 建立一個免費專案（完全不需要建資料表，只用 Realtime Broadcast 即可）。
            </li>
            <li>
              進入專案的 <strong className="text-amber-200">Project Settings → API</strong>（或 Data API），複製 <code className="text-cyan-300">Project URL</code> 與 <code className="text-cyan-300">anon / publishable key</code>。
            </li>
            <li>
              貼到下方儲存即可立刻在本機測試；正式開放給朋友免輸入使用時，把這兩個值設進 GitHub Repo Variables（<code className="text-cyan-300">VITE_SUPABASE_URL</code> / <code className="text-cyan-300">VITE_SUPABASE_ANON_KEY</code>）即可！
            </li>
          </ol>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Supabase Project URL
              </label>
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://xxxxxxxxxxxx.supabase.co"
                className="w-full rounded-xl border border-white/15 bg-black/75 px-3 py-2 text-xs sm:text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Publishable / Anon Key（公開金鑰）
              </label>
              <input
                type="text"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="sb_publishable_... 或 eyJhbGci..."
                className="w-full rounded-xl border border-white/15 bg-black/75 px-3 py-2 text-xs sm:text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          {keySavedMsg && (
            <div className="text-xs font-bold text-amber-200">{keySavedMsg}</div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveSupabaseKeys}
              className="rounded-xl bg-amber-400 px-5 py-2 text-xs sm:text-sm font-black text-slate-950 hover:bg-amber-300 transition"
            >
              儲存連線設定
            </button>
          </div>
        </section>
      )}

      {/* === STATE 1: NOT IN A ROOM YET (Identity + Create / Join) === */}
      {!roomCode && (
        <div className="space-y-5">
          {/* Local Player Identity & Dartboard Check */}
          <section className="dl-panel rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-red-400" />
                <h3 className="text-sm font-black uppercase tracking-wider text-white">
                  我的出戰身分與靶機狀態
                </h3>
              </div>
              <button
                type="button"
                onClick={onOpenBoardTab}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/45 bg-blue-500/15 px-3 py-1 text-xs font-bold text-blue-200 hover:bg-blue-500/25 transition"
              >
                <Bluetooth className="h-3.5 w-3.5" />
                目前：{getOnlineBoardLabel(localBoardKind)}
                {localBoardConnected ? '（已連線）' : '（點此設定）'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <PlayerAvatar
                name={localPlayerName}
                avatarDataUrl={localAvatarDataUrl}
                size="md"
                shape="rounded"
                className="border border-white/20 shrink-0"
              />

              {savedUsers.length > 0 && (
                <div className="inline-flex rounded-lg bg-black/75 p-0.5 border border-white/12">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeLocalIdentity(savedUsers[0].name, true)
                    }
                    className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                      localPlayerTracked
                        ? 'bg-red-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    使用記錄玩家
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLocalIdentity(localPlayerName, false)}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                      !localPlayerTracked
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    自訂暫時名稱
                  </button>
                </div>
              )}

              {localPlayerTracked && savedUsers.length > 0 ? (
                <select
                  value={localPlayerName}
                  onChange={(e) => onChangeLocalIdentity(e.target.value, true)}
                  className="min-w-[160px] rounded-xl border border-red-500/45 bg-black/75 px-3 py-2 text-sm font-bold text-white focus:border-red-400 focus:outline-none"
                >
                  {savedUsers.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={localPlayerName}
                  onChange={(e) => onChangeLocalIdentity(e.target.value, false)}
                  maxLength={16}
                  placeholder="輸入你的對戰暱稱…"
                  className="min-w-[160px] rounded-xl border border-white/15 bg-black/75 px-3 py-2 text-sm font-bold text-white focus:border-red-400 focus:outline-none"
                />
              )}

              <span className="rounded-lg bg-black/70 border border-white/10 px-3 py-1.5 text-xs font-mono font-bold text-amber-300">
                Live Rating: {localRating !== null ? localRating.toFixed(2) : '-.--'}
              </span>
            </div>
          </section>

          {/* Create Room vs Join Room Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Create Room */}
            <section className="dl-panel relative overflow-hidden rounded-2xl border border-red-500/35 p-6 flex flex-col justify-between gap-5">
              <span className="absolute top-0 inset-x-0 h-1 bg-red-600" />
              <div className="space-y-2">
                <span className="inline-block rounded bg-red-600/20 border border-red-500/40 px-2.5 py-0.5 text-[11px] font-black text-red-300 uppercase tracking-wider">
                  HOST • 建立對戰房
                </span>
                <h3 className="text-2xl font-black italic text-white">
                  開新 1v1 房間
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  自動產生 6 碼專屬房號與一鍵邀請連結，傳給好友即可開打 01、Cricket、Match 或派對遊戲！
                </p>
              </div>
              <button
                type="button"
                disabled={!currentSbConfig || roomStatus === 'connecting'}
                onClick={onCreateRoom}
                className="rb-cta-shimmer relative overflow-hidden w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-5 py-3.5 text-base font-black tracking-wide text-white shadow-[0_0_26px_rgba(220,38,38,0.4)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <Swords className="h-5 w-5" />
                建立 1v1 房間
              </button>
            </section>

            {/* Join Room */}
            <section className="dl-panel relative overflow-hidden rounded-2xl border border-blue-500/35 p-6 flex flex-col justify-between gap-5">
              <span className="absolute top-0 inset-x-0 h-1 bg-blue-600" />
              <div className="space-y-2">
                <span className="inline-block rounded bg-blue-600/20 border border-blue-500/40 px-2.5 py-0.5 text-[11px] font-black text-blue-300 uppercase tracking-wider">
                  GUEST • 加入好友房間
                </span>
                <h3 className="text-2xl font-black italic text-white">
                  輸入 6 碼房號加入
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  向房主索取 6 碼房號（例如 <span className="font-mono text-slate-200">AB3K9P</span>），也可直接貼上含「-」的房號或完整邀請連結！
                </p>
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) =>
                    setJoinInput(parseRoomCodeInput(e.target.value))
                  }
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      currentSbConfig &&
                      isValidRoomCode(joinInput)
                    ) {
                      onJoinRoom(normalizeRoomCode(joinInput))
                    }
                  }}
                  placeholder="輸入或貼上 6 碼房號"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-xl border-2 border-blue-500/45 bg-black/80 px-4 py-3 text-center text-2xl font-mono font-black tracking-[0.32em] text-white uppercase focus:border-blue-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={
                    !currentSbConfig ||
                    !isValidRoomCode(joinInput) ||
                    roomStatus === 'connecting'
                  }
                  onClick={() => onJoinRoom(normalizeRoomCode(joinInput))}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-5 py-3.5 text-base font-black tracking-wide text-white shadow-[0_0_24px_rgba(37,99,235,0.4)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  <Link2 className="h-5 w-5" />
                  加入房間
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* === STATE 2: INSIDE ACTIVE 1v1 ROOM WAITING LOBBY === */}
      {roomCode && (
        <div className="space-y-5">
          {/* Room Code & Invite Strip */}
          <section className="dl-panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                  ROOM CODE 房間代碼
                </div>
                <div className="text-3xl sm:text-4xl font-mono font-black tracking-[0.22em] text-white select-all">
                  {normalizeRoomCode(roomCode)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('link')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs sm:text-sm font-black text-white hover:bg-blue-500 transition"
                >
                  {copiedMode === 'link' ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Link2 className="h-4 w-4" />
                  )}
                  {copiedMode === 'link' ? '已複製邀請連結！' : '複製邀請連結'}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('code')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/65 px-3 py-2 text-xs sm:text-sm font-bold text-slate-200 hover:bg-white/10 transition"
                >
                  {copiedMode === 'code' ? (
                    <Check className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copiedMode === 'code' ? '已複製' : '複製房號'}
                </button>
                {isGuest && (
                  <button
                    type="button"
                    onClick={onRequestResync}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/65 px-3 py-2 text-xs font-bold text-slate-300 hover:text-white transition"
                    title="重新同步房間狀態"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    同步
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2 text-xs sm:text-sm font-bold text-rose-200 hover:bg-rose-500/25 transition"
            >
              <LogOut className="h-4 w-4" />
              離開房間
            </button>
          </section>

          {/* 1v1 VS Player Cards */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
            <MemberSlotCard
              label="PLAYER 1 • HOST"
              accent="red"
              member={hostMember}
              isMe={isHost}
            />

            <div className="flex items-center justify-center">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-red-600 via-slate-900 to-blue-600 border-2 border-white/25 flex items-center justify-center shadow-xl">
                <span className="text-xl font-black italic text-white">VS</span>
              </div>
            </div>

            <MemberSlotCard
              label="PLAYER 2 • GUEST"
              accent="blue"
              member={guestMember}
              isMe={isGuest}
            />
          </div>

          {/* Live-Synced 1v1 Game Rules */}
          <section className="dl-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="h-4 w-1 bg-red-600" />
                <h3 className="text-sm font-black uppercase tracking-wider text-white">
                  {isHost
                    ? '對戰規則設定（變更即時同步給對手）'
                    : '本場對戰規則（由房主即時同步）'}
                </h3>
              </div>
              <span className="rounded bg-black/70 border border-white/12 px-2.5 py-0.5 text-[11px] font-mono font-bold text-slate-300">
                {roomConfig.mode === '01'
                  ? `${roomConfig.zeroOneStart} • ${roomConfig.outRule.toUpperCase()} OUT`
                  : roomConfig.mode === 'cricket'
                    ? `CRICKET • ${roomConfig.cricketVariant.toUpperCase()}`
                    : roomConfig.mode === 'match'
                      ? `BO${roomConfig.matchLength} • ${roomConfig.matchFormat.toUpperCase()}`
                      : `PARTY • ${getPartyModeChineseName(roomConfig.partyMode)}`}
              </span>
            </div>

            {/* Mode Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { id: '01', label: '01 GAME', icon: Target, cls: 'border-red-500 bg-red-600/25 text-white' },
                  { id: 'cricket', label: 'CRICKET', icon: Crosshair, cls: 'border-blue-500 bg-blue-600/25 text-white' },
                  { id: 'match', label: 'MATCH 賽制', icon: Swords, cls: 'border-amber-400 bg-amber-500/25 text-white' },
                  { id: 'party', label: 'PARTY 派對', icon: PartyPopper, cls: 'border-fuchsia-400 bg-fuchsia-500/25 text-white' },
                ] as const
              ).map((m) => {
                const Icon = m.icon
                const active = roomConfig.mode === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      onUpdateRoomConfig({ ...roomConfig, mode: m.id })
                    }
                    className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-sm font-black italic transition disabled:cursor-default ${
                      active
                        ? m.cls
                        : 'border-white/10 bg-black/60 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {m.label}
                  </button>
                )
              })}
            </div>

            {/* Mode-Specific Sub-Options */}
            {(roomConfig.mode === '01' || roomConfig.mode === 'match') && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                    01 起始分數
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ZERO_ONE_SCORES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateRoomConfig({
                            ...roomConfig,
                            zeroOneStart: s,
                            zeroOneMaxRounds: s === 701 ? 20 : 15,
                          })
                        }
                        className={`rounded-lg border py-1.5 text-sm font-black font-mono transition ${
                          roomConfig.zeroOneStart === s
                            ? 'border-red-500 bg-red-600/25 text-white'
                            : 'border-white/10 bg-black/65 text-slate-400'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                    結鏢規則 (Out)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['open', 'double', 'master'] as InOutRule[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateRoomConfig({ ...roomConfig, outRule: r })
                        }
                        className={`rounded-lg border py-1.5 text-xs font-bold capitalize transition ${
                          roomConfig.outRule === r
                            ? 'border-red-500 bg-red-600/25 text-white'
                            : 'border-white/10 bg-black/65 text-slate-400'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                    紅心計分 (Bull)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onUpdateRoomConfig({ ...roomConfig, fatBull: true })
                      }
                      className={`rounded-lg border py-1.5 text-xs font-bold transition ${
                        roomConfig.fatBull
                          ? 'border-red-500 bg-red-600/25 text-white'
                          : 'border-white/10 bg-black/65 text-slate-400'
                      }`}
                    >
                      Fat 50/50
                    </button>
                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onUpdateRoomConfig({ ...roomConfig, fatBull: false })
                      }
                      className={`rounded-lg border py-1.5 text-xs font-bold transition ${
                        !roomConfig.fatBull
                          ? 'border-red-500 bg-red-600/25 text-white'
                          : 'border-white/10 bg-black/65 text-slate-400'
                      }`}
                    >
                      Sep 25/50
                    </button>
                  </div>
                </div>
              </div>
            )}

            {roomConfig.mode === 'match' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                    賽制局數
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {([3, 5] as MatchLength[]).map((len) => (
                      <button
                        key={len}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateRoomConfig({ ...roomConfig, matchLength: len })
                        }
                        className={`rounded-lg border py-1.5 text-xs font-bold transition ${
                          roomConfig.matchLength === len
                            ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                            : 'border-white/10 bg-black/65 text-slate-400'
                        }`}
                      >
                        {len} Legs（{len === 3 ? '三戰兩勝' : '五戰三勝'}）
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                    賽制組合
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'medley', label: 'Medley' },
                        { id: '01_only', label: '純 01' },
                        { id: 'cricket_only', label: '純 Cricket' },
                      ] as Array<{ id: MatchFormat; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateRoomConfig({
                            ...roomConfig,
                            matchFormat: opt.id,
                          })
                        }
                        className={`rounded-lg border py-1.5 text-xs font-bold transition ${
                          roomConfig.matchFormat === opt.id
                            ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                            : 'border-white/10 bg-black/65 text-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {roomConfig.mode === 'cricket' && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {(
                  [
                    { id: 'standard', label: 'Standard 標準' },
                    { id: 'cutthroat', label: 'Cut-Throat 割喉' },
                    { id: 'noscore', label: 'No Score' },
                  ] as Array<{ id: CricketVariant; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      onUpdateRoomConfig({
                        ...roomConfig,
                        cricketVariant: opt.id,
                      })
                    }
                    className={`rounded-lg border py-2 text-xs font-bold transition ${
                      roomConfig.cricketVariant === opt.id
                        ? 'border-blue-500 bg-blue-600/25 text-white'
                        : 'border-white/10 bg-black/65 text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {roomConfig.mode === 'party' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {PARTY_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      onUpdateRoomConfig({ ...roomConfig, partyMode: p.id })
                    }
                    className={`rounded-lg border py-2 px-2.5 text-xs font-bold transition ${
                      roomConfig.partyMode === p.id
                        ? 'border-fuchsia-400 bg-fuchsia-500/25 text-white'
                        : 'border-white/10 bg-black/65 text-slate-400'
                    }`}
                  >
                    {p.emoji} {p.label}
                  </button>
                ))}
              </div>
            )}

            {/* Launch / Ready Primary Action */}
            <div className="pt-3 border-t border-white/10">
              {isHost ? (
                <button
                  type="button"
                  disabled={!canStartMatch}
                  onClick={onStartOnlineMatch}
                  className="rb-cta-shimmer relative overflow-hidden w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-500 px-6 py-4 text-base sm:text-lg font-black italic tracking-wider uppercase text-white shadow-[0_0_32px_rgba(220,38,38,0.45)] border border-red-400/40 hover:brightness-110 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  <Play className="h-5 w-5 fill-current" />
                  {!guestMember
                    ? '等待好友加入房間後即可開戰…'
                    : !guestMember.online
                      ? '等待好友重新連線…'
                      : guestMember.ready
                        ? 'GAME START • 雙方就緒！立即開始 1v1'
                        : 'GAME START • 立即開始 1v1（好友已入房）'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onToggleGuestReady}
                  className={`w-full inline-flex items-center justify-center gap-2.5 rounded-xl px-6 py-4 text-base sm:text-lg font-black tracking-wide transition ${
                    guestMember?.ready
                      ? 'border-2 border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-[0_0_26px_rgba(16,185,129,0.4)] hover:brightness-110'
                  }`}
                >
                  <CheckCircle2 className="h-5 w-5" />
                  {guestMember?.ready
                    ? '已準備完成（等待房主按下 GAME START…）'
                    : '點擊準備完成 (READY)'}
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
