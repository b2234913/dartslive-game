import { ChevronLeft, Crown, Trophy, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { AwardId } from '../game/awards'
import {
  calculateCricketRating,
  calculateZeroOneRating,
  getFlightFromRating,
  splitRatingDisplay,
} from '../game/rating'
import type {
  LegDetailSnapshot,
  LegPlayerSummary,
  RatingStatsMode,
  SessionRecord,
} from '../storage/userRecords'

interface SessionDetailModalProps {
  /** Either pass a saved SessionRecord (from DailyRecordsView) ... */
  record?: SessionRecord | null
  /** ... or a live LegDetailSnapshot (from GamePlayView post-leg summary) */
  liveSnapshot?: LegDetailSnapshot | null
  focusPlayerName?: string
  timestamp?: number
  defaultStatsMode: RatingStatsMode
  onClose: () => void
}

const AWARD_BADGE_LABELS: Record<AwardId, string> = {
  LOW_TON: 'LOW TON',
  HIGH_TON: 'HIGH TON',
  HAT_TRICK: 'HAT TRICK',
  TON_80: 'TON 80',
  THREE_IN_A_BED: '3 IN A BED',
  WHITE_HORSE: 'WHITE HORSE',
  THREE_IN_THE_BLACK: 'BLACK',
  DOUBLE_BULL: 'D-BULL',
  ONE_BULL: 'NICE ONE',
}

const PLAYER_LINE_COLORS = ['#ef4444', '#818cf8', '#10b981', '#f59e0b']

function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function buildFallbackSnapshotFromRecord(
  record: SessionRecord,
): LegDetailSnapshot {
  const is01 =
    record.kind === '301' || record.kind === '501' || record.kind === '701'
  const isCricket = record.kind === 'cricket'
  const startScore = is01 ? Number(record.kind) : record.kind === 'half_it' ? 40 : 0
  const ppr80 = record.ppr80 ?? record.ppr
  const mpr80 = record.mpr80 ?? record.mpr

  const rating80 = is01
    ? ppr80 !== undefined && record.dartsThrown > 0
      ? calculateZeroOneRating(ppr80, '80')
      : null
    : isCricket || record.kind === 'cricket_count_up'
      ? mpr80 !== undefined && record.dartsThrown > 0
        ? calculateCricketRating(mpr80, '80')
        : null
      : null

  const rating100 = is01
    ? record.ppr !== undefined && record.dartsThrown > 0
      ? calculateZeroOneRating(record.ppr, '100')
      : null
    : isCricket || record.kind === 'cricket_count_up'
      ? record.mpr !== undefined && record.dartsThrown > 0
        ? calculateCricketRating(record.mpr, '100')
        : null
      : null

  return {
    gameTitle:
      is01
        ? record.kind
        : isCricket
          ? 'CRICKET'
          : record.kind.toUpperCase().replace(/_/g, ' '),
    kind: is01 ? '01' : isCricket ? 'cricket' : 'practice',
    startScore,
    maxRounds: 0,
    participants: [
      {
        name: record.userName,
        rank: 1,
        won: record.won ?? true,
        finalScore: is01
          ? Math.max(0, startScore - record.pointsScored)
          : record.pointsScored,
        dartsThrown: record.dartsThrown,
        ppd: record.ppd,
        ppr: record.ppr,
        mpr: record.mpr,
        ppd80: record.ppd80,
        ppr80: record.ppr80,
        mpr80: record.mpr80,
        rating80,
        rating100,
        sBullCount: record.sBullCount ?? 0,
        dBullCount: record.dBullCount ?? 0,
        tripleCount: record.tripleCount,
        awards: record.awards,
        rounds: [],
      },
    ],
  }
}

/**
 * Responsive SVG multi-player score / round-points chart modeled after official DARTSLIVE Data view.
 */
function GameProgressChart({
  snapshot,
  chartTab,
  focusedName,
}: {
  snapshot: LegDetailSnapshot
  chartTab: 'score' | 'round'
  focusedName: string
}) {
  const maxRound = Math.max(
    1,
    ...snapshot.participants.map((p) =>
      p.rounds.reduce((m, r) => Math.max(m, r.round), 0),
    ),
  )

  const is01 = snapshot.kind === '01'
  const isCricket = snapshot.kind === 'cricket'

  // Build ordered participant list with focused player first (red line)
  const ordered = useMemo(() => {
    const idx = snapshot.participants.findIndex(
      (p) => p.name.toLowerCase() === focusedName.toLowerCase(),
    )
    if (idx <= 0) return snapshot.participants
    return [
      snapshot.participants[idx],
      ...snapshot.participants.filter((_, i) => i !== idx),
    ]
  }, [snapshot.participants, focusedName])

  const series = ordered.map((p, idx) => {
    const pts: Array<{ round: number; val: number }> = []
    if (chartTab === 'score' && is01) {
      pts.push({ round: 0, val: snapshot.startScore ?? 501 })
    }
    for (const r of p.rounds) {
      const val =
        chartTab === 'score'
          ? r.scoreAfter
          : isCricket
            ? r.marksDelta
            : r.pointsDelta
      pts.push({ round: r.round, val })
    }
    return {
      name: p.name,
      color: PLAYER_LINE_COLORS[idx % PLAYER_LINE_COLORS.length],
      isFocused: idx === 0,
      pts,
    }
  })

  const allValues = series.flatMap((s) => s.pts.map((pt) => pt.val))
  const rawMax = Math.max(
    is01 && chartTab === 'score' ? (snapshot.startScore ?? 501) : 1,
    ...allValues,
  )
  const yMax =
    is01 && chartTab === 'score'
      ? (snapshot.startScore ?? 501)
      : isCricket && chartTab === 'round'
        ? Math.max(9, rawMax)
        : Math.max(20, Math.ceil(rawMax / 20) * 20)

  const W = 560
  const H = 190
  const padL = 44
  const padR = 16
  const padT = 16
  const padB = 26
  const plotW = W - padL - padR
  const plotH = H - padT - padB

  const minXRound = chartTab === 'score' && is01 ? 0 : 1
  const xSpan = Math.max(1, maxRound - minXRound)
  const xFor = (r: number) => padL + ((r - minXRound) / xSpan) * plotW
  const yFor = (v: number) => padT + (1 - Math.max(0, v) / yMax) * plotH

  const yTicks = [yMax, Math.round(yMax / 2), 0]
  const xRounds = Array.from({ length: maxRound }, (_, i) => i + 1)

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-44 sm:h-52 select-none"
        role="img"
        aria-label="單局得分折線圖"
      >
        {/* Horizontal reference gridlines & Y-axis labels */}
        {yTicks.map((tick, idx) => {
          const y = yFor(tick)
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="rgba(255,255,255,0.1)"
                strokeDasharray={idx === 2 ? undefined : '3 4'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fill="#94a3b8"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {tick}
              </text>
            </g>
          )
        })}

        {/* Vertical round lines & bottom ticks */}
        {xRounds.map((r) => {
          const x = xFor(r)
          const showLabel =
            maxRound <= 10 || r === 1 || r === maxRound || r % 2 === 0
          return (
            <g key={r}>
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={H - padB}
                stroke="rgba(255,255,255,0.06)"
              />
              {showLabel && (
                <text
                  x={x}
                  y={H - 8}
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  R{r}
                </text>
              )}
            </g>
          )
        })}

        {/* Player lines (render opponents first, focused player on top) */}
        {[...series].reverse().map((s) => {
          if (s.pts.length === 0) return null
          const d = s.pts
            .map(
              (pt, idx) =>
                `${idx === 0 ? 'M' : 'L'} ${xFor(pt.round).toFixed(1)} ${yFor(pt.val).toFixed(1)}`,
            )
            .join(' ')
          return (
            <g key={s.name}>
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={s.isFocused ? 3.2 : 2.2}
                strokeOpacity={s.isFocused ? 1 : 0.72}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {s.pts.map((pt, i) => (
                <circle
                  key={i}
                  cx={xFor(pt.round)}
                  cy={yFor(pt.val)}
                  r={s.isFocused ? 3.6 : 2.6}
                  fill="#ffffff"
                  stroke={s.color}
                  strokeWidth={2}
                />
              ))}
            </g>
          )
        })}
      </svg>

      {/* Player Color Legend */}
      <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5 text-slate-300">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: s.color }}
            />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  )
}

