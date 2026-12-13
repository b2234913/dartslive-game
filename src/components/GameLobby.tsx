import {
  AlertTriangle,
  Crosshair,
  Flame,
  Music2,
  PartyPopper,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Swords,
  Target,
  Trash2,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react'
import { useState } from 'react'
import { buildLegPlan } from '../game/matchEngine'
import { getPartyModeChineseName } from '../game/partyEngine'
import { getPracticeModeTitle } from '../game/practiceEngine'
import type {
  CricketVariant,
  GameConfig,
  InOutRule,
  LegGameType,
  MatchFormat,
  MatchLength,
  PartyMode,
  PracticeMode,
  ZeroOneStartScore,
} from '../game/types'
import {
  findUserProfileByName,
  loadLastLobbyPlayers,
  saveLastLobbyPlayers,
  type LobbyPlayerSlot,
  type UserProfile,
} from '../storage/userRecords'
import { PlayerAvatar } from './PlayerAvatar'
import { ShinyText, SpotlightCard } from './ReactBitsUI'

interface GameLobbyProps {
  defaultFatBull: boolean
  savedUsers: UserProfile[]
  onManageUsers: () => void
  onStartGame: (config: GameConfig) => void
}

const ZERO_ONE_SCORES: ZeroOneStartScore[] = [301, 501, 701]

const PRACTICE_MODES: Array<{
  id: PracticeMode
  title: string
  tag: string
  desc: string
}> = [
  {
    id: 'count_up',
    title: 'COUNT-UP',
    tag: '8 ROUNDS',
    desc: '最經典 8 輪衝高分，自動統計至個人頁面綠色 COUNT-UP 平均分',
  },
  {
    id: 'cricket_count_up',
    title: 'CRICKET COUNT-UP',
    tag: '20~15 + BULL + ALL',
    desc: '8 輪依序鎖定 20→19→18→17→16→15→BULL→ALL 精準練習並算 MPR',
  },
  {
    id: 'shoot_out',
    title: 'SHOOT OUT',
    tag: '8 ROUNDS • ×1~×21',
    desc: '射中尚未打過的號碼倍率就會 +1，考驗走位與大倍率爆分策略',
  },
  {
    id: 'half_it',
    title: 'HALF-IT',
    tag: '9 ROUNDS • 減半生存',
    desc: '起始 40 分，每輪指定目標（含雙倍/三倍/紅心），3 鏢全空分數直接砍半！',
  },
  {
    id: 'around_the_clock',
    title: 'AROUND THE CLOCK',
    tag: '1 → 20 → BULL',
    desc: '從 1 號依序一路打到 20 號再打紅心收尾，用最少鏢數全盤通關',
  },
]

const PARTY_MODES: Array<{
  id: PartyMode
  emoji: string
  title: string
  enTitle: string
  tag: string
  desc: string
}> = [
  {
    id: 'pirate_barrel',
    emoji: '🏴‍☠️',
    title: '海盜船砲戰',
    enTitle: 'PIRATE SHIP',
    tag: '300 HP • 3 攻擊 1 補血',
    desc: '起始與上限皆為 300 分！每輪隨機出現 3 塊對手扣分區與 1 塊己方加分區，先將對手扣到 0 或 8 輪結束高分者勝！',
  },
  {
    id: 'brick_breaker',
    emoji: '🧱',
    title: '物理打磚塊',
    enTitle: 'BRICK BREAKER',
    tag: '5 ROUNDS • 結構坍塌',
    desc: '圓形靶背後藏著實體磚牆！擊碎下方支撐磚塊會引發上層結構連鎖垮塌，打碎與垮掉的磚塊皆得分，5 回合高分勝！',
  },
  {
    id: 'territory',
    emoji: '🚩',
    title: '搶地盤大作戰',
    enTitle: 'TERRITORY WAR',
    tag: '8 ROUNDS • 占地奪城',
    desc: '射中號碼立刻插旗佔領（倍率＝護盾），高倍率可直接搶走對手地盤！射內紅心還能額外掠奪敵方 1 塊領地！',
  },
  {
    id: 'bomb_panic',
    emoji: '💣',
    title: '定時爆彈傳遞',
    enTitle: 'BOMB PANIC',
    tag: '心臟病 • 爆彈倒數',
    desc: '每鏢得分都會累積炸彈壓力（臨界值隱藏在 220~320）！射紅心可冷凍降溫、MISS 反罰 +25，誰引爆誰出局！',
  },
]

function buildInitialPlayerSlots(savedUsers: UserProfile[]): LobbyPlayerSlot[] {
  const last = loadLastLobbyPlayers()
  if (last && last.length > 0) {
    return last.map((slot, idx) => {
      if (slot.tracked) {
        const exists = savedUsers.some(
          (u) => u.name.toLowerCase() === slot.name.toLowerCase(),
        )
        if (exists) return slot
        if (savedUsers[0]) {
          return { name: savedUsers[0].name, tracked: true }
        }
        return { name: `Player ${idx + 1}`, tracked: false }
      }
      return slot
    })
  }

  // First-time defaults:
  // - If saved users exist, default P1 to the first tracked user (and P2 to Tmp Player 2 unless a 2nd user exists? Better: P2 defaults to Tmp Player 2 so solo/casual friend matches don't pollute stats!)
  // - If no saved users yet, P1 & P2 default to Tmp users ("Player 1", "Player 2")
  const p1: LobbyPlayerSlot =
    savedUsers.length > 0
      ? { name: savedUsers[0].name, tracked: true }
      : { name: 'Player 1', tracked: false }
  const p2: LobbyPlayerSlot = { name: 'Player 2', tracked: false }
  return [p1, p2]
}

export function GameLobby({
  defaultFatBull,
  savedUsers,
  onManageUsers,
  onStartGame,
}: GameLobbyProps) {
  const [mode, setMode] = useState<GameConfig['mode']>('01')
  const [players, setPlayers] = useState<LobbyPlayerSlot[]>(() =>
    buildInitialPlayerSlots(savedUsers),
  )
  const [zeroOneStart, setZeroOneStart] = useState<ZeroOneStartScore>(501)
  const [inRule, setInRule] = useState<InOutRule>('open')
  const [outRule, setOutRule] = useState<InOutRule>('open')
  const [fatBull, setFatBull] = useState<boolean>(defaultFatBull)
  const [zeroOneMaxRounds, setZeroOneMaxRounds] = useState<number>(15)
  const [cricketVariant, setCricketVariant] =
    useState<CricketVariant>('standard')
  const [cricketMaxRounds, setCricketMaxRounds] = useState<number>(20)
  const [matchLength, setMatchLength] = useState<MatchLength>(3)
  const [matchFormat, setMatchFormat] = useState<MatchFormat>('medley')
  const [customLegPlan, setCustomLegPlan] = useState<Array<
    LegGameType | 'choice'
  > | null>(null)
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('count_up')
  const [partyMode, setPartyMode] = useState<PartyMode>('pirate_barrel')

  const effectiveSlots: LobbyPlayerSlot[] =
    mode === 'match' && players.length < 2
      ? [...players, { name: 'Player 2', tracked: false }]
      : players

  const previewConfig: GameConfig = {
    mode,
    players: effectiveSlots.map(
      (slot, i) => slot.name.trim() || `Player ${i + 1}`,
    ),
    playerTracked: effectiveSlots.map((slot) => slot.tracked),
    zeroOneStart,
    inRule,
    outRule,
    fatBull,
    zeroOneMaxRounds,
    cricketVariant,
    cricketMaxRounds,
    matchLength,
    matchFormat,
    customLegPlan:
      customLegPlan && customLegPlan.length === matchLength
        ? customLegPlan
        : undefined,
    practiceMode,
    partyMode,
  }

  const legPreview = buildLegPlan(previewConfig)
  const isCustomLegPlan =
    customLegPlan !== null && customLegPlan.length === matchLength

  const handleCycleLegGame = (legIdx: number) => {
    const order: Array<LegGameType | 'choice'> = ['01', 'cricket', 'choice']
    const base = legPreview.map((l) => l.gameType)
    const cur = base[legIdx] ?? '01'
    const next = order[(order.indexOf(cur) + 1) % order.length]
    const updated = base.map((g, i) => (i === legIdx ? next : g))
    setCustomLegPlan(updated)
  }

  // Detect duplicate player names (case-insensitive) across all slots
  const { duplicateIndices, duplicateNames } = (() => {
    const firstSeen = new Map<string, number>()
    const dupIdx = new Set<number>()
    const dupLabelSet = new Set<string>()
    previewConfig.players.forEach((name, idx) => {
      const key = name.trim().toLowerCase()
      const existing = firstSeen.get(key)
      if (existing !== undefined) {
        dupIdx.add(existing)
        dupIdx.add(idx)
        dupLabelSet.add(name.trim())
      } else {
        firstSeen.set(key, idx)
      }
    })
    return {
      duplicateIndices: dupIdx,
      duplicateNames: Array.from(dupLabelSet),
    }
  })()
  const hasDuplicatePlayers = duplicateIndices.size > 0

  const handleModeChange = (nextMode: GameConfig['mode']) => {
    setMode(nextMode)
    if (nextMode === 'match' && players.length < 2) {
      setPlayers((prev) => [
        ...prev,
        { name: `Player ${prev.length + 1}`, tracked: false },
      ])
    } else if (nextMode === 'practice' && players.length > 1) {
      setPlayers((prev) => [prev[0]])
    }
  }

  const handleAddPlayer = () => {
    if (players.length >= 4) return
    setPlayers((prev) => [
      ...prev,
      { name: `Player ${prev.length + 1}`, tracked: false },
    ])
  }

  const handleRemovePlayer = (idx: number) => {
    const minPlayers = mode === 'match' ? 2 : 1
    if (players.length <= minPlayers) return
    setPlayers((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleToggleSlotTracked = (idx: number, tracked: boolean) => {
    setPlayers((prev) =>
      prev.map((slot, i) => {
        if (i !== idx) return slot
        if (tracked) {
          // Pick a saved user not yet used by other tracked slots, or fallback to savedUsers[0]
          const usedNames = new Set(
            prev
              .filter((s, si) => si !== idx && s.tracked)
              .map((s) => s.name.toLowerCase()),
          )
          const available =
            savedUsers.find((u) => !usedNames.has(u.name.toLowerCase())) ??
            savedUsers[0]
          return {
            name: available ? available.name : slot.name,
            tracked: true,
          }
        }
        return { name: `Player ${idx + 1}`, tracked: false }
      }),
    )
  }

  const handleChangeSlotName = (idx: number, value: string) => {
    setPlayers((prev) =>
      prev.map((slot, i) => (i === idx ? { ...slot, name: value } : slot)),
    )
  }

  const handleLaunchGame = () => {
    if (hasDuplicatePlayers) return
    saveLastLobbyPlayers(effectiveSlots)
    onStartGame(previewConfig)
  }

  return (
    <div className="space-y-5">
      {/* Mode Selector Hero Cards (React Bits SpotlightCard + Active BorderBeam) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <SpotlightCard
          spotlightColor="rgba(34, 211, 238, 0.24)"
          activeBeam={mode === '01'}
          beamFrom="#22d3ee"
          beamTo="#3b82f6"
          className={`rb-glass-panel rounded-2xl border transition-all duration-300 ${
            mode === '01'
              ? 'border-cyan-400/50 bg-gradient-to-br from-cyan-500/20 via-sky-500/10 to-[#0a0d18]/90 shadow-[0_12px_36px_rgba(34,211,238,0.18)] -translate-y-0.5'
              : 'border-white/[0.08] hover:border-white/[0.18] hover:-translate-y-0.5'
          }`}
        >
          <button
            type="button"
            onClick={() => handleModeChange('01')}
            className="w-full h-full p-4 sm:p-5 text-left flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-1">
                <div className="h-9 w-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.2)]">
                  <Target className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-cyan-400/25 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-200 font-mono">
                  301 / 501 / 701
                </span>
              </div>
              <h2 className="mt-3 text-lg sm:text-xl font-black tracking-tight text-white">
                01 GAME
              </h2>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                經典減分賽，含結鏢建議與爆分還原
              </p>
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor="rgba(56, 189, 248, 0.24)"
          activeBeam={mode === 'cricket'}
          beamFrom="#38bdf8"
          beamTo="#6366f1"
          className={`rb-glass-panel rounded-2xl border transition-all duration-300 ${
            mode === 'cricket'
              ? 'border-sky-400/50 bg-gradient-to-br from-sky-500/20 via-indigo-500/10 to-[#0a0d18]/90 shadow-[0_12px_36px_rgba(56,189,248,0.18)] -translate-y-0.5'
              : 'border-white/[0.08] hover:border-white/[0.18] hover:-translate-y-0.5'
          }`}
        >
          <button
            type="button"
            onClick={() => handleModeChange('cricket')}
            className="w-full h-full p-4 sm:p-5 text-left flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-1">
                <div className="h-9 w-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.2)]">
                  <Crosshair className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-sky-400/25 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200 font-mono">
                  20–15 & BULL
                </span>
              </div>
              <h2 className="mt-3 text-lg sm:text-xl font-black tracking-tight text-white">
                CRICKET
              </h2>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                標準米老鼠、Cut-Throat 割喉與 MPR
              </p>
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor="rgba(251, 191, 36, 0.24)"
          activeBeam={mode === 'match'}
          beamFrom="#fbbf24"
          beamTo="#f43f5e"
          className={`rb-glass-panel rounded-2xl border transition-all duration-300 ${
            mode === 'match'
              ? 'border-amber-400/50 bg-gradient-to-br from-amber-500/20 via-rose-500/10 to-[#0a0d18]/90 shadow-[0_12px_36px_rgba(251,191,36,0.18)] -translate-y-0.5'
              : 'border-white/[0.08] hover:border-white/[0.18] hover:-translate-y-0.5'
          }`}
        >
          <button
            type="button"
            onClick={() => handleModeChange('match')}
            className="w-full h-full p-4 sm:p-5 text-left flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-1">
                <div className="h-9 w-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.2)]">
                  <Swords className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-amber-400/25 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 font-mono">
                  3 / 5 LEGS
                </span>
              </div>
              <h2 className="mt-3 text-lg sm:text-xl font-black tracking-tight text-white">
                MATCH 賽制
              </h2>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                BO3 / BO5 與 DARTSLIVE Medley 混合賽
              </p>
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor="rgba(52, 211, 153, 0.24)"
          activeBeam={mode === 'practice'}
          beamFrom="#34d399"
          beamTo="#06b6d4"
          className={`rb-glass-panel rounded-2xl border transition-all duration-300 ${
            mode === 'practice'
              ? 'border-emerald-400/50 bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-[#0a0d18]/90 shadow-[0_12px_36px_rgba(52,211,153,0.18)] -translate-y-0.5'
              : 'border-white/[0.08] hover:border-white/[0.18] hover:-translate-y-0.5'
          }`}
        >
          <button
            type="button"
            onClick={() => handleModeChange('practice')}
            className="w-full h-full p-4 sm:p-5 text-left flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-1">
                <div className="h-9 w-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.2)]">
                  <Flame className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 font-mono">
                  5 種練習
                </span>
              </div>
              <h2 className="mt-3 text-lg sm:text-xl font-black tracking-tight text-white">
                PRACTICE
              </h2>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                Count-Up、Cricket Count-Up、Shoot Out、Half-It、繞靶
              </p>
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor="rgba(232, 121, 249, 0.26)"
          activeBeam={mode === 'party'}
          beamFrom="#e879f9"
          beamTo="#f43f5e"
          className={`col-span-2 sm:col-span-1 rb-glass-panel rounded-2xl border transition-all duration-300 ${
            mode === 'party'
              ? 'border-fuchsia-400/50 bg-gradient-to-br from-fuchsia-500/25 via-pink-500/10 to-[#0a0d18]/90 shadow-[0_12px_36px_rgba(232,121,249,0.22)] -translate-y-0.5'
              : 'border-white/[0.08] hover:border-white/[0.18] hover:-translate-y-0.5'
          }`}
        >
          <button
            type="button"
            onClick={() => handleModeChange('party')}
            className="w-full h-full p-4 sm:p-5 text-left flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-1">
                <div className="h-9 w-9 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/40 flex items-center justify-center text-fuchsia-300 shadow-[0_0_16px_rgba(232,121,249,0.22)]">
                  <PartyPopper className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-fuchsia-400/25 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200 font-mono">
                  4 種派對
                </span>
              </div>
              <h2 className="mt-3 text-lg sm:text-xl font-black tracking-tight text-white">
                PARTY 派對
              </h2>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                海盜船、射磚塊、搶地盤、爆彈傳遞趣味對戰
              </p>
            </div>
          </button>
        </SpotlightCard>
      </div>

      {/* Settings & Players Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Game Rules */}
        <SpotlightCard
          spotlightColor="rgba(34, 211, 238, 0.12)"
          className="lg:col-span-7 rb-glass-panel rounded-3xl border border-white/[0.09] p-5 sm:p-6 shadow-[0_16px_50px_rgba(0,0,0,0.45)]"
        >
          <div className="space-y-5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.07]">
            <h3 className="text-sm font-black uppercase tracking-[0.12em]">
              <ShinyText>
                {mode === 'practice'
                  ? '選擇練習項目'
                  : mode === 'party'
                    ? '選擇派對趣味遊戲（不影響正式 Rating）'
                    : '遊戲規則設定'}
              </ShinyText>
            </h3>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300">
              {mode === '01'
                ? `${zeroOneStart}`
                : mode === 'cricket'
                  ? cricketVariant.toUpperCase()
                  : mode === 'match'
                    ? `BO${matchLength}`
                    : mode.toUpperCase()}
            </span>
          </div>

          {/* Party Modes Selector */}
          {mode === 'party' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PARTY_MODES.map((pm) => {
                  const selected = partyMode === pm.id
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPartyMode(pm.id)}
                      className={`rounded-2xl border-2 p-4 text-left transition ${
                        selected
                          ? 'border-fuchsia-400 bg-fuchsia-500/15 shadow-lg shadow-fuchsia-500/15'
                          : 'border-slate-800 bg-slate-950/75 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl leading-none">
                            {pm.emoji}
                          </span>
                          <div>
                            <div className="text-sm font-black text-white leading-tight">
                              {pm.title}
                            </div>
                            <div className="text-[10px] font-mono font-bold text-fuchsia-300/80">
                              {pm.enTitle}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md bg-fuchsia-500/15 border border-fuchsia-500/30 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-200">
                          {pm.tag}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-slate-300/90 leading-relaxed">
                        {pm.desc}
                      </p>
                    </button>
                  )
                })}
              </div>
              <div className="rounded-xl border border-fuchsia-500/25 bg-fuchsia-500/5 px-3.5 py-2.5 text-xs text-fuchsia-200/90">
                🎉 派對模式支援 1~4 人同樂，遊玩成績不會混入正式 01 / Cricket Rating，安心和朋友開玩！
              </div>
            </div>
          )}

          {/* Practice Modes Selector */}
          {mode === 'practice' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PRACTICE_MODES.map((pm) => {
                  const selected = practiceMode === pm.id
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPracticeMode(pm.id)}
                      className={`rounded-xl border-2 p-3.5 text-left transition ${
                        selected
                          ? 'border-emerald-400 bg-emerald-500/15 shadow shadow-emerald-500/15'
                          : 'border-slate-800 bg-slate-950/75 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-black text-white">
                          {pm.title}
                        </span>
                        <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          {pm.tag}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                        {pm.desc}
                      </p>
                    </button>
                  )
                })}
              </div>

              {(practiceMode === 'count_up' ||
                practiceMode === 'shoot_out' ||
                practiceMode === 'half_it') && (
                <div>
                  <div className="text-xs font-semibold text-slate-400 mb-1.5">
                    紅心計分（Bull）
                  </div>
                  <div className="grid grid-cols-2 gap-2 max-w-sm">
                    <button
                      type="button"
                      onClick={() => setFatBull(true)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                        fatBull
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      Fat Bull (50/50)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFatBull(false)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                        !fatBull
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      Separate (25/50)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Match specific options */}
          {mode === 'match' && (
            <div className="space-y-4 pb-4 border-b border-slate-800">
              <div>
                <div className="text-xs font-semibold text-slate-400 mb-2">
                  賽制局數（Match Length）
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {([3, 5] as MatchLength[]).map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => {
                        setMatchLength(len)
                        setCustomLegPlan(null)
                      }}
                      className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
                        matchLength === len
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                      }`}
                    >
                      {len} Legs Match（{len === 3 ? '三戰兩勝' : '五戰三勝'}）
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-400 mb-2">
                  快速預設組合（Format）
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'medley', label: 'Medley 混合' },
                      { id: '01_only', label: '純 01 賽' },
                      { id: 'cricket_only', label: '純 Cricket' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setMatchFormat(opt.id)
                        setCustomLegPlan(null)
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        !isCustomLegPlan && matchFormat === opt.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Interactive Customizable Leg Order Preview */}
              <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-300">
                      局數順序預覽（每局輪流先攻 • 點擊可客製化每局項目）
                    </span>
                    {isCustomLegPlan && (
                      <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-black text-amber-300">
                        自訂賽程
                      </span>
                    )}
                  </div>
                  {isCustomLegPlan && (
                    <button
                      type="button"
                      onClick={() => setCustomLegPlan(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-300 hover:text-white transition"
                    >
                      <RotateCcw className="h-3 w-3" />
                      恢復預設
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {legPreview.map((leg, idx) => {
                    const cls =
                      leg.gameType === '01'
                        ? 'border-cyan-500/45 bg-cyan-500/10 text-cyan-200 hover:border-cyan-400'
                        : leg.gameType === 'cricket'
                          ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400'
                          : 'border-amber-400/55 bg-amber-500/15 text-amber-200 hover:border-amber-300'

                    return (
                      <button
                        key={leg.legNumber}
                        type="button"
                        onClick={() => handleCycleLegGame(idx)}
                        className={`group rounded-xl border px-2.5 py-2 text-left transition active:scale-95 ${cls}`}
                        title="點擊切換此局項目（01 / CRICKET / CHOICE 自選）"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                          <span>LEG {leg.legNumber}</span>
                          <RefreshCw className="h-3 w-3 opacity-60 group-hover:opacity-100 group-hover:rotate-90 transition" />
                        </div>
                        <div className="mt-0.5 text-sm font-black font-mono tracking-tight">
                          {leg.gameType === '01'
                            ? zeroOneStart
                            : leg.gameType === 'cricket'
                              ? 'CRICKET'
                              : 'CHOICE'}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 01 Settings (shown for 01 mode, or Match plans containing 01 / choice) */}
          {(mode === '01' ||
            (mode === 'match' &&
              legPreview.some(
                (l) => l.gameType === '01' || l.gameType === 'choice',
              ))) && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-400 mb-2">
                  01 起始分數
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {ZERO_ONE_SCORES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setZeroOneStart(s)
                        if (s === 701 && zeroOneMaxRounds === 15) {
                          setZeroOneMaxRounds(20)
                        } else if (s !== 701 && zeroOneMaxRounds === 20) {
                          setZeroOneMaxRounds(15)
                        }
                      }}
                      className={`rounded-xl border py-2.5 text-lg font-black tracking-tight transition ${
                        zeroOneStart === s
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <div className="text-xs font-semibold text-slate-400 mb-1.5">
                    結鏢規則（Out Rule）
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['open', 'double', 'master'] as InOutRule[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setOutRule(r)}
                        className={`rounded-lg border py-1.5 text-xs font-semibold capitalize transition ${
                          outRule === r
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-400 mb-1.5">
                    起鏢規則（In Rule）
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['open', 'double', 'master'] as InOutRule[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setInRule(r)}
                        className={`rounded-lg border py-1.5 text-xs font-semibold capitalize transition ${
                          inRule === r
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <div className="text-xs font-semibold text-slate-400 mb-1.5">
                    紅心計分（Bull）
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFatBull(true)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                        fatBull
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      Fat Bull (50/50)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFatBull(false)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                        !fatBull
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      Separate (25/50)
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-400 mb-1.5">
                    01 回合上限
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[15, 20, 0].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setZeroOneMaxRounds(r)}
                        className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                          zeroOneMaxRounds === r
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700 bg-slate-950 text-slate-400'
                        }`}
                      >
                        {r === 0 ? '無上限' : `${r} 輪`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Cricket Settings */}
          {(mode === 'cricket' ||
            (mode === 'match' &&
              legPreview.some(
                (l) => l.gameType === 'cricket' || l.gameType === 'choice',
              ))) && (
            <div
              className={`space-y-3.5 ${
                mode === 'match' ? 'pt-4 border-t border-slate-800' : ''
              }`}
            >
              <div>
                <div className="text-xs font-semibold text-slate-400 mb-1.5">
                  Cricket 玩法模式
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'standard', label: 'Standard 標準' },
                      { id: 'cutthroat', label: 'Cut-Throat 割喉' },
                      { id: 'noscore', label: 'No Score 練習' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCricketVariant(opt.id)}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                        cricketVariant === opt.id
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-400 mb-1.5">
                  Cricket 回合上限
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[20, 15, 0].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setCricketMaxRounds(r)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                        cricketMaxRounds === r
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      {r === 0 ? '無上限' : `${r} 輪`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          </div>
        </SpotlightCard>

        {/* Right: Players & Start */}
        <SpotlightCard
          spotlightColor="rgba(168, 85, 247, 0.14)"
          className="lg:col-span-5 rb-glass-panel rounded-3xl border border-white/[0.09] p-5 sm:p-6 shadow-[0_16px_50px_rgba(0,0,0,0.45)]"
        >
          <div className="h-full flex flex-col justify-between gap-5">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  玩家設定 ({effectiveSlots.length} / 4)
                </h3>
              </div>
              {effectiveSlots.length < 4 && (
                <button
                  type="button"
                  onClick={handleAddPlayer}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新增玩家
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {effectiveSlots.map((slot, idx) => {
                const badgeColors = [
                  'bg-cyan-500 text-slate-950',
                  'bg-rose-500 text-white',
                  'bg-emerald-500 text-slate-950',
                  'bg-amber-400 text-slate-950',
                ]
                const canRemove =
                  effectiveSlots.length > (mode === 'match' ? 2 : 1)
                const matchedProfile = slot.tracked
                  ? findUserProfileByName(savedUsers, slot.name)
                  : undefined
                const hasCustomSound = Boolean(
                  matchedProfile?.soundConfig?.preset ||
                    (matchedProfile?.soundConfig?.customClips &&
                      Object.keys(matchedProfile.soundConfig.customClips)
                        .length > 0),
                )
                const isDuplicate = duplicateIndices.has(idx)
                const otherSlotNamesLower = new Set(
                  previewConfig.players
                    .filter((_, si) => si !== idx)
                    .map((n) => n.trim().toLowerCase()),
                )
                const hasUnusedSavedUser = savedUsers.some(
                  (u) => !otherSlotNamesLower.has(u.name.toLowerCase()),
                )
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-2.5 space-y-2 transition ${
                      isDuplicate
                        ? 'border-rose-500/80 bg-rose-500/10'
                        : slot.tracked
                          ? 'border-cyan-500/45 bg-cyan-500/5'
                          : 'border-slate-800 bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {matchedProfile?.avatarDataUrl ? (
                        <div className="relative shrink-0">
                          <PlayerAvatar
                            name={matchedProfile.name}
                            avatarDataUrl={matchedProfile.avatarDataUrl}
                            size="sm"
                            shape="rounded"
                            className="h-8 w-8"
                          />
                          <span
                            className={`absolute -bottom-1 -right-1 rounded px-1 text-[9px] font-black leading-tight ${badgeColors[idx % badgeColors.length]}`}
                          >
                            {idx + 1}
                          </span>
                        </div>
                      ) : (
                        <span
                          className={`h-8 w-8 shrink-0 rounded-lg font-black text-xs flex items-center justify-center ${badgeColors[idx % badgeColors.length]}`}
                        >
                          P{idx + 1}
                        </span>
                      )}

                      {/* Tracked (Saved User) vs Tmp (Unrecorded) toggle */}
                      <div className="inline-flex rounded-lg bg-slate-950 p-0.5 border border-slate-800 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleSlotTracked(idx, true)}
                          disabled={
                            savedUsers.length === 0 ||
                            (!slot.tracked && !hasUnusedSavedUser)
                          }
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition disabled:opacity-35 ${
                            slot.tracked
                              ? 'bg-cyan-500 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                          title={
                            savedUsers.length === 0
                              ? '請先到「玩家數據」建立記錄玩家'
                              : !slot.tracked && !hasUnusedSavedUser
                                ? '所有已儲存玩家皆已加入本局，請改用「暫時」或新增其他玩家'
                                : '記錄此玩家的每日練鏢數據與 Rating'
                          }
                        >
                          <UserCheck className="h-3 w-3" />
                          記錄
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSlotTracked(idx, false)}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition ${
                            !slot.tracked
                              ? 'bg-slate-700 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                          title="暫時玩家（不記錄每日數據與 Rating）"
                        >
                          <UserX className="h-3 w-3" />
                          暫時
                        </button>
                      </div>

                      {/* Name selector (dropdown for tracked user, text input for tmp user) */}
                      {slot.tracked && savedUsers.length > 0 ? (
                        <select
                          value={slot.name}
                          onChange={(e) =>
                            handleChangeSlotName(idx, e.target.value)
                          }
                          className={`flex-1 min-w-0 rounded-lg border bg-slate-950 px-2.5 py-1.5 text-sm font-bold focus:outline-none ${
                            isDuplicate
                              ? 'border-rose-500 text-rose-200'
                              : 'border-cyan-500/40 text-cyan-100 focus:border-cyan-400'
                          }`}
                        >
                          {!savedUsers.some((u) => u.name === slot.name) && (
                            <option value={slot.name}>{slot.name}</option>
                          )}
                          {savedUsers.map((u) => {
                            const takenByOther = otherSlotNamesLower.has(
                              u.name.toLowerCase(),
                            )
                            return (
                              <option
                                key={u.id}
                                value={u.name}
                                disabled={takenByOther}
                              >
                                {takenByOther ? `${u.name}（已選取）` : u.name}
                              </option>
                            )
                          })}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={slot.name}
                          onChange={(e) =>
                            handleChangeSlotName(idx, e.target.value)
                          }
                          maxLength={16}
                          placeholder={`Player ${idx + 1} (暫時不紀錄)`}
                          className={`flex-1 min-w-0 rounded-lg border bg-slate-950 px-2.5 py-1.5 text-sm font-semibold text-white focus:outline-none ${
                            isDuplicate
                              ? 'border-rose-500 text-rose-100'
                              : 'border-slate-700 focus:border-cyan-400'
                          }`}
                        />
                      )}

                      {hasCustomSound && (
                        <span
                          className="shrink-0 inline-flex items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15 p-1.5 text-amber-300"
                          title="此玩家已設定專屬對戰音效"
                        >
                          <Music2 className="h-3.5 w-3.5" />
                        </span>
                      )}

                      {canRemove && (
                        <button
                          type="button"
                          onClick={() => handleRemovePlayer(idx)}
                          className="rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-slate-500 hover:text-rose-400 transition shrink-0"
                          title="移除玩家"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Clean link to Player Data tab for managing tracked users */}
            <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-400">
                {savedUsers.length === 0
                  ? '尚未建立記錄玩家，目前為暫時模式'
                  : '新增、改名或刪除記錄玩家請至玩家數據頁'}
              </span>
              <button
                type="button"
                onClick={onManageUsers}
                className="shrink-0 font-bold text-cyan-300 hover:text-cyan-200 underline underline-offset-4 transition"
              >
                管理玩家 →
              </button>
            </div>
          </div>

            {hasDuplicatePlayers && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                <span>
                  偵測到重複玩家（{duplicateNames.join('、')}
                  ）：同一場比賽不能有重複的使用者，請更換其他玩家或切換為「暫時」並修改名稱。
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLaunchGame}
              disabled={hasDuplicatePlayers}
              className="rb-cta-shimmer relative overflow-hidden w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-400 px-6 py-4 text-base sm:text-lg font-black tracking-wide text-slate-950 shadow-[0_0_34px_rgba(34,211,238,0.34)] ring-1 ring-white/30 hover:brightness-110 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:brightness-100 transition-all"
            >
              <Play className="h-5 w-5 fill-current" />
              開始遊戲 •{' '}
              {mode === '01'
                ? `${zeroOneStart}`
                : mode === 'cricket'
                  ? 'CRICKET'
                  : mode === 'practice'
                    ? getPracticeModeTitle(practiceMode)
                    : mode === 'party'
                      ? getPartyModeChineseName(partyMode)
                      : `${matchLength} LEGS MATCH`}
            </button>
          </div>
        </SpotlightCard>
      </div>
    </div>
  )
}
