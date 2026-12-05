import {
  Crosshair,
  Flame,
  Play,
  Plus,
  Swords,
  Target,
  Trash2,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { buildLegPlan } from '../game/matchEngine'
import { getPracticeModeTitle } from '../game/practiceEngine'
import type {
  CricketVariant,
  GameConfig,
  InOutRule,
  MatchFormat,
  MatchLength,
  PracticeMode,
  ZeroOneStartScore,
} from '../game/types'
import type { UserProfile } from '../storage/userRecords'

interface GameLobbyProps {
  defaultFatBull: boolean
  savedUsers: UserProfile[]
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

export function GameLobby({
  defaultFatBull,
  savedUsers,
  onStartGame,
}: GameLobbyProps) {
  const [mode, setMode] = useState<GameConfig['mode']>('01')
  const [players, setPlayers] = useState<string[]>(() => {
    const first = savedUsers[0]?.name ?? 'Player 1'
    const second = savedUsers[1]?.name ?? 'Player 2'
    return [first, second]
  })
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
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('count_up')

  const effectivePlayers =
    mode === 'match' && players.length < 2
      ? [...players, 'Player 2']
      : players

  const previewConfig: GameConfig = {
    mode,
    players: effectivePlayers.map(
      (name, i) => name.trim() || `Player ${i + 1}`,
    ),
    zeroOneStart,
    inRule,
    outRule,
    fatBull,
    zeroOneMaxRounds,
    cricketVariant,
    cricketMaxRounds,
    matchLength,
    matchFormat,
    practiceMode,
  }

  const legPreview = buildLegPlan(previewConfig)

  const handleModeChange = (nextMode: GameConfig['mode']) => {
    setMode(nextMode)
    if (nextMode === 'match' && players.length < 2) {
      setPlayers((prev) => [...prev, `Player ${prev.length + 1}`])
    } else if (nextMode === 'practice' && players.length > 1) {
      // Practice defaults neatly to solo (user can still click + 新增玩家 for multiplayer practice!)
      setPlayers((prev) => [prev[0]])
    }
  }

  const handleAddPlayer = () => {
    if (players.length >= 4) return
    setPlayers((prev) => [...prev, `Player ${prev.length + 1}`])
  }

  const handleRemovePlayer = (idx: number) => {
    const minPlayers = mode === 'match' ? 2 : 1
    if (players.length <= minPlayers) return
    setPlayers((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleRenamePlayer = (idx: number, value: string) => {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? value : p)))
  }

  return (
    <div className="space-y-5">
      {/* Mode Selector Hero Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => handleModeChange('01')}
          className={`rounded-2xl border-2 p-4 sm:p-5 text-left transition ${
            mode === '01'
              ? 'border-cyan-400 bg-gradient-to-br from-cyan-500/20 via-blue-600/15 to-slate-900 shadow-lg shadow-cyan-500/15'
              : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="h-9 w-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <Target className="h-5 w-5" />
            </div>
            <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
              301 / 501 / 701
            </span>
          </div>
          <h2 className="mt-3 text-lg sm:text-xl font-black tracking-tight text-white">
            01 GAME
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            經典減分賽，含結鏢建議與爆分還原
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleModeChange('cricket')}
          className={`rounded-2xl border-2 p-4 sm:p-5 text-left transition ${
            mode === 'cricket'
              ? 'border-sky-400 bg-gradient-to-br from-sky-500/20 via-blue-600/15 to-slate-900 shadow-lg shadow-sky-500/15'
              : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="h-9 w-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
              <Crosshair className="h-5 w-5" />
            </div>
            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">
              20–15 & BULL
            </span>
          </div>
          <h2 className="mt-3 text-lg sm:text-xl font-black tracking-tight text-white">
            CRICKET
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            標準米老鼠、Cut-Throat 割喉與 MPR
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleModeChange('match')}
          className={`rounded-2xl border-2 p-4 sm:p-5 text-left transition ${
            mode === 'match'
              ? 'border-amber-400 bg-gradient-to-br from-amber-500/20 via-rose-600/15 to-slate-900 shadow-lg shadow-amber-500/15'
              : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="h-9 w-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <Swords className="h-5 w-5" />
            </div>
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              3 / 5 LEGS
            </span>
          </div>
          <h2 className="mt-3 text-lg sm:text-xl font-black tracking-tight text-white">
            MATCH 賽制
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            BO3 / BO5 與 DARTSLIVE Medley 混合賽
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleModeChange('practice')}
          className={`rounded-2xl border-2 p-4 sm:p-5 text-left transition ${
            mode === 'practice'
              ? 'border-emerald-400 bg-gradient-to-br from-emerald-500/20 via-teal-600/15 to-slate-900 shadow-lg shadow-emerald-500/15'
              : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Flame className="h-5 w-5" />
            </div>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              5 種練習
            </span>
          </div>
          <h2 className="mt-3 text-lg sm:text-xl font-black tracking-tight text-white">
            PRACTICE
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Count-Up、Cricket Count-Up、Shoot Out、Half-It、繞靶
          </p>
        </button>
      </div>

      {/* Settings & Players Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Game Rules */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-5">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            {mode === 'practice' ? '選擇練習項目' : '遊戲規則設定'}
          </h3>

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
                      onClick={() => setMatchLength(len)}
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
                  對戰組合（Format）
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
                      onClick={() => setMatchFormat(opt.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        matchFormat === opt.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Visual Leg Order Preview */}
              <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3">
                <div className="text-[11px] font-semibold text-slate-400 mb-2">
                  局數順序預覽（每局輪流先攻）
                </div>
                <div className="flex flex-wrap gap-2">
                  {legPreview.map((leg) => (
                    <span
                      key={leg.legNumber}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-mono text-slate-200"
                    >
                      L{leg.legNumber}:{' '}
                      <strong
                        className={
                          leg.gameType === '01'
                            ? 'text-cyan-300'
                            : leg.gameType === 'cricket'
                              ? 'text-emerald-300'
                              : 'text-amber-300'
                        }
                      >
                        {leg.gameType === '01'
                          ? zeroOneStart
                          : leg.gameType === 'cricket'
                            ? 'CRICKET'
                            : 'CHOICE'}
                      </strong>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 01 Settings (shown for 01 mode, or Match modes that include 01) */}
          {(mode === '01' ||
            (mode === 'match' && matchFormat !== 'cricket_only')) && (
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
            (mode === 'match' && matchFormat !== '01_only')) && (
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
        </section>

        {/* Right: Players & Start */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between gap-5">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  玩家設定 ({effectivePlayers.length} / 4)
                </h3>
              </div>
              {effectivePlayers.length < 4 && (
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
              {effectivePlayers.map((name, idx) => {
                const badgeColors = [
                  'bg-cyan-500 text-slate-950',
                  'bg-rose-500 text-white',
                  'bg-emerald-500 text-slate-950',
                  'bg-amber-400 text-slate-950',
                ]
                const canRemove =
                  effectivePlayers.length > (mode === 'match' ? 2 : 1)
                return (
                  <div key={idx} className="flex items-center gap-2">
                    <span
                      className={`h-8 w-8 shrink-0 rounded-lg font-black text-xs flex items-center justify-center ${badgeColors[idx % badgeColors.length]}`}
                    >
                      P{idx + 1}
                    </span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => handleRenamePlayer(idx, e.target.value)}
                      maxLength={16}
                      placeholder={`Player ${idx + 1}`}
                      className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white focus:border-cyan-400 focus:outline-none"
                    />
                    {canRemove && (
                      <button
                        type="button"
                        onClick={() => handleRemovePlayer(idx)}
                        className="rounded-lg border border-slate-800 bg-slate-950 p-2 text-slate-500 hover:text-rose-400 transition"
                        title="移除玩家"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Quick-pick saved user profiles */}
            {savedUsers.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80">
                <div className="text-[11px] text-slate-400 mb-1.5">
                  快速帶入已儲存玩家（點擊填入 P1 / 空白欄，對戰完會自動記錄每日數據）：
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {savedUsers.map((u) => {
                    const alreadyIn = effectivePlayers.some(
                      (p) => p.trim().toLowerCase() === u.name.toLowerCase(),
                    )
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          if (alreadyIn) return
                          setPlayers((prev) => {
                            const defaultSlot = prev.findIndex((p) =>
                              /^Player \d+$/i.test(p.trim()),
                            )
                            if (defaultSlot >= 0) {
                              return prev.map((p, i) =>
                                i === defaultSlot ? u.name : p,
                              )
                            }
                            if (prev.length < 4) return [...prev, u.name]
                            return [u.name, ...prev.slice(1)]
                          })
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          alreadyIn
                            ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-cyan-400 hover:text-white'
                        }`}
                      >
                        {alreadyIn ? `✓ ${u.name}` : `+ ${u.name}`}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onStartGame(previewConfig)}
            className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 px-6 py-4 text-base sm:text-lg font-black tracking-wide text-slate-950 shadow-xl shadow-cyan-500/25 hover:brightness-110 active:scale-[0.99] transition"
          >
            <Play className="h-5 w-5 fill-current" />
            開始遊戲 •{' '}
            {mode === '01'
              ? `${zeroOneStart}`
              : mode === 'cricket'
                ? 'CRICKET'
                : mode === 'practice'
                  ? getPracticeModeTitle(practiceMode)
                  : `${matchLength} LEGS MATCH`}
          </button>
        </section>
      </div>
    </div>
  )
}