export function SessionDetailModal({
  record = null,
  liveSnapshot = null,
  focusPlayerName,
  timestamp,
  defaultStatsMode,
  onClose,
}: SessionDetailModalProps) {
  const snapshot = useMemo<LegDetailSnapshot | null>(() => {
    if (liveSnapshot) return liveSnapshot
    if (record) return record.legDetail ?? buildFallbackSnapshotFromRecord(record)
    return null
  }, [liveSnapshot, record])

  const initialPlayer =
    focusPlayerName ??
    record?.userName ??
    snapshot?.participants[0]?.name ??
    ''

  const [statsMode, setStatsMode] = useState<RatingStatsMode>(defaultStatsMode)
  const [selectedPlayerName, setSelectedPlayerName] =
    useState<string>(initialPlayer)
  const [chartTab, setChartTab] = useState<'score' | 'round'>('score')

  if (!snapshot) return null

  const activeParticipant: LegPlayerSummary =
    snapshot.participants.find(
      (p) => p.name.toLowerCase() === selectedPlayerName.toLowerCase(),
    ) ?? snapshot.participants[0]

  const is01 = snapshot.kind === '01'
  const isCricket = snapshot.kind === 'cricket'
  const isRatedMode =
    is01 ||
    isCricket ||
    (snapshot.kind === 'practice' && activeParticipant.mpr !== undefined)

  // Dynamically calculate single-leg rating from participant stats using the
  // official 80% or 100% conversion table (ensures even legacy saved records update cleanly)
  const displayRating = (() => {
    if (activeParticipant.dartsThrown <= 0) return null
    if (is01) {
      const ppr =
        statsMode === '80'
          ? (activeParticipant.ppr80 ?? activeParticipant.ppr)
          : activeParticipant.ppr
      return ppr !== undefined ? calculateZeroOneRating(ppr, statsMode) : null
    }
    if (isCricket || activeParticipant.mpr !== undefined) {
      const mpr =
        isCricket && statsMode === '80'
          ? (activeParticipant.mpr80 ?? activeParticipant.mpr)
          : activeParticipant.mpr
      return mpr !== undefined ? calculateCricketRating(mpr, statsMode) : null
    }
    return null
  })()
  const ratingSplit =
    displayRating !== null ? splitRatingDisplay(displayRating) : null
  const flight =
    displayRating !== null ? getFlightFromRating(displayRating) : null

  const primaryStat = (() => {
    if (is01) {
      const ppr =
        statsMode === '80'
          ? (activeParticipant.ppr80 ?? activeParticipant.ppr ?? 0)
          : (activeParticipant.ppr ?? 0)
      const ppd =
        statsMode === '80'
          ? (activeParticipant.ppd80 ?? activeParticipant.ppd ?? ppr / 3)
          : (activeParticipant.ppd ?? ppr / 3)
      if (statsMode === '100') {
        return {
          label: 'PPD (100% STATS)',
          value: ppd.toFixed(2),
          subLabel: `PPR ${ppr.toFixed(2)}`,
        }
      }
      return {
        label: 'PPR (80% STATS)',
        value: ppr.toFixed(2),
        subLabel: `PPD ${ppd.toFixed(2)}`,
      }
    }
    if (isCricket || activeParticipant.mpr !== undefined) {
      const mpr =
        isCricket && statsMode === '80'
          ? (activeParticipant.mpr80 ?? activeParticipant.mpr ?? 0)
          : (activeParticipant.mpr ?? 0)
      return {
        label: 'MPR (Marks / Round)',
        value: mpr.toFixed(2),
        subLabel: `${activeParticipant.dartsThrown} 鏢`,
      }
    }
    return {
      label: 'FINAL SCORE',
      value: String(activeParticipant.finalScore),
      subLabel:
        activeParticipant.ppr !== undefined
          ? `3-DART AVG ${activeParticipant.ppr.toFixed(1)}`
          : `${activeParticipant.dartsThrown} 鏢`,
    }
  })()

  const winners = snapshot.participants.filter((p) => p.won)
  const others = snapshot.participants.filter((p) => !p.won)
  const maxRoundCount = Math.max(
    0,
    ...snapshot.participants.map((p) => p.rounds.length),
  )
  const roundNumbers = Array.from(
    {
      length: Math.max(
        maxRoundCount,
        ...snapshot.participants.flatMap((p) => p.rounds.map((r) => r.round)),
      ),
    },
    (_, i) => i + 1,
  )

  const orderedForTable = [
    activeParticipant,
    ...snapshot.participants.filter((p) => p.name !== activeParticipant.name),
  ]

  // Count awards for active participant
  const awardSummaryRows = (() => {
    const rows: Array<{ label: string; value: number }> = [
      { label: 'S-BULL', value: activeParticipant.sBullCount },
      { label: 'D-BULL', value: activeParticipant.dBullCount },
      { label: 'TRIPLE', value: activeParticipant.tripleCount },
    ]
    const counts = new Map<AwardId, number>()
    for (const id of activeParticipant.awards) {
      counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    for (const [id, cnt] of counts.entries()) {
      rows.push({ label: AWARD_BADGE_LABELS[id] ?? id, value: cnt })
    }
    return rows
  })()

  const displayTime = timestamp ?? record?.timestamp

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="dl-panel w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-white/15 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar (Official DARTSLIVE Game Detail Header) */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-white/10 bg-[#08090d] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full border border-white/15 bg-white/[0.06] flex items-center justify-center text-slate-200 hover:bg-white/15 transition"
            aria-label="返回"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="text-center min-w-0">
            <div className="text-lg sm:text-xl font-black italic tracking-wide text-white truncate">
              {snapshot.gameTitle}
              {snapshot.outRule ? ` • ${snapshot.outRule.toUpperCase()} OUT` : ''}
            </div>
            {displayTime && (
              <div className="text-[11px] font-mono text-slate-400">
                {formatDateTime(displayTime)}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full border border-white/15 bg-white/[0.06] flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/15 transition"
            aria-label="關閉視窗"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Detail Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* 80% STATS vs 100% STATS Toggle (for 01 & Cricket) */}
          {(is01 || isCricket) && (
            <div className="flex justify-center">
              <div className="inline-flex rounded-full bg-black/75 p-1 border border-white/12">
                <button
                  type="button"
                  onClick={() => setStatsMode('80')}
                  className={`rounded-full px-5 py-1.5 text-xs sm:text-sm font-black tracking-wide transition ${
                    statsMode === '80'
                      ? 'bg-red-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  80% STATS
                </button>
                <button
                  type="button"
                  onClick={() => setStatsMode('100')}
                  className={`rounded-full px-5 py-1.5 text-xs sm:text-sm font-black tracking-wide transition ${
                    statsMode === '100'
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  100% STATS
                </button>
              </div>
            </div>
          )}

          {/* WIN vs LOSE Matchup Header (matches Screenshot 2) */}
          {snapshot.participants.length >= 2 && (
            <div className="rounded-2xl border border-white/10 bg-black/55 px-4 py-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
              <div className="space-y-1">
                <div className="text-base sm:text-lg font-black tracking-wider text-amber-300">
                  WIN
                </div>
                {winners.map((p) => (
                  <div
                    key={p.name}
                    className="text-sm sm:text-base font-black text-white truncate"
                  >
                    {p.name}
                  </div>
                ))}
              </div>

              <div className="h-10 w-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-xs font-black italic text-slate-200">
                VS
              </div>

              <div className="space-y-1">
                <div className="text-base sm:text-lg font-black tracking-wider text-sky-400">
                  LOSE
                </div>
                {others.map((p) => (
                  <div
                    key={p.name}
                    className="text-sm sm:text-base font-semibold text-slate-300 truncate"
                  >
                    {p.name}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Multi-Player Inspector Switcher */}
          {snapshot.participants.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400">檢視玩家數據：</span>
              {snapshot.participants.map((p) => {
                const active = p.name === activeParticipant.name
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setSelectedPlayerName(p.name)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-black transition ${
                      active
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-white/12 bg-black/60 text-slate-300 hover:text-white'
                    }`}
                  >
                    {p.won && <Crown className="h-3.5 w-3.5 text-amber-300" />}
                    <span>{p.name}</span>
                  </button>
                )
              })}
            </div>
          )}

          {/* 「遊戲數據」Card (Single-Leg Rating + Flight Flag + Stats) */}
          <div className="space-y-2">
            <h4 className="text-sm font-black tracking-wider text-white">
              遊戲數據（{activeParticipant.name}）
            </h4>
            <div className="rounded-2xl border border-white/12 bg-gradient-to-b from-slate-800/55 to-slate-950/90 overflow-hidden divide-y divide-white/10">
              {isRatedMode && (
                <div className="px-5 py-4 flex items-center justify-between gap-4">
                  <span className="text-xs sm:text-sm font-black tracking-widest text-slate-300 uppercase">
                    RATING
                  </span>
                  <div className="flex items-center gap-4">
                    {ratingSplit ? (
                      <div className="font-mono font-black text-white leading-none flex items-baseline">
                        <span className="text-4xl sm:text-5xl">
                          {ratingSplit.whole}
                        </span>
                        <span className="text-xl sm:text-2xl text-slate-200">
                          .{ratingSplit.decimal}
                        </span>
                      </div>
                    ) : (
                      <span className="text-3xl font-mono font-black text-slate-500">
                        -.--
                      </span>
                    )}

                    {flight && (
                      <span
                        className={`rounded-md border px-3 py-1 text-sm sm:text-base font-black tracking-wider shadow-lg ${flight.ribbonBg}`}
                      >
                        {flight.code}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs sm:text-sm font-black tracking-widest text-slate-300 uppercase">
                    STATS • {primaryStat.label}
                  </div>
                  <div className="text-xs font-mono text-slate-400 mt-0.5">
                    {primaryStat.subLabel} • 共 {activeParticipant.dartsThrown} 鏢
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-mono font-black text-white tabular-nums">
                  {primaryStat.value}
                </div>
              </div>
            </div>
          </div>

          {/* 「遊戲過程」Chart + Round-by-Round Dart Matrix (matches Screenshots 2 & 4) */}
          {roundNumbers.length > 0 ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black tracking-wider text-white">
                  遊戲過程
                </h4>
                <div className="inline-flex rounded-lg bg-black/75 p-0.5 border border-white/12">
                  <button
                    type="button"
                    onClick={() => setChartTab('score')}
                    className={`rounded-md px-3 py-1 text-xs font-bold transition ${
                      chartTab === 'score'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    分數走勢
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartTab('round')}
                    className={`rounded-md px-3 py-1 text-xs font-bold transition ${
                      chartTab === 'round'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isCricket ? '回合 Marks' : '回合分數'}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/55 p-3 sm:p-4">
                <GameProgressChart
                  snapshot={snapshot}
                  chartTab={chartTab}
                  focusedName={activeParticipant.name}
                />
              </div>

              {/* Round-by-Round Dart Table (exact DARTSLIVE matrix style) */}
              <div className="rounded-2xl border border-white/12 bg-[#0b0d13] overflow-x-auto">
                <div
                  className="grid min-w-max divide-x divide-white/10"
                  style={{
                    gridTemplateColumns: `repeat(${roundNumbers.length}, minmax(104px, 1fr))`,
                  }}
                >
                  {roundNumbers.map((rNum) => (
                    <div key={rNum} className="flex flex-col">
                      {/* Round number column header */}
                      <div className="py-1.5 text-center text-xs font-mono font-black text-slate-300 bg-black/60 border-b border-white/10">
                        R{rNum}
                      </div>

                      {orderedForTable.map((player, pIdx) => {
                        const entry = player.rounds.find(
                          (rd) => rd.round === rNum,
                        )
                        const isFocusedRow = pIdx === 0
                        return (
                          <div
                            key={`${player.name}-${rNum}`}
                            className="border-b last:border-b-0 border-white/10"
                          >
                            {/* Player Name Strip */}
                            <div
                              className={`px-2 py-1 text-center text-[11px] font-black truncate ${
                                isFocusedRow
                                  ? 'bg-amber-600/80 text-white'
                                  : 'bg-slate-800/90 text-slate-200'
                              }`}
                            >
                              {player.name}
                            </div>

                            {/* 3 Darts */}
                            <div className="px-2 py-2 space-y-1 text-center font-mono text-xs font-bold min-h-[76px] flex flex-col justify-center">
                              {entry ? (
                                [0, 1, 2].map((slot) => {
                                  const dLabel = entry.darts[slot]
                                  const isBull =
                                    dLabel === 'D-BULL' || dLabel === 'S-BULL'
                                  const isTriple = dLabel?.startsWith('T')
                                  return (
                                    <div
                                      key={slot}
                                      className={
                                        !dLabel
                                          ? 'text-slate-600'
                                          : isBull
                                            ? 'text-amber-300 font-black'
                                            : isTriple
                                              ? 'text-cyan-300 font-black'
                                              : 'text-slate-100'
                                      }
                                    >
                                      {dLabel ?? '—'}
                                    </div>
                                  )
                                })
                              ) : (
                                <div className="text-slate-600 text-[11px]">—</div>
                              )}
                            </div>

                            {/* Score after round + delta */}
                            <div className="px-2 py-1.5 border-t border-white/10 bg-black/35 text-center">
                              <div className="text-sm font-mono font-black text-white tabular-nums">
                                {entry
                                  ? isCricket
                                    ? `${entry.marksDelta}M`
                                    : entry.scoreAfter
                                  : '—'}
                              </div>
                              {entry && (
                                <div className="text-[10px] font-mono text-slate-400">
                                  {isCricket
                                    ? entry.pointsDelta > 0
                                      ? `+${entry.pointsDelta}pt`
                                      : '0pt'
                                    : entry.busted
                                      ? 'BUST'
                                      : `+${entry.pointsDelta}`}
                                </div>
                              )}

                              {/* Award / Bust Pill */}
                              <div className="mt-1 min-h-[20px] flex items-center justify-center">
                                {entry?.busted ? (
                                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[9px] font-black tracking-wider text-white">
                                    BUST
                                  </span>
                                ) : entry?.awardId ? (
                                  <span className="rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-black tracking-wider text-white">
                                    {AWARD_BADGE_LABELS[entry.awardId] ??
                                      entry.awardId}
                                  </span>
                                ) : (
                                  <span className="h-4 w-14 rounded-full border border-dashed border-white/10" />
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-black/50 p-4 text-center text-xs text-slate-400">
              此筆為舊版紀錄，尚未保存逐回合投鏢明細；之後新完成的對局都會完整保存每輪曲線圖與每鏢明細！
            </div>
          )}

          {/* 「AWARDS」Summary */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-sm font-black tracking-wider text-white">
              <Trophy className="h-4 w-4 text-amber-400" />
              <span>AWARDS（本局明細）</span>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/55 divide-y divide-white/10">
              {awardSummaryRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between px-4 py-2 text-xs sm:text-sm"
                >
                  <span className="font-bold text-slate-300">{row.label}</span>
                  <span className="font-mono font-black text-white">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
