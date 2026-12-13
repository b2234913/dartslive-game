import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bluetooth,
  BluetoothOff,
  CheckCircle2,
  Copy,
  Download,
  Gamepad2,
  Keyboard,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Radio,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sun,
  Timer,
  Trash2,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  DARTSLIVE_NOTIFY_CHARACTERISTIC_UUID,
  DARTSLIVE_SERVICE_UUIDS,
  formatBytesHex,
} from './board/dartsliveProtocol'
import {
  bindHidKey,
  buildCalibrationSequence,
  buildHidKeySignature,
  buildUnboundCalibrationSequence,
  describeHidTarget,
  HID_CALIBRATION_COOLDOWN_MS,
  HID_CALIBRATION_SAME_KEY_GUARD_MS,
  HID_PLAY_SAME_KEY_DEBOUNCE_MS,
  hidTargetToBoardEvent,
  isEditableElement,
  loadHid200sKeymap,
  parseHid200sKeymapJson,
  saveHid200sKeymap,
  unbindHidTarget,
  type Hid200sKeyCapture,
  type Hid200sKeymap,
  type Hid200sTarget,
} from './board/hid200sAdapter'
import {
  getHitScore,
  getSegmentKey,
  type BoardEvent,
  type ConnectionInfo,
  type ConnectionMode,
  type DartHit,
} from './board/types'
import {
  isBluetoothGetDevicesSupported,
  isSecureContextForBluetooth,
  isWebBluetoothSupported,
  WebBluetoothBoardClient,
  type RememberedBleDevice,
} from './board/webBluetoothAdapter'
import { AwardOverlay } from './components/AwardOverlay'
import { DailyRecordsView } from './components/DailyRecordsView'
import { FirstThrowModal } from './components/FirstThrowModal'
import { GameLobby } from './components/GameLobby'
import {
  GamePlayView,
  type TurnTransitionInfo,
} from './components/GamePlayView'
import { Hid200sKeymapEditor } from './components/Hid200sKeymapEditor'
import { InteractiveDartboard } from './components/InteractiveDartboard'
import {
  MatchIntroSplash,
  type IntroSplashPlayer,
} from './components/MatchIntroSplash'
import {
  AuroraBackdrop,
  ShinyText,
  SpotlightCard,
} from './components/ReactBitsUI'
import { SoundSettingsModal } from './components/SoundSettingsModal'
import { evaluateRoundAward, type DartAward } from './game/awards'
import { getCheckoutSuggestion } from './game/checkout'
import {
  advanceMatchTurn,
  applyMatchDart,
  createMatchState,
  selectDeciderLegGame,
  startNextLeg,
} from './game/matchEngine'
import {
  getPartyModeChineseName,
  getPartyModeTitle,
} from './game/partyEngine'
import { getPracticeModeTitle } from './game/practiceEngine'
import type { GameConfig, LegGameType, MatchState } from './game/types'
import {
  addUserProfile,
  appendCompletedLegRecords,
  clearAllUserCustomSounds,
  clearUserCustomSoundClip,
  computeUserLiveRating,
  deleteSessionRecord,
  deleteUserProfile,
  ensureUserInStore,
  findUserProfileByName,
  loadRatingStatsMode,
  loadRecordsStore,
  recordPracticeRound,
  renameUserProfile,
  saveRatingStatsMode,
  saveRecordsStore,
  setUserCustomSoundClip,
  trySaveRecordsStore,
  updateUserAvatar,
  updateUserSoundPreset,
  type RatingStatsMode,
  type UserRecordsStore,
} from './storage/userRecords'
import {
  announceBust,
  announceGameShot,
  announceRoundResult,
  announceYouRequire,
  cancelPendingSpeech,
  initSpeechVoices,
  isSpeechSupported,
  speakEnglish,
} from './utils/announcer'
import {
  playAwardFanfare,
  playBrickCollapseSound,
  playBrickSmashSound,
  playBustSound,
  playChangeSound,
  playExplosionSound,
  playFinalRoundSound,
  playGameStartSound,
  playHitSound,
  playRoundMoodStinger,
  playSlotSound,
  playVictorySound,
  preloadCustomSoundClips,
  type SoundProfileOverride,
} from './utils/sound'
import {
  isFullscreenActive,
  isFullscreenSupported,
  subscribeFullscreenChange,
  toggleFullscreen,
} from './utils/fullscreen'
import {
  forceRefreshPwaAssets,
  getDeferredInstallPrompt,
  getPwaDiagnostics,
  isRunningStandalone,
  subscribePwaInstall,
  triggerNativeInstallPrompt,
  type PwaDiagnostics,
} from './utils/pwa'
import {
  isWakeLockSupported,
  ScreenWakeLockManager,
} from './utils/wakeLock'

interface LogEntry {
  id: number
  time: string
  message: string
}

type AppView = 'games' | 'records' | 'board'

const TOTAL_SCORABLE_SEGMENTS = 82 // 20 * 4 + S-BULL + D-BULL
const AUTO_ADVANCE_OPTIONS = [5, 8, 10, 3, 0] as const
const AUTO_ADVANCE_STORAGE_KEY = 'dartslive_auto_advance_sec_v1'
const WAKE_LOCK_STORAGE_KEY = 'dartslive_wake_lock_v1'

function loadWakeLockPreference(): boolean {
  if (typeof window === 'undefined') return true
  const raw = window.localStorage.getItem(WAKE_LOCK_STORAGE_KEY)
  return raw === null ? true : raw === 'true'
}

function loadAutoAdvanceSec(): number {
  if (typeof window === 'undefined') return 5
  const raw = window.localStorage.getItem(AUTO_ADVANCE_STORAGE_KEY)
  if (raw !== null) {
    const parsed = Number(raw)
    if ((AUTO_ADVANCE_OPTIONS as readonly number[]).includes(parsed)) {
      return parsed
    }
  }
  return 5
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('zh-TW', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('games')

  const [selectedMode, setSelectedMode] = useState<ConnectionMode>(() =>
    isWebBluetoothSupported() && isSecureContextForBluetooth()
      ? 'bluetooth'
      : 'mock',
  )
  const [connection, setConnection] = useState<ConnectionInfo>({
    mode: 'mock',
    status: 'disconnected',
    detail: '請點擊掃描藍牙連線實靶，或切換虛擬靶盤模擬測試',
  })

  const [soundEnabled, setSoundEnabled] = useState(true)
  const [soundModalOpen, setSoundModalOpen] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [fatBull, setFatBull] = useState(true)
  const [wakeLockEnabled, setWakeLockEnabled] = useState<boolean>(() =>
    loadWakeLockPreference(),
  )
  const [wakeLockActive, setWakeLockActive] = useState(false)
  const [isStandalone, setIsStandalone] = useState<boolean>(() =>
    isRunningStandalone(),
  )
  const [canNativeInstall, setCanNativeInstall] = useState<boolean>(
    () => getDeferredInstallPrompt() !== null,
  )
  const [pwaDiag, setPwaDiag] = useState<PwaDiagnostics>(() =>
    getPwaDiagnostics(),
  )
  const [installGuideOpen, setInstallGuideOpen] = useState(false)
  const [installNotice, setInstallNotice] = useState<string | null>(null)
  const [copiedUrl, setCopiedUrl] = useState(false)
  const [fullscreenSupported] = useState(() => isFullscreenSupported())
  const [fullscreenActive, setFullscreenActive] = useState(() =>
    isFullscreenActive(),
  )

  useEffect(() => {
    return subscribeFullscreenChange(() => {
      setFullscreenActive(isFullscreenActive())
    })
  }, [])

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen().then((active) => {
      setFullscreenActive(active)
    })
  }, [])

  useEffect(() => {
    return subscribePwaInstall(() => {
      setCanNativeInstall(getDeferredInstallPrompt() !== null)
      setIsStandalone(isRunningStandalone())
      setPwaDiag(getPwaDiagnostics())
    })
  }, [])

  const handleInstallApp = async () => {
    setPwaDiag(getPwaDiagnostics())
    const result = await triggerNativeInstallPrompt()
    if (result === 'accepted') {
      setInstallNotice(
        '已送出安裝請求！Android 平板約需 5–15 秒在背景產生 App 圖示，請回到桌面查看；若平板桌面沒出現，請檢查系統設定是否已開啟 Chrome 的「桌面捷徑」權限。',
      )
      setInstallGuideOpen(true)
    } else if (result === 'dismissed') {
      setInstallNotice(
        '你已取消安裝視窗；下次也可隨時從瀏覽器右上角 ⋮ 選單 →「加到主畫面 / 安裝應用程式」安裝。',
      )
      setInstallGuideOpen(true)
    } else {
      setInstallNotice(null)
      setInstallGuideOpen(true)
    }
  }
  const [autoAdvanceSec, setAutoAdvanceSec] = useState<number>(() =>
    loadAutoAdvanceSec(),
  )
  const [countdownState, setCountdownState] = useState<{
    token: string
    remainingMs: number
    paused: boolean
  } | null>(null)

  // User profiles & daily practice records
  const [recordsStore, setRecordsStore] = useState<UserRecordsStore>(() =>
    loadRecordsStore(),
  )
  const [selectedUser, setSelectedUser] = useState<string>(
    () => loadRecordsStore().users[0]?.name ?? '__ALL__',
  )
  const [ratingStatsMode, setRatingStatsMode] = useState<RatingStatsMode>(() =>
    loadRatingStatsMode(),
  )
  const ratingStatsModeRef = useRef(ratingStatsMode)
  useEffect(() => {
    ratingStatsModeRef.current = ratingStatsMode
  }, [ratingStatsMode])

  const handleChangeRatingStatsMode = useCallback((mode: RatingStatsMode) => {
    setRatingStatsMode(mode)
    saveRatingStatsMode(mode)
  }, [])

  const recordsStoreRef = useRef(recordsStore)
  useEffect(() => {
    recordsStoreRef.current = recordsStore
  }, [recordsStore])

  const updateRecordsStore = useCallback(
    (updater: (prev: UserRecordsStore) => UserRecordsStore) => {
      setRecordsStore((prev) => {
        const next = updater(prev)
        saveRecordsStore(next)
        return next
      })
    },
    [],
  )

  const tryUpdateRecordsStore = useCallback(
    (updater: (prev: UserRecordsStore) => UserRecordsStore): boolean => {
      const next = updater(recordsStoreRef.current)
      if (!trySaveRecordsStore(next)) {
        return false
      }
      recordsStoreRef.current = next
      setRecordsStore(next)
      return true
    },
    [],
  )

  const getPlayerSoundProfile = useCallback(
    (playerName?: string, tracked = true): SoundProfileOverride | undefined => {
      if (!tracked || !playerName) return undefined
      return findUserProfileByName(recordsStoreRef.current.users, playerName)
        ?.soundConfig
    },
    [],
  )

  const selectedUserRef = useRef(selectedUser)
  useEffect(() => {
    selectedUserRef.current = selectedUser
  }, [selectedUser])

  // Active match & undo stack
  const [match, setMatch] = useState<MatchState | null>(null)
  const [undoStack, setUndoStack] = useState<MatchState[]>([])
  const [pendingStartConfig, setPendingStartConfig] =
    useState<GameConfig | null>(null)
  const [pendingModalKey, setPendingModalKey] = useState(0)
  const [bullOffHits, setBullOffHits] = useState<DartHit[]>([])
  const [introSplash, setIntroSplash] = useState<{
    title: string
    subtitle: string
    players: IntroSplashPlayer[]
  } | null>(null)
  const introTimerRef = useRef<number | null>(null)
  const [turnTransition, setTurnTransition] =
    useState<TurnTransitionInfo | null>(null)
  const turnTransitionTimerRef = useRef<number | null>(null)
  const requireAnnounceTimerRef = useRef<number | null>(null)

  const pendingStartRef = useRef(pendingStartConfig)
  useEffect(() => {
    pendingStartRef.current = pendingStartConfig
  }, [pendingStartConfig])

  const soundEnabledRef = useRef(soundEnabled)
  useEffect(() => {
    soundEnabledRef.current = soundEnabled
  }, [soundEnabled])

  const dismissIntroSplash = useCallback(() => {
    if (introTimerRef.current !== null) {
      window.clearTimeout(introTimerRef.current)
      introTimerRef.current = null
    }
    setIntroSplash(null)
  }, [])

  const dismissTurnTransition = useCallback(() => {
    if (turnTransitionTimerRef.current !== null) {
      window.clearTimeout(turnTransitionTimerRef.current)
      turnTransitionTimerRef.current = null
    }
    if (requireAnnounceTimerRef.current !== null) {
      window.clearTimeout(requireAnnounceTimerRef.current)
      requireAnnounceTimerRef.current = null
    }
    cancelPendingSpeech()
    setTurnTransition(null)
  }, [])

  const showTurnTransition = useCallback((info: TurnTransitionInfo) => {
    if (turnTransitionTimerRef.current !== null) {
      window.clearTimeout(turnTransitionTimerRef.current)
    }
    setTurnTransition(info)
    turnTransitionTimerRef.current = window.setTimeout(() => {
      setTurnTransition(null)
      turnTransitionTimerRef.current = null
    }, 1450)
  }, [])

  const triggerMatchIntroSplash = useCallback((nextMatch: MatchState) => {
    if (introTimerRef.current !== null) {
      window.clearTimeout(introTimerRef.current)
    }
    const { records, users } = recordsStoreRef.current
    const playerStats: IntroSplashPlayer[] = nextMatch.config.players.map(
      (name, idx) => {
        const tracked = nextMatch.config.playerTracked?.[idx] !== false
        const profile = tracked ? findUserProfileByName(users, name) : undefined
        const base = tracked
          ? computeUserLiveRating(records, name, ratingStatsModeRef.current)
          : {
              userName: name,
              rating: null,
              flight: null,
              zeroOnePPR: null,
              cricketMPR: null,
              countUpAvg: null,
              countUpGamesCount: 0,
              practicePPR: null,
              zeroOneGamesCount: 0,
              cricketGamesCount: 0,
              totalDarts: 0,
            }
        return { ...base, tracked, avatarDataUrl: profile?.avatarDataUrl }
      },
    )
    const legTitle =
      nextMatch.activeLeg?.kind === '01'
        ? `${nextMatch.activeLeg.startScore} GAME`
        : nextMatch.activeLeg?.kind === 'cricket'
          ? 'CRICKET'
          : nextMatch.activeLeg?.kind === 'party'
            ? getPartyModeTitle(nextMatch.activeLeg.partyMode)
            : nextMatch.activeLeg?.kind === 'practice'
              ? getPracticeModeTitle(nextMatch.activeLeg.practiceMode)
              : 'MATCH'
    const subtitle =
      nextMatch.legPlan.length > 1
        ? `LEG ${nextMatch.currentLegIndex + 1} / ${nextMatch.legPlan.length} • LIVE PLAYER STATS`
        : 'LIVE PLAYER STATS'

    setIntroSplash({ title: legTitle, subtitle, players: playerStats })
    if (soundEnabledRef.current) {
      playGameStartSound()
    }
    introTimerRef.current = window.setTimeout(() => {
      setIntroSplash(null)
      introTimerRef.current = null
    }, 3400)
  }, [])

  // Free-practice / BLE inspector states
  const [lastEvent, setLastEvent] = useState<BoardEvent | null>(null)
  const [hitPulseKey, setHitPulseKey] = useState(0)
  const [roundDarts, setRoundDarts] = useState<DartHit[]>([])
  const [roundNumber, setRoundNumber] = useState(1)
  const [activeAward, setActiveAward] = useState<{
    award: DartAward
    score?: number
    key: number
  } | null>(null)
  const [roundAward, setRoundAward] = useState<DartAward | null>(null)
  const [eventHistory, setEventHistory] = useState<BoardEvent[]>([])
  const [testedSegmentKeys, setTestedSegmentKeys] = useState<Set<string>>(
    () => new Set(),
  )
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [copiedLogs, setCopiedLogs] = useState(false)

  // Synced refs for stable BLE event callbacks
  const voiceEnabledRef = useRef(voiceEnabled)
  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled
  }, [voiceEnabled])

  const fatBullRef = useRef(fatBull)
  useEffect(() => {
    fatBullRef.current = fatBull
  }, [fatBull])

  const roundDartsRef = useRef(roundDarts)
  useEffect(() => {
    roundDartsRef.current = roundDarts
  }, [roundDarts])

  const matchRef = useRef(match)
  useEffect(() => {
    matchRef.current = match
  }, [match])

  const activeViewRef = useRef(activeView)
  useEffect(() => {
    activeViewRef.current = activeView
  }, [activeView])

  const awardTimerRef = useRef<number | null>(null)
  const showAwardBanner = useCallback((award: DartAward, score?: number) => {
    if (awardTimerRef.current !== null) {
      window.clearTimeout(awardTimerRef.current)
    }
    setActiveAward({ award, score, key: Date.now() })
    awardTimerRef.current = window.setTimeout(() => {
      setActiveAward(null)
      awardTimerRef.current = null
    }, 2600)
  }, [])

  useEffect(() => {
    initSpeechVoices()
    return () => {
      if (awardTimerRef.current !== null) {
        window.clearTimeout(awardTimerRef.current)
      }
      if (introTimerRef.current !== null) {
        window.clearTimeout(introTimerRef.current)
      }
      if (turnTransitionTimerRef.current !== null) {
        window.clearTimeout(turnTransitionTimerRef.current)
      }
    }
  }, [])

  const logIdRef = useRef(1)
  const appendLog = useCallback((message: string) => {
    setLogs((prev) => [
      { id: logIdRef.current++, time: formatTime(Date.now()), message },
      ...prev.slice(0, 59),
    ])
  }, [])

  // --- Match Actions ---
  const launchMatchNow = useCallback(
    (config: GameConfig) => {
      initSpeechVoices()
      setFatBull(config.fatBull)
      updateRecordsStore((prev) =>
        config.players.reduce((acc, name, idx) => {
          if (config.playerTracked?.[idx] === false) return acc
          return ensureUserInStore(acc, name)
        }, prev),
      )
      // Pre-decode any per-user custom SFX clips so the first dart plays with zero latency
      const clipsToPreload: string[] = []
      config.players.forEach((name, idx) => {
        if (config.playerTracked?.[idx] === false) return
        const profile = findUserProfileByName(recordsStoreRef.current.users, name)
        const clips = profile?.soundConfig?.customClips
        if (clips) {
          for (const url of Object.values(clips)) {
            if (url) clipsToPreload.push(url)
          }
        }
      })
      if (clipsToPreload.length > 0) {
        preloadCustomSoundClips(clipsToPreload)
      }
      const nextMatch = createMatchState(config)
      matchRef.current = nextMatch
      setMatch(nextMatch)
      setUndoStack([])
      setActiveAward(null)
      dismissTurnTransition()
      setLastEvent(null)
      setActiveView('games')
      if (nextMatch.activeLeg) {
        triggerMatchIntroSplash(nextMatch)
      }
      appendLog(
        `[GAME] 開始新局：${
          config.mode === '01'
            ? `${config.zeroOneStart}`
            : config.mode === 'cricket'
              ? `CRICKET (${config.cricketVariant})`
              : config.mode === 'practice'
                ? getPracticeModeTitle(config.practiceMode ?? 'count_up')
                : config.mode === 'party'
                  ? getPartyModeChineseName(config.partyMode ?? 'pirate_barrel')
                  : `${config.matchLength} LEGS MATCH (${config.matchFormat})`
        } — 玩家：${config.players.join(', ')}`,
      )
    },
    [
      appendLog,
      dismissTurnTransition,
      triggerMatchIntroSplash,
      updateRecordsStore,
    ],
  )

  const handleStartGame = useCallback(
    (config: GameConfig) => {
      initSpeechVoices()
      // Multi-player matches open Coin Toss + Bull-Off (2P) or Order Draw (3-4P)
      if (config.players.length >= 2) {
        setBullOffHits([])
        setPendingModalKey((k) => k + 1)
        setPendingStartConfig(config)
        // 2P modal immediately plays metallic coin-flip SFX; 3-4P plays transition SFX
        if (config.players.length > 2 && soundEnabledRef.current) {
          playChangeSound()
        }
        return
      }
      launchMatchNow(config)
    },
    [launchMatchNow],
  )

  const applyDartToActiveMatch = useCallback(
    (hit: DartHit, rawHex?: string, source: ConnectionMode = 'mock') => {
      dismissIntroSplash()
      dismissTurnTransition()
      const current = matchRef.current
      if (!current || !current.activeLeg) return
      if (current.legWinnerIndex !== null || current.matchWinnerIndex !== null) {
        return
      }
      if (current.activeLeg.waitingForChange) {
        appendLog(
          `[GAME] 本輪已結束（等待按 CHANGE 換人），忽略誤觸 ${hit.label}`,
        )
        return
      }

      const { state: nextMatch, effect } = applyMatchDart(current, hit)
      setUndoStack((prev) => [...prev.slice(-39), current])
      matchRef.current = nextMatch
      setMatch(nextMatch)

      setLastEvent({
        type: 'HIT',
        hit,
        rawHex,
        source,
        timestamp: Date.now(),
      })
      setHitPulseKey((k) => k + 1)

      if (hit.ring !== 'MISS') {
        const key = getSegmentKey(hit.number, hit.ring)
        setTestedSegmentKeys((prev) => {
          if (prev.has(key)) return prev
          const next = new Set(prev)
          next.add(key)
          return next
        })
      }

      const shooterIdx = current.activeLeg.currentPlayerIndex
      const shooterName = current.activeLeg.players[shooterIdx]?.name
      const shooterTracked = current.config.playerTracked?.[shooterIdx] !== false
      const shooterSound = getPlayerSoundProfile(shooterName, shooterTracked)

      if (soundEnabledRef.current) {
        playHitSound(hit, shooterSound)
      }

      // Party game special explosion / brick-smash / territory-steal SFX
      if (nextMatch.activeLeg?.kind === 'party') {
        if (nextMatch.activeLeg.triggeredBoom) {
          if (soundEnabledRef.current) {
            playExplosionSound()
          }
          if (voiceEnabledRef.current) {
            speakEnglish('Boom!')
          }
          appendLog(
            `[PARTY] 💥 ${nextMatch.activeLeg.lastActionBanner ?? 'BOOM!'}`,
          )
          return
        }
        if (nextMatch.activeLeg.triggeredWallBomb && soundEnabledRef.current) {
          playExplosionSound()
          if (nextMatch.activeLeg.lastCollapsedBrickIds.length > 0) {
            playBrickCollapseSound(
              nextMatch.activeLeg.lastCollapsedBrickIds.length,
            )
          }
        } else if (
          nextMatch.activeLeg.triggeredSmash &&
          soundEnabledRef.current
        ) {
          playBrickSmashSound()
          if (
            nextMatch.activeLeg.partyMode === 'brick_breaker' &&
            nextMatch.activeLeg.lastCollapsedBrickIds.length > 0
          ) {
            playBrickCollapseSound(
              nextMatch.activeLeg.lastCollapsedBrickIds.length,
            )
          }
        }
      }

      if (effect.busted) {
        if (soundEnabledRef.current) {
          playBustSound()
        }
        if (current.activeLeg.kind === 'practice') {
          if (voiceEnabledRef.current) {
            speakEnglish('Half it')
          }
          appendLog(`[GAME] HALF-IT! 本輪未中目標，分數減半`)
        } else {
          announceBust(voiceEnabledRef.current)
          appendLog(`[GAME] BUST! 分數還原至本輪起始分數`)
        }
        return
      }

      if (effect.legWon) {
        if (nextMatch.activeLeg) {
          const completedLeg = nextMatch.activeLeg
          const trackedFlags = nextMatch.config.playerTracked
          updateRecordsStore((prev) =>
            appendCompletedLegRecords(prev, completedLeg, new Date(), trackedFlags),
          )
        }
        if (soundEnabledRef.current) {
          playVictorySound()
        }
        announceGameShot(effect.matchWon, voiceEnabledRef.current)
        const winnerName =
          nextMatch.legWinnerIndex !== null
            ? nextMatch.config.players[nextMatch.legWinnerIndex]
            : ''
        appendLog(
          `[GAME] 🏆 ${winnerName} ${
            effect.matchWon ? '贏得整場比賽！' : '拿下本局！'
          }（已自動寫入每日紀錄）`,
        )
        return
      }

      if (effect.turnEnded) {
        const shouldSpeakScore =
          current.activeLeg.kind === '01' ||
          (current.activeLeg.kind === 'practice' &&
            current.activeLeg.practiceMode !== 'around_the_clock')

        if (effect.roundAward) {
          showAwardBanner(
            effect.roundAward,
            shouldSpeakScore ? effect.roundTotal : undefined,
          )
          if (soundEnabledRef.current) {
            playAwardFanfare(effect.roundAward.tier)
          }
          announceRoundResult(
            effect.roundTotal,
            effect.roundAward,
            voiceEnabledRef.current,
          )
          appendLog(`[AWARD] 🏆 ${effect.roundAward.title}!`)
        } else if (shouldSpeakScore) {
          if (soundEnabledRef.current) {
            playRoundMoodStinger(effect.roundTotal)
          }
          announceRoundResult(effect.roundTotal, null, voiceEnabledRef.current)
        }
      }
    },
    [
      appendLog,
      dismissIntroSplash,
      dismissTurnTransition,
      getPlayerSoundProfile,
      showAwardBanner,
      updateRecordsStore,
    ],
  )

  const handleMatchNextPlayer = useCallback(() => {
    const current = matchRef.current
    if (!current) return

    // Pressing physical CHANGE after winning a leg advances straight to the next leg!
    if (current.legWinnerIndex !== null && current.matchWinnerIndex === null) {
      if (soundEnabledRef.current) {
        playChangeSound()
      }
      const next = startNextLeg(current)
      matchRef.current = next
      setMatch(next)
      setUndoStack([])
      setActiveAward(null)
      dismissTurnTransition()
      setLastEvent(null)
      if (next.activeLeg) {
        triggerMatchIntroSplash(next)
      }
      return
    }

    if (!current.activeLeg || current.matchWinnerIndex !== null) return

    const next = advanceMatchTurn(current)
    // If max rounds ended the leg on this turn change, persist daily records too
    if (
      next.legWinnerIndex !== null &&
      current.legWinnerIndex === null &&
      next.activeLeg
    ) {
      const completedLeg = next.activeLeg
      const trackedFlags = next.config.playerTracked
      updateRecordsStore((prev) =>
        appendCompletedLegRecords(prev, completedLeg, new Date(), trackedFlags),
      )
      dismissTurnTransition()
      if (soundEnabledRef.current) {
        playVictorySound()
      }
      announceGameShot(next.matchWinnerIndex !== null, voiceEnabledRef.current)
    } else if (next.activeLeg) {
      const nextLeg = next.activeLeg
      const nextIdx = nextLeg.currentPlayerIndex
      const nextPlayerName = nextLeg.players[nextIdx]?.name ?? ''
      const nextTracked = next.config.playerTracked?.[nextIdx] !== false
      const nextSound = getPlayerSoundProfile(nextPlayerName, nextTracked)
      const nextAvatar = nextTracked
        ? findUserProfileByName(recordsStoreRef.current.users, nextPlayerName)
            ?.avatarDataUrl
        : undefined
      const isFinalRound =
        nextLeg.maxRounds > 0 && nextLeg.round === nextLeg.maxRounds

      if (soundEnabledRef.current) {
        if (isFinalRound) {
          // Play distinct ~1s Final Round alert SFX when the last round begins
          playFinalRoundSound()
        } else {
          playChangeSound(nextSound)
        }
      }

      showTurnTransition({
        key: Date.now(),
        playerIndex: nextIdx,
        playerName: nextPlayerName,
        avatarDataUrl: nextAvatar,
        round: nextLeg.round,
        maxRounds: nextLeg.maxRounds,
        isFinalRound,
        isSolo: nextLeg.players.length === 1,
      })

      // Pro darts referee callout: when a 01 player starts their turn within checkout range,
      // announce "You require <score>" in English right after the turn-change sound!
      if (requireAnnounceTimerRef.current !== null) {
        window.clearTimeout(requireAnnounceTimerRef.current)
        requireAnnounceTimerRef.current = null
      }
      if (nextLeg.kind === '01') {
        const nextZeroOnePlayer = nextLeg.players[nextIdx]
        const checkoutRoute =
          nextZeroOnePlayer && nextZeroOnePlayer.hasEntered
            ? getCheckoutSuggestion(
                nextZeroOnePlayer.score,
                3,
                nextLeg.outRule,
                nextLeg.fatBull,
              )
            : null
        if (checkoutRoute) {
          const requireScore = nextZeroOnePlayer.score
          const delayMs = isFinalRound ? 980 : 420
          requireAnnounceTimerRef.current = window.setTimeout(() => {
            requireAnnounceTimerRef.current = null
            announceYouRequire(requireScore, voiceEnabledRef.current)
          }, delayMs)
        }
      }
    }
    setUndoStack((prev) => [...prev.slice(-39), current])
    matchRef.current = next
    setMatch(next)
    setActiveAward(null)
    setLastEvent(null)
  }, [
    dismissTurnTransition,
    getPlayerSoundProfile,
    showTurnTransition,
    triggerMatchIntroSplash,
    updateRecordsStore,
  ])

  const handleMatchUndo = useCallback(() => {
    dismissTurnTransition()
    setUndoStack((prev) => {
      if (prev.length === 0) return prev
      const previousState = prev[prev.length - 1]
      matchRef.current = previousState
      setMatch(previousState)
      setActiveAward(null)
      return prev.slice(0, -1)
    })
  }, [dismissTurnTransition])

  const handleStartNextLeg = useCallback(
    (chosenType?: LegGameType) => {
      const current = matchRef.current
      if (!current) return
      const next = startNextLeg(current, chosenType)
      matchRef.current = next
      setMatch(next)
      setUndoStack([])
      setActiveAward(null)
      setLastEvent(null)
      setBullOffHits([])
      if (next.activeLeg) {
        triggerMatchIntroSplash(next)
      }
    },
    [triggerMatchIntroSplash],
  )

  const handleSelectDeciderGame = useCallback(
    (gameType: LegGameType, starterIndex: number) => {
      const current = matchRef.current
      if (!current) return
      const next = selectDeciderLegGame(current, gameType, starterIndex)
      matchRef.current = next
      setMatch(next)
      setUndoStack([])
      setActiveAward(null)
      setLastEvent(null)
      setBullOffHits([])
      triggerMatchIntroSplash(next)
    },
    [triggerMatchIntroSplash],
  )

  const handleRematch = useCallback(() => {
    const current = matchRef.current
    if (!current) return
    launchMatchNow(current.config)
  }, [launchMatchNow])

  const handleExitToLobby = useCallback(() => {
    dismissTurnTransition()
    matchRef.current = null
    setMatch(null)
    setUndoStack([])
    setActiveAward(null)
    setLastEvent(null)
  }, [dismissTurnTransition])

  // --- Unified Board Event Router (BLE / Mock) ---
  const handleBoardEvent = useCallback(
    (event: BoardEvent) => {
      setEventHistory((prev) => [event, ...prev.slice(0, 39)])

      // Capture live dartboard throws during Bull-Off (pre-match modal OR decider leg cork)
      const isDeciderCork = Boolean(
        activeViewRef.current === 'games' &&
          matchRef.current &&
          matchRef.current.activeLeg === null &&
          matchRef.current.matchWinnerIndex === null,
      )
      if (pendingStartRef.current || isDeciderCork) {
        if (event.type === 'HIT') {
          if (soundEnabledRef.current) {
            playHitSound(event.hit)
          }
          setBullOffHits((prev) =>
            prev.length >= 2 ? [event.hit] : [...prev, event.hit],
          )
          appendLog(`[BULL-OFF] 命中 ${event.hit.label}`)
        }
        return
      }

      // Route into active game when on Games tab with a running match
      if (activeViewRef.current === 'games' && matchRef.current) {
        if (event.type === 'HIT') {
          applyDartToActiveMatch(event.hit, event.rawHex, event.source)
        } else if (event.type === 'CHANGE_BUTTON') {
          handleMatchNextPlayer()
        } else {
          appendLog(`[${event.source.toUpperCase()}] ⚠️ 未知封包: ${event.rawHex}`)
        }
        return
      }

      // Free-throw practice & BLE Inspector mode
      setLastEvent(event)
      setHitPulseKey((k) => k + 1)

      const practiceSoundProfile =
        selectedUserRef.current !== '__ALL__'
          ? getPlayerSoundProfile(selectedUserRef.current, true)
          : undefined

      if (event.type === 'HIT') {
        if (soundEnabledRef.current) {
          playHitSound(event.hit, practiceSoundProfile)
        }
        if (event.hit.ring !== 'MISS') {
          const key = getSegmentKey(event.hit.number, event.hit.ring)
          setTestedSegmentKeys((prev) => {
            if (prev.has(key)) return prev
            const next = new Set(prev)
            next.add(key)
            return next
          })
        }
        const prevDarts = roundDartsRef.current
        const nextDarts =
          prevDarts.length >= 3 ? [event.hit] : [...prevDarts, event.hit]
        roundDartsRef.current = nextDarts
        setRoundDarts(nextDarts)

        if (nextDarts.length === 3) {
          const currentFatBull = fatBullRef.current
          const nextRoundTotal = nextDarts.reduce(
            (sum, d) => sum + getHitScore(d, currentFatBull),
            0,
          )
          const award = evaluateRoundAward(nextDarts, currentFatBull)
          setRoundAward(award)
          const practiceUser =
            selectedUserRef.current === '__ALL__'
              ? null
              : selectedUserRef.current
          if (practiceUser) {
            updateRecordsStore((prev) =>
              recordPracticeRound(prev, {
                userName: practiceUser,
                darts: nextDarts,
                fatBull: currentFatBull,
                awardId: award?.id ?? null,
              }),
            )
          }
          if (award) {
            showAwardBanner(award, nextRoundTotal)
            if (soundEnabledRef.current) {
              playAwardFanfare(award.tier)
            }
            appendLog(
              `[AWARD] 🏆 ${award.title}! (${award.subtitle}) — Round ${nextRoundTotal}`,
            )
          } else if (soundEnabledRef.current) {
            playRoundMoodStinger(nextRoundTotal)
          }
          announceRoundResult(nextRoundTotal, award, voiceEnabledRef.current)
        } else {
          setRoundAward(null)
        }

        appendLog(
          `[${event.source.toUpperCase()}] 命中 ${event.hit.label} (${event.rawHex ?? 'mock'})`,
        )
      } else if (event.type === 'CHANGE_BUTTON') {
        if (soundEnabledRef.current) {
          playChangeSound(practiceSoundProfile)
        }
        roundDartsRef.current = []
        setRoundDarts([])
        setRoundAward(null)
        setActiveAward(null)
        setRoundNumber((n) => n + 1)
        appendLog(
          `[${event.source.toUpperCase()}] 按下 CHANGE 換人鍵 (${event.rawHex ?? 'mock'}) → 進入第 ${roundNumber + 1} 輪`,
        )
      } else {
        appendLog(
          `[${event.source.toUpperCase()}] ⚠️ 未知封包: ${event.rawHex}${
            event.code !== undefined
              ? ` (code=0x${event.code.toString(16).padStart(2, '0')})`
              : ''
          }`,
        )
      }
    },
    [
      appendLog,
      applyDartToActiveMatch,
      getPlayerSoundProfile,
      handleMatchNextPlayer,
      roundNumber,
      showAwardBanner,
      updateRecordsStore,
    ],
  )

  const bleClientRef = useRef<WebBluetoothBoardClient | null>(null)
  const [rememberedDevices, setRememberedDevices] = useState<
    RememberedBleDevice[]
  >([])
  const [showNonTargetDevices, setShowNonTargetDevices] = useState(false)
  const showNonTargetRef = useRef(showNonTargetDevices)
  useEffect(() => {
    showNonTargetRef.current = showNonTargetDevices
  }, [showNonTargetDevices])

  const refreshRememberedDevices = useCallback(
    async (includeNonTarget = showNonTargetRef.current) => {
      const ble = bleClientRef.current
      if (!ble) return
      const list = await ble.listRememberedDevices({ includeNonTarget })
      setRememberedDevices(list)
    },
    [],
  )

  const handleEventRef = useRef(handleBoardEvent)
  useEffect(() => {
    handleEventRef.current = handleBoardEvent
  }, [handleBoardEvent])

  useEffect(() => {
    const ble = new WebBluetoothBoardClient({
      onEvent: (e) => handleEventRef.current(e),
      onConnectionChange: (info) => {
        setConnection(info)
        if (info.status === 'connected' || info.status === 'disconnected') {
          void ble
            .listRememberedDevices({
              includeNonTarget: showNonTargetRef.current,
            })
            .then(setRememberedDevices)
        }
      },
      onLog: appendLog,
    })
    bleClientRef.current = ble

    if (isWebBluetoothSupported() && isSecureContextForBluetooth()) {
      void ble
        .listRememberedDevices({ includeNonTarget: showNonTargetRef.current })
        .then(setRememberedDevices)
      void ble.tryAutoReconnect()
    }

    return () => {
      ble.disconnect()
    }
  }, [appendLog])

  // --- DARTSLIVE-200S Bluetooth HID Keyboard Mode State ---
  const [hidKeymap, setHidKeymap] = useState<Hid200sKeymap>(() =>
    loadHid200sKeymap(),
  )
  const [hidLastCapture, setHidLastCapture] =
    useState<Hid200sKeyCapture | null>(null)
  const [hidLearningTarget, setHidLearningTarget] =
    useState<Hid200sTarget | null>(null)
  const [hidWizardQueue, setHidWizardQueue] = useState<Hid200sTarget[]>([])
  const [hidWizardIndex, setHidWizardIndex] = useState(0)
  const [hidBoardClickBinds, setHidBoardClickBinds] = useState(true)
  const [hidStatusMsg, setHidStatusMsg] = useState<string | null>(null)

  const hidKeymapRef = useRef(hidKeymap)
  useEffect(() => {
    hidKeymapRef.current = hidKeymap
  }, [hidKeymap])

  const hidLearningTargetRef = useRef(hidLearningTarget)
  useEffect(() => {
    hidLearningTargetRef.current = hidLearningTarget
  }, [hidLearningTarget])

  const hidWizardQueueRef = useRef(hidWizardQueue)
  useEffect(() => {
    hidWizardQueueRef.current = hidWizardQueue
  }, [hidWizardQueue])

  const hidWizardIndexRef = useRef(hidWizardIndex)
  useEffect(() => {
    hidWizardIndexRef.current = hidWizardIndex
  }, [hidWizardIndex])

  // Anti-bounce & anti-long-press repeat guards (iPad Safari hardware keyboard often omits e.repeat)
  const hidHeldKeysRef = useRef<Map<string, number>>(new Map())
  const hidLastBindRef = useRef<{ signature: string; at: number } | null>(null)
  const hidLastPlayKeyRef = useRef<{ signature: string; at: number } | null>(
    null,
  )

  useEffect(() => {
    if (selectedMode !== 'hid200s') return

    const heldKeys = hidHeldKeysRef.current

    const onKeyUp = (e: KeyboardEvent) => {
      const signature = buildHidKeySignature(e)
      if (signature) {
        heldKeys.delete(signature)
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (isEditableElement(e.target)) return

      const signature = buildHidKeySignature(e)
      if (!signature) return

      const now = Date.now()
      // Ignore repeated keydown while the exact same key is still physically held down
      // (1800ms safety auto-release in case mobile Safari drops a keyup event)
      const heldSince = heldKeys.get(signature)
      if (heldSince !== undefined && now - heldSince < 1800) {
        e.preventDefault()
        return
      }
      heldKeys.set(signature, now)

      const learning = hidLearningTargetRef.current
      if (learning) {
        e.preventDefault()
        const lastBind = hidLastBindRef.current
        if (lastBind) {
          const elapsed = now - lastBind.at
          if (
            lastBind.signature === signature &&
            elapsed < HID_CALIBRATION_SAME_KEY_GUARD_MS
          ) {
            setHidStatusMsg(
              `🛡️ 已自動過濾長按連發（${signature}），請放開後再輕戳「${describeHidTarget(learning)}」！`,
            )
            return
          }
          if (elapsed < HID_CALIBRATION_COOLDOWN_MS) {
            return
          }
        }

        hidLastBindRef.current = { signature, at: now }
        const nextMap = bindHidKey(hidKeymapRef.current, signature, learning)
        saveHid200sKeymap(nextMap)
        hidKeymapRef.current = nextMap
        setHidKeymap(nextMap)
        setHidLastCapture({
          signature,
          key: e.key,
          code: e.code,
          timestamp: now,
          mappedTarget: learning,
        })
        const targetLabel = describeHidTarget(learning)
        appendLog(`[200S HID] 已綁定按鍵 ${signature} → ${targetLabel}`)

        const queue = hidWizardQueueRef.current
        const idx = hidWizardIndexRef.current
        if (queue.length > 0 && idx < queue.length) {
          const nextIdx = idx + 1
          if (nextIdx < queue.length) {
            setHidWizardIndex(nextIdx)
            setHidLearningTarget(queue[nextIdx])
            setHidStatusMsg(
              `✓ 已綁定 ${targetLabel}（${signature}），請繼續戳下一個目標！（若戳錯可按「← 上一步」）`,
            )
            if (soundEnabledRef.current) {
              playSlotSound('single')
            }
          } else {
            setHidWizardQueue([])
            setHidWizardIndex(0)
            setHidLearningTarget(null)
            setHidStatusMsg('🎉 全部依序校正完成！已自動儲存對應表，可以開始對戰！')
            if (soundEnabledRef.current) {
              playSlotSound('triple')
            }
          }
        } else {
          setHidLearningTarget(null)
          setHidStatusMsg(`✓ 已成功綁定 ${targetLabel} ← ${signature}`)
          if (soundEnabledRef.current) {
            playSlotSound('double')
          }
        }
        return
      }

      // Debounce identical switch bounce / long-press during live play
      const lastPlay = hidLastPlayKeyRef.current
      if (
        lastPlay &&
        lastPlay.signature === signature &&
        now - lastPlay.at < HID_PLAY_SAME_KEY_DEBOUNCE_MS
      ) {
        e.preventDefault()
        return
      }
      hidLastPlayKeyRef.current = { signature, at: now }

      const mapped = hidKeymapRef.current[signature] ?? null
      setHidLastCapture({
        signature,
        key: e.key,
        code: e.code,
        timestamp: now,
        mappedTarget: mapped,
      })

      if (mapped) {
        e.preventDefault()
        handleEventRef.current(hidTargetToBoardEvent(mapped, signature))
      } else if (activeViewRef.current === 'board') {
        appendLog(
          `[200S HID] 偵測到未綁定按鍵：${signature} (key="${e.key}", code="${e.code}")`,
        )
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      heldKeys.clear()
    }
  }, [selectedMode, appendLog])

  const hidBoundCount = Object.keys(hidKeymap).length
  const hidUnboundQuickCount = useMemo(
    () => buildUnboundCalibrationSequence(hidKeymap, false).length,
    [hidKeymap],
  )

  const hidBoundSegmentKeys = useMemo(() => {
    const set = new Set<string>()
    for (const target of Object.values(hidKeymap)) {
      if (target.type === 'HIT') {
        set.add(getSegmentKey(target.number, target.ring))
      }
    }
    return set
  }, [hidKeymap])

  const boardHighlightedKeys = useMemo(() => {
    if (selectedMode !== 'hid200s') return testedSegmentKeys
    const merged = new Set<string>(testedSegmentKeys)
    for (const k of hidBoundSegmentKeys) {
      merged.add(k)
    }
    return merged
  }, [selectedMode, testedSegmentKeys, hidBoundSegmentKeys])

  const startHidWizard = (includeInnerSingle = false, onlyUnbound = false) => {
    const queue = onlyUnbound
      ? buildUnboundCalibrationSequence(hidKeymap, includeInnerSingle)
      : buildCalibrationSequence(includeInnerSingle)
    if (queue.length === 0) {
      setHidStatusMsg('✓ 全部 63 個常用靶位都已經綁定完成！如需修改單一格請直接於下方獨立編輯。')
      return
    }
    hidLastBindRef.current = null
    setHidWizardQueue(queue)
    setHidWizardIndex(0)
    setHidLearningTarget(queue[0] ?? null)
    setHidStatusMsg(
      onlyUnbound
        ? `已接續補綁未完成靶位（剩餘 ${queue.length} 格），請輕戳實靶！`
        : `已開始依序校正（共 ${queue.length} 格），請輕戳實靶！`,
    )
  }

  const cancelHidLearning = () => {
    setHidWizardQueue([])
    setHidWizardIndex(0)
    setHidLearningTarget(null)
    setHidStatusMsg('已停止校正模式（已綁定的格子皆已自動儲存）')
  }

  const prevHidWizardStep = () => {
    if (hidWizardQueue.length === 0 || hidWizardIndex <= 0) return
    const prevIdx = hidWizardIndex - 1
    hidLastBindRef.current = null
    setHidWizardIndex(prevIdx)
    setHidLearningTarget(hidWizardQueue[prevIdx])
    setHidStatusMsg(
      `↩ 已回到上一格：請重新戳實靶「${describeHidTarget(hidWizardQueue[prevIdx])}」！`,
    )
  }

  const skipHidWizardStep = () => {
    if (hidWizardQueue.length === 0) return
    const nextIdx = hidWizardIndex + 1
    if (nextIdx < hidWizardQueue.length) {
      setHidWizardIndex(nextIdx)
      setHidLearningTarget(hidWizardQueue[nextIdx])
    } else {
      setHidWizardQueue([])
      setHidWizardIndex(0)
      setHidLearningTarget(null)
      setHidStatusMsg('校正流程已結束')
    }
  }

  const handleArmSingleHidTarget = (target: Hid200sTarget) => {
    hidLastBindRef.current = null
    setHidWizardQueue([])
    setHidWizardIndex(0)
    setHidLearningTarget(target)
    setHidStatusMsg(
      `單格綁定中：請現在輕戳 200S 實靶的「${describeHidTarget(target)}」！`,
    )
  }

  const handleUnbindHidTarget = (target: Hid200sTarget) => {
    const nextMap = unbindHidTarget(hidKeymap, target)
    saveHid200sKeymap(nextMap)
    setHidKeymap(nextMap)
    setHidStatusMsg(`已清除「${describeHidTarget(target)}」的按鍵綁定`)
  }

  const handleExportHidKeymap = () => {
    const blob = new Blob([JSON.stringify(hidKeymap, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'dartslive-200s-keymap.json'
    a.click()
    URL.revokeObjectURL(url)
    setHidStatusMsg(`已匯出 ${hidBoundCount} 筆 200S 按鍵對應表！`)
  }

  const handleImportHidKeymap = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseHid200sKeymapJson(text)
      if (!parsed || Object.keys(parsed).length === 0) {
        setHidStatusMsg('匯入失敗：檔案格式不正確或無有效按鍵對應')
        return
      }
      saveHid200sKeymap(parsed)
      setHidKeymap(parsed)
      setHidStatusMsg(
        `✓ 已匯入 ${Object.keys(parsed).length} 筆 200S 按鍵對應！`,
      )
    } catch {
      setHidStatusMsg('匯入失敗：無法讀取 JSON 檔案')
    }
  }

  const handleClearHidKeymap = () => {
    saveHid200sKeymap({})
    setHidKeymap({})
    setHidLearningTarget(null)
    setHidWizardQueue([])
    setHidWizardIndex(0)
    setHidStatusMsg('已清除所有 200S 按鍵綁定')
  }

  const handleSimulateHit = (hit: DartHit) => {
    // In 200S HID mode on the setup/calibration page, clicking a virtual board segment
    // can arm single-segment calibration directly!
    if (
      selectedMode === 'hid200s' &&
      activeView === 'board' &&
      hidBoardClickBinds &&
      hit.ring !== 'MISS'
    ) {
      setHidWizardQueue([])
      setHidWizardIndex(0)
      setHidLearningTarget({
        type: 'HIT',
        number: hit.number,
        ring: hit.ring,
      })
      setHidStatusMsg(
        `等待輸入：請現在戳一下 200S 實靶的「${hit.label}」來綁定！`,
      )
      return
    }
    const rawHex =
      hit.code !== undefined
        ? formatBytesHex([0xa1, 0x03, hit.code, 0x00, 0x00])
        : undefined
    handleBoardEvent({
      type: 'HIT',
      hit,
      rawHex,
      source: 'mock',
      timestamp: Date.now(),
    })
  }

  const handleSimulateChange = () => {
    if (
      selectedMode === 'hid200s' &&
      activeView === 'board' &&
      hidBoardClickBinds
    ) {
      setHidWizardQueue([])
      setHidWizardIndex(0)
      setHidLearningTarget({ type: 'CHANGE' })
      setHidStatusMsg('等待輸入：請現在按一下 200S 實靶的「CHANGE 鍵」來綁定！')
      return
    }
    handleBoardEvent({
      type: 'CHANGE_BUTTON',
      rawHex: 'a1 03 54 00 00',
      source: 'mock',
      timestamp: Date.now(),
    })
  }

  const switchMode = (mode: ConnectionMode) => {
    if (mode !== selectedMode) {
      bleClientRef.current?.disconnect()
      setSelectedMode(mode)
      setHidLearningTarget(null)
      setHidWizardQueue([])
      if (mode === 'mock') {
        setConnection({
          mode: 'mock',
          status: 'connected',
          deviceName: '虛擬靶盤模擬器',
          detail: '點擊靶盤任一分區即可模擬命中',
        })
      } else if (mode === 'hid200s') {
        setConnection({
          mode: 'hid200s',
          status: 'connected',
          deviceName: 'DARTSLIVE-200S (HID)',
          detail: '已啟用藍牙鍵盤監聽（請先於系統藍牙配對 200S 並切換英文輸入法）',
        })
      } else {
        setConnection({
          mode,
          status: 'disconnected',
          detail: '點擊按鈕掃描 DARTSLIVE Home',
        })
      }
    }
  }

  const activeHit = lastEvent?.type === 'HIT' ? lastEvent.hit : null
  const roundTotal = useMemo(
    () => roundDarts.reduce((sum, hit) => sum + getHitScore(hit, fatBull), 0),
    [roundDarts, fatBull],
  )

  const webBleSupported = isWebBluetoothSupported()
  const secureContext = isSecureContextForBluetooth()

  const statusBadge = useMemo(() => {
    switch (connection.status) {
      case 'connected':
        return {
          text:
            connection.mode === 'mock'
              ? '虛擬模擬模式'
              : connection.mode === 'hid200s'
                ? `200S 鍵盤 (${hidBoundCount}格)`
                : `已連線 ${connection.deviceName ?? 'DARTSLIVE'}`,
          cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
        }
      case 'connecting':
        return {
          text: '連線中…',
          cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
        }
      case 'error':
        return {
          text: '連線異常',
          cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
        }
      default:
        return {
          text: '未連線實靶',
          cls: 'bg-slate-800 text-slate-400 border-slate-700',
        }
    }
  }, [connection, hidBoundCount])

  const copyLogs = async () => {
    const text = logs.map((l) => `[${l.time}] ${l.message}`).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopiedLogs(true)
      setTimeout(() => setCopiedLogs(false), 1800)
    } catch {
      // Ignore clipboard failure
    }
  }

  const triggerBluetoothScan = (scanAll = false) => {
    initSpeechVoices()
    void bleClientRef.current?.connect({ scanAll }).then(() => {
      void refreshRememberedDevices()
    })
  }

  const handleConnectRememberedDevice = (deviceId: string) => {
    initSpeechVoices()
    void bleClientRef.current?.connectToRememberedDevice(deviceId).then(() => {
      void refreshRememberedDevices()
    })
  }

  const toggleVoice = () => {
    const next = !voiceEnabled
    setVoiceEnabled(next)
    if (next) {
      speakEnglish('ready')
    } else if (isSpeechSupported()) {
      window.speechSynthesis.cancel()
    }
  }

  const cycleAutoAdvance = () => {
    const idx = AUTO_ADVANCE_OPTIONS.indexOf(
      autoAdvanceSec as (typeof AUTO_ADVANCE_OPTIONS)[number],
    )
    const next = AUTO_ADVANCE_OPTIONS[(idx + 1) % AUTO_ADVANCE_OPTIONS.length]
    setAutoAdvanceSec(next)
    setCountdownState(null)
    try {
      window.localStorage.setItem(AUTO_ADVANCE_STORAGE_KEY, String(next))
    } catch {
      // Ignore storage error
    }
  }

  // Keep phone/tablet screen awake while playing darts (Screen Wake Lock API)
  const wakeLockManagerRef = useRef<ScreenWakeLockManager | null>(null)
  useEffect(() => {
    const manager = new ScreenWakeLockManager(setWakeLockActive)
    wakeLockManagerRef.current = manager
    if (wakeLockEnabled) {
      void manager.enable()
    }
    return () => {
      void manager.disable()
      wakeLockManagerRef.current = null
    }
  }, [wakeLockEnabled])

  const toggleWakeLock = () => {
    const next = !wakeLockEnabled
    setWakeLockEnabled(next)
    try {
      window.localStorage.setItem(WAKE_LOCK_STORAGE_KEY, String(next))
    } catch {
      // Ignore storage error
    }
  }

  // Auto-advance countdown when 3 darts are thrown (or BUST) in Game or Free Practice
  const isGameWaitingChange = Boolean(
    activeView === 'games' &&
      match &&
      match.legWinnerIndex === null &&
      match.matchWinnerIndex === null &&
      match.activeLeg?.waitingForChange,
  )
  const isPracticeWaitingChange = Boolean(
    activeView === 'board' && roundDarts.length >= 3,
  )
  const waitToken = isGameWaitingChange && match?.activeLeg
    ? `g:${match.currentLegIndex}:${match.activeLeg.round}:${match.activeLeg.currentPlayerIndex}:${autoAdvanceSec}`
    : isPracticeWaitingChange
      ? `p:${roundNumber}:${autoAdvanceSec}`
      : ''

  const shouldAutoAdvance = autoAdvanceSec > 0 && waitToken !== ''
  const activeCountdown =
    shouldAutoAdvance && countdownState?.token === waitToken
      ? countdownState
      : null
  const autoAdvanceRemainingMs = shouldAutoAdvance
    ? (activeCountdown?.remainingMs ?? autoAdvanceSec * 1000)
    : null
  const autoAdvancePaused = activeCountdown?.paused ?? false

  const togglePauseAutoAdvance = () => {
    if (!shouldAutoAdvance) return
    setCountdownState({
      token: waitToken,
      remainingMs: autoAdvanceRemainingMs ?? autoAdvanceSec * 1000,
      paused: !autoAdvancePaused,
    })
  }

  useEffect(() => {
    if (!shouldAutoAdvance || autoAdvancePaused) return

    const startRemaining =
      activeCountdown && activeCountdown.remainingMs > 0
        ? activeCountdown.remainingMs
        : autoAdvanceSec * 1000
    const deadline = Date.now() + startRemaining

    const interval = window.setInterval(() => {
      const left = Math.max(0, deadline - Date.now())
      if (left <= 0) {
        window.clearInterval(interval)
        setCountdownState(null)
        if (isGameWaitingChange) {
          handleMatchNextPlayer()
        } else if (isPracticeWaitingChange) {
          if (soundEnabledRef.current) {
            playChangeSound()
          }
          roundDartsRef.current = []
          setRoundDarts([])
          setRoundAward(null)
          setActiveAward(null)
          setRoundNumber((n) => n + 1)
        }
      } else {
        setCountdownState({ token: waitToken, remainingMs: left, paused: false })
      }
    }, 100)

    return () => window.clearInterval(interval)
    // Re-arm timer only when waitToken, pause state, or configured seconds change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    shouldAutoAdvance,
    waitToken,
    autoAdvancePaused,
    autoAdvanceSec,
    isGameWaitingChange,
    isPracticeWaitingChange,
    handleMatchNextPlayer,
  ])

  const isInActiveGame = activeView === 'games' && match !== null

  const matchPlayerAvatars = useMemo(() => {
    if (!match) return []
    return match.config.players.map((name, idx) => {
      if (match.config.playerTracked?.[idx] === false) return undefined
      return findUserProfileByName(recordsStore.users, name)?.avatarDataUrl
    })
  }, [match, recordsStore.users])

  return (
    <div
      className={`${
        isInActiveGame ? 'h-dvh overflow-hidden' : 'min-h-screen'
      } relative bg-[#05060b] text-slate-100 flex flex-col selection:bg-cyan-400/30 selection:text-cyan-100`}
    >
      {/* React Bits Animated Aurora + Radial Dot-Grid Backdrop (Lobby / Records / Board) */}
      {!isInActiveGame && <AuroraBackdrop variant="lobby" fixed />}
      {/* Floating Arcade Award Banner */}
      <AwardOverlay
        award={activeAward?.award ?? null}
        score={activeAward?.score}
        pulseKey={activeAward?.key ?? 0}
      />

      {/* Match Start Live Rating Splash (shows briefly for ~3.4s) */}
      <MatchIntroSplash
        visible={introSplash !== null}
        title={introSplash?.title ?? ''}
        subtitle={introSplash?.subtitle ?? ''}
        players={introSplash?.players ?? []}
        onDismiss={dismissIntroSplash}
      />

      {/* 2-Player Coin Toss & Bull-Off / 3-4 Player Order Draw Modal */}
      {pendingStartConfig && (
        <FirstThrowModal
          key={pendingModalKey}
          pendingConfig={pendingStartConfig}
          bullOffHits={bullOffHits}
          soundEnabled={soundEnabled}
          onResetBullOffHits={() => setBullOffHits([])}
          onConfirmOrder={(reordered) => {
            setPendingStartConfig(null)
            setBullOffHits([])
            launchMatchNow(reordered)
          }}
          onCancel={() => {
            setPendingStartConfig(null)
            setBullOffHits([])
          }}
        />
      )}

      <SoundSettingsModal
        open={soundModalOpen}
        onClose={() => setSoundModalOpen(false)}
      />

      {/* PWA Install Guide & Android Tablet Diagnostics Modal */}
      {installGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          onClick={() => setInstallGuideOpen(false)}
        >
          <div
            className="rb-glass-panel w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-3xl border border-white/12 p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Download className="h-5 w-5 text-emerald-400" />
                <h3 className="text-base font-black text-white">
                  安裝 DARTSLIVE Home 應用程式
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInstallGuideOpen(false)}
                className="rounded-lg px-2 py-1 text-xs font-bold text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                關閉
              </button>
            </div>

            {installNotice && (
              <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-emerald-100 leading-relaxed">
                ✅ {installNotice}
              </div>
            )}

            {pwaDiag.isInAppBrowser && (
              <div className="rounded-xl border border-rose-500/50 bg-rose-500/15 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-rose-200 leading-relaxed">
                ⚠️ 偵測到你正在 LINE / FB 等內建瀏覽器開啟，內建瀏覽器無法安裝 App！請點下方「複製網址」改用 Chrome 瀏覽器開啟。
              </div>
            )}

            {/* Live PWA Environment Diagnostics */}
            <div className="grid grid-cols-3 gap-2 text-[11px] font-bold">
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-2.5 py-2 text-center">
                <div className="text-slate-400">HTTPS 安全</div>
                <div
                  className={
                    pwaDiag.isSecureContext
                      ? 'text-emerald-300 mt-0.5'
                      : 'text-rose-400 mt-0.5'
                  }
                >
                  {pwaDiag.isSecureContext ? '✓ 正常' : '✗ 非 HTTPS'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-2.5 py-2 text-center">
                <div className="text-slate-400">Service Worker</div>
                <div
                  className={
                    pwaDiag.swControlled
                      ? 'text-emerald-300 mt-0.5'
                      : 'text-amber-300 mt-0.5'
                  }
                >
                  {pwaDiag.swControlled ? '✓ 已啟用' : '⏳ 需重整啟用'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-2.5 py-2 text-center">
                <div className="text-slate-400">快速安裝事件</div>
                <div
                  className={
                    canNativeInstall
                      ? 'text-emerald-300 mt-0.5'
                      : 'text-slate-300 mt-0.5'
                  }
                >
                  {canNativeInstall ? '✓ 可直接安裝' : '改由選單安裝'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-3 space-y-1.5">
                <div className="font-bold text-emerald-300">
                  📱 Android 平板 / 手機 Chrome 安裝步驟
                </div>
                <ol className="list-decimal list-inside space-y-1 text-xs">
                  <li>
                    確認是使用 <strong>Chrome（一般分頁，非無痕模式）</strong> 開啟本網址。
                  </li>
                  <li>
                    點擊右上角 <code>⋮</code> 選單 → 點選{' '}
                    <strong>「加到主畫面」</strong>（或{' '}
                    <strong>「安裝應用程式」</strong>）→ 選擇{' '}
                    <strong>「安裝」</strong>。
                  </li>
                  <li className="text-amber-200">
                    <strong>
                      小米 / Redmi / OPPO / 聯想 / 華為平板如果點安裝「沒反應」或桌面沒圖示：
                    </strong>{' '}
                    請到平板「系統設定 → 應用程式 → Chrome → 權限管理」把{' '}
                    <strong>「桌面捷徑」</strong> 設為「一律允許」，再回來點一次安裝！
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-1">
                <div className="font-bold text-cyan-300">
                  💻 電腦版 Edge / Chrome
                </div>
                <p className="text-xs">
                  點擊網址列最右側的 <strong>「安裝應用程式」圖示</strong>，或點選單 → <strong>應用程式</strong> → <strong>將此網站安裝為應用程式</strong>。
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-1">
                <div className="font-bold text-amber-300">
                  🍎 iPhone / iPad Safari
                </div>
                <p className="text-xs">
                  點擊底部 <strong>分享圖示</strong> → 選擇 <strong>「加入主畫面」</strong>。
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {fullscreenSupported && (
                <button
                  type="button"
                  onClick={() => {
                    handleToggleFullscreen()
                    setInstallGuideOpen(false)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 transition"
                >
                  {fullscreenActive ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                  {fullscreenActive ? '離開全螢幕' : '直接全螢幕遊玩'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    ?.writeText(window.location.href)
                    .then(() => {
                      setCopiedUrl(true)
                      setTimeout(() => setCopiedUrl(false), 1800)
                    })
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 transition"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedUrl ? '已複製網址' : '複製網址'}
              </button>
              <button
                type="button"
                onClick={() => void forceRefreshPwaAssets()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                更新快取並重整
              </button>
              <button
                type="button"
                onClick={() => setInstallGuideOpen(false)}
                className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-700 transition"
              >
                知道了
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Navbar (hidden during active gameplay for clean full-screen arcade cabinet look) */}
      {!isInActiveGame && (
        <header className="shrink-0 sticky top-0 z-30 border-b border-white/[0.08] bg-[#070912]/75 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
          <div className="mx-auto max-w-7xl px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-600 flex items-center justify-center shadow-[0_0_22px_rgba(34,211,238,0.38)] ring-1 ring-white/20">
                <Radio className="h-5 w-5 text-white drop-shadow" />
              </div>
              <div className="hidden md:flex flex-col leading-none">
                <ShinyText className="text-sm font-black tracking-[0.14em] uppercase">
                  DARTSLIVE
                </ShinyText>
                <span className="text-[10px] font-semibold tracking-[0.18em] text-slate-400 uppercase mt-0.5">
                  HOME WEB
                </span>
              </div>
            </div>

            {/* Primary View Switcher */}
            <nav className="inline-flex rounded-xl bg-white/[0.04] p-1 border border-white/[0.08] backdrop-blur-md">
              <button
                type="button"
                onClick={() => setActiveView('games')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-bold transition-all ${
                  activeView === 'games'
                    ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.35)]'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                {match ? '對戰中' : '遊戲大廳'}
              </button>
              <button
                type="button"
                onClick={() => setActiveView('records')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-bold transition-all ${
                  activeView === 'records'
                    ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.35)]'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                玩家數據
              </button>
              <button
                type="button"
                onClick={() => setActiveView('board')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-bold transition-all ${
                  activeView === 'board'
                    ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.35)]'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <Bluetooth className="h-3.5 w-3.5" />
                連線 / 練靶
              </button>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {fullscreenSupported && (
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold active:scale-95 transition ${
                  fullscreenActive
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                }`}
                title="一鍵隱藏瀏覽器分頁列與網址列，進入真全螢幕模式"
              >
                {fullscreenActive ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                {fullscreenActive ? '離開全螢幕' : '全螢幕'}
              </button>
            )}

            {!isStandalone && (
              <button
                type="button"
                onClick={() => void handleInstallApp()}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold active:scale-95 transition ${
                  canNativeInstall
                    ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-100 hover:bg-emerald-500/35 shadow-sm shadow-emerald-500/20'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200'
                }`}
                title="安裝成獨立桌面 / 手機應用程式（全螢幕無網址列）"
              >
                <Download className="h-3.5 w-3.5 text-emerald-300" />
                安裝 App
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (
                  connection.status !== 'connected' &&
                  selectedMode === 'bluetooth' &&
                  webBleSupported &&
                  secureContext
                ) {
                  triggerBluetoothScan(false)
                } else {
                  setActiveView('board')
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition hover:brightness-110 ${statusBadge.cls}`}
              title="點擊連線實靶或查看藍牙設定"
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              {statusBadge.text}
            </button>

            {isWakeLockSupported() && (
              <button
                type="button"
                onClick={toggleWakeLock}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  !wakeLockEnabled
                    ? 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800'
                    : wakeLockActive
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                }`}
                title="防止手機與平板在投鏢期間自動休眠黑屏（Screen Wake Lock）"
              >
                <Sun
                  className={`h-3.5 w-3.5 ${
                    !wakeLockEnabled
                      ? 'text-slate-500'
                      : wakeLockActive
                        ? 'text-emerald-300'
                        : 'text-cyan-300'
                  }`}
                />
                {wakeLockEnabled ? '螢幕常亮' : '常亮：關'}
              </button>
            )}

            <button
              type="button"
              onClick={cycleAutoAdvance}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                autoAdvanceSec === 0
                  ? 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
              title="設定 3 鏢投完後自動進入下一輪的秒數（5s / 8s / 10s / 3s / 關閉）"
            >
              <Timer className="h-3.5 w-3.5 text-amber-300" />
              {autoAdvanceSec === 0 ? '自動換輪：關' : `自動：${autoAdvanceSec}s`}
            </button>

            <button
              type="button"
              onClick={toggleVoice}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                !voiceEnabled
                  ? 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800'
                  : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
              }`}
              title="開關英文語音報分"
            >
              {!voiceEnabled ? (
                <MicOff className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <Mic className="h-3.5 w-3.5 text-cyan-400" />
              )}
              {voiceEnabled ? '報分：開' : '報分：關'}
            </button>

            <button
              type="button"
              onClick={() => setSoundModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition"
              title="切換叮叮叮 / 啾啾啾音效或上傳自訂音檔"
            >
              <Sliders className="h-3.5 w-3.5 text-cyan-400" />
              音效
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition"
              title={soundEnabled ? '關閉音效' : '開啟音效'}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-cyan-400" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-500" />
              )}
            </button>
          </div>
        </div>
      </header>
      )}

      <main
        className={
          isInActiveGame
            ? 'w-full flex-1 min-h-0 overflow-hidden flex flex-col relative z-10'
            : 'mx-auto w-full max-w-7xl flex-1 px-4 py-5 space-y-5 relative z-10'
        }
      >
        {/* Compact one-tap BLE connect banner if disconnected (hidden in full-screen game since header has one-tap BLE badge) */}
        {!isInActiveGame &&
          selectedMode === 'bluetooth' &&
          webBleSupported &&
          secureContext &&
          connection.status !== 'connected' && (
            <button
              type="button"
              onClick={() => triggerBluetoothScan(false)}
              disabled={connection.status === 'connecting'}
              className="group relative overflow-hidden w-full rounded-2xl border border-cyan-400/35 bg-gradient-to-r from-cyan-500/15 via-sky-500/12 to-violet-500/15 backdrop-blur-xl px-4 py-3 text-left shadow-[0_8px_32px_rgba(6,182,212,0.14)] hover:border-cyan-300/60 hover:from-cyan-500/22 hover:to-violet-500/22 active:scale-[0.99] disabled:opacity-60 transition-all flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-cyan-400 to-sky-500 text-slate-950 flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.45)]">
                  <Bluetooth className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-bold text-white">
                    {connection.status === 'connecting'
                      ? '正在自動連線 DARTSLIVE Home…'
                      : '點一下掃描連線 DARTSLIVE Home（也可直接點靶盤試玩）'}
                  </div>
                </div>
              </div>
              <span className="rb-cta-shimmer relative overflow-hidden shrink-0 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.35)]">
                {connection.status === 'connecting' ? '連線中…' : '立即連線'}
              </span>
            </button>
          )}

        {/* === TAB 1: GAMES (Lobby or Active 01 / Cricket / Match) === */}
        {activeView === 'games' &&
          (match ? (
            <GamePlayView
              match={match}
              playerAvatars={matchPlayerAvatars}
              canUndo={undoStack.length > 0}
              activeHit={activeHit}
              hitPulseKey={hitPulseKey}
              turnTransition={turnTransition}
              deciderBullHits={bullOffHits}
              onResetDeciderBullHits={() => setBullOffHits([])}
              testedSegmentKeys={testedSegmentKeys}
              autoAdvanceSec={autoAdvanceSec}
              autoAdvanceRemainingMs={autoAdvanceRemainingMs}
              autoAdvancePaused={autoAdvancePaused}
              onTogglePauseAutoAdvance={togglePauseAutoAdvance}
              onThrowDart={(hit) => applyDartToActiveMatch(hit, undefined, 'mock')}
              onNextPlayer={handleMatchNextPlayer}
              onUndo={handleMatchUndo}
              onStartNextLeg={handleStartNextLeg}
              onSelectDeciderGame={handleSelectDeciderGame}
              onRematch={handleRematch}
              onExitToLobby={handleExitToLobby}
              systemControls={{
                connectionLabel: statusBadge.text,
                connectionCls: statusBadge.cls,
                onConnectionClick: () => {
                  if (
                    connection.status !== 'connected' &&
                    selectedMode === 'bluetooth' &&
                    webBleSupported &&
                    secureContext
                  ) {
                    triggerBluetoothScan(false)
                  } else {
                    setActiveView('board')
                  }
                },
                soundEnabled,
                onToggleSound: () => setSoundEnabled((v) => !v),
                onOpenSoundSettings: () => setSoundModalOpen(true),
                voiceEnabled,
                onToggleVoice: toggleVoice,
                onCycleAutoAdvance: cycleAutoAdvance,
                wakeLockSupported: isWakeLockSupported(),
                wakeLockEnabled,
                wakeLockActive,
                onToggleWakeLock: toggleWakeLock,
                fullscreenSupported,
                fullscreenActive,
                onToggleFullscreen: handleToggleFullscreen,
              }}
            />
          ) : (
            <GameLobby
              defaultFatBull={fatBull}
              savedUsers={recordsStore.users}
              onManageUsers={() => setActiveView('records')}
              onStartGame={handleStartGame}
            />
          ))}

        {/* === TAB 2: USER PROFILES & DAILY PRACTICE RECORDS === */}
        {activeView === 'records' && (
          <DailyRecordsView
            store={recordsStore}
            selectedUser={selectedUser}
            ratingStatsMode={ratingStatsMode}
            onChangeRatingStatsMode={handleChangeRatingStatsMode}
            onSelectUser={setSelectedUser}
            onAddUser={(name) =>
              updateRecordsStore((prev) => addUserProfile(prev, name))
            }
            onRenameUser={(userId, newName) =>
              updateRecordsStore((prev) =>
                renameUserProfile(prev, userId, newName),
              )
            }
            onDeleteUser={(userId) =>
              updateRecordsStore((prev) => deleteUserProfile(prev, userId))
            }
            onUpdateAvatar={(userId, avatarDataUrl) =>
              tryUpdateRecordsStore((prev) =>
                updateUserAvatar(prev, userId, avatarDataUrl),
              )
            }
            onUpdateSoundPreset={(userId, preset) =>
              tryUpdateRecordsStore((prev) =>
                updateUserSoundPreset(prev, userId, preset),
              )
            }
            onSetCustomSoundClip={(userId, slot, dataUrl) =>
              tryUpdateRecordsStore((prev) =>
                setUserCustomSoundClip(prev, userId, slot, dataUrl),
              )
            }
            onClearCustomSoundClip={(userId, slot) =>
              updateRecordsStore((prev) =>
                clearUserCustomSoundClip(prev, userId, slot),
              )
            }
            onClearAllCustomSounds={(userId) =>
              updateRecordsStore((prev) =>
                clearAllUserCustomSounds(prev, userId),
              )
            }
            onDeleteRecord={(recordId) =>
              updateRecordsStore((prev) => deleteSessionRecord(prev, recordId))
            }
            onImportStore={(imported) => {
              saveRecordsStore(imported)
              setRecordsStore(imported)
              if (imported.users[0]) {
                setSelectedUser(imported.users[0].name)
              }
            }}
          />
        )}

        {/* === TAB 3: CONNECTION & BLE INSPECTOR === */}
        {activeView === 'board' && (
          <>
            {/* Connection Mode Card */}
            <SpotlightCard
              spotlightColor={
                selectedMode === 'hid200s'
                  ? 'rgba(251, 191, 36, 0.16)'
                  : 'rgba(34, 211, 238, 0.16)'
              }
              activeBeam={connection.status === 'connected'}
              beamFrom="#22d3ee"
              beamTo="#10b981"
              className="rb-glass-panel rounded-3xl border border-white/[0.09] p-4 sm:p-5 shadow-[0_14px_45px_rgba(0,0,0,0.45)]"
            >
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="inline-flex flex-wrap rounded-xl bg-black/40 p-1 border border-white/[0.08] self-start gap-1">
                  <button
                    type="button"
                    onClick={() => switchMode('bluetooth')}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all ${
                      selectedMode === 'bluetooth'
                        ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.35)]'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <Bluetooth className="h-4 w-4" />
                    Home 藍牙 (BLE)
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('hid200s')}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all ${
                      selectedMode === 'hid200s'
                        ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <Keyboard className="h-4 w-4" />
                    200S 鍵盤 (HID)
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('mock')}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all ${
                      selectedMode === 'mock'
                        ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.35)]'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <Gamepad2 className="h-4 w-4" />
                    虛擬靶盤
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedMode === 'bluetooth' && (
                    <>
                      {connection.status === 'connected' ? (
                        <button
                          type="button"
                          onClick={() => bleClientRef.current?.disconnect()}
                          className="inline-flex items-center gap-2 rounded-xl bg-rose-500/20 border border-rose-500/40 px-4 py-2 text-sm font-semibold text-rose-300 hover:bg-rose-500/30 transition"
                        >
                          <BluetoothOff className="h-4 w-4" />
                          中斷藍牙連線
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => triggerBluetoothScan(false)}
                            disabled={connection.status === 'connecting'}
                            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition"
                          >
                            <Bluetooth className="h-4 w-4" />
                            掃描 DARTSLIVE Home
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerBluetoothScan(true)}
                            disabled={connection.status === 'connecting'}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50 transition"
                            title="僅用於除錯：顯示周遭所有 BLE 藍牙訊號（包含未命名 MAC address）"
                          >
                            進階：顯示全部裝置（含 MAC）
                          </button>
                        </>
                      )}
                    </>
                  )}

                  {selectedMode === 'hid200s' && (
                    <div className="flex flex-wrap items-center gap-2">
                      {hidLearningTarget ? (
                        <>
                          {hidWizardQueue.length > 0 && hidWizardIndex > 0 && (
                            <button
                              type="button"
                              onClick={prevHidWizardStep}
                              className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 transition"
                            >
                              ← 上一步（重設前一格）
                            </button>
                          )}
                          {hidWizardQueue.length > 0 && (
                            <button
                              type="button"
                              onClick={skipHidWizardStep}
                              className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 transition"
                            >
                              跳過此格
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={cancelHidLearning}
                            className="rounded-xl border border-rose-500/50 bg-rose-500/20 px-3.5 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/30 transition"
                          >
                            停止校正
                          </button>
                        </>
                      ) : (
                        <>
                          {hidBoundCount > 0 && hidUnboundQuickCount > 0 && (
                            <button
                              type="button"
                              onClick={() => startHidWizard(false, true)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs sm:text-sm font-black text-slate-950 hover:bg-amber-300 transition"
                            >
                              <Keyboard className="h-4 w-4" />
                              補綁未完成 (剩 {hidUnboundQuickCount} 格)
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => startHidWizard(false, false)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-black transition ${
                              hidBoundCount > 0 && hidUnboundQuickCount > 0
                                ? 'border border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                                : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            }`}
                          >
                            <Keyboard className="h-4 w-4" />
                            依序校正 (63格)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleArmSingleHidTarget({ type: 'CHANGE' })
                            }
                            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 transition"
                          >
                            綁定 CHANGE 鍵
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {selectedMode === 'mock' && (
                    <span className="text-xs text-slate-400">
                      點選下方靶盤任何分區即可即時模擬 DARTSLIVE Home 封包與音效
                    </span>
                  )}
                </div>
              </div>

              {selectedMode === 'bluetooth' &&
                (!webBleSupported || !secureContext) && (
                  <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                    <div>
                      {!webBleSupported
                        ? '目前瀏覽器不支援 Web Bluetooth（例如 iPhone / iPad Safari）。請改用 Android / 電腦版 Chrome・Edge，或在 iOS 使用 Bluefy 瀏覽器。'
                        : '目前頁面為非加密 HTTP，Web Bluetooth 僅支援 HTTPS 或 localhost。請改用 HTTPS 網址開啟。'}
                    </div>
                  </div>
                )}

              {connection.error && (
                <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  {connection.error}
                </div>
              )}

              {connection.detail && !connection.error && (
                <p className="mt-2.5 text-xs text-slate-400">
                  {connection.detail}
                </p>
              )}

              {selectedMode === 'bluetooth' &&
                isBluetoothGetDevicesSupported() &&
                secureContext && (
                  <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-200">
                        已記憶的目標靶機（自動過濾非目標與無名 MAC 裝置）
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={showNonTargetDevices}
                            onChange={(e) => {
                              const next = e.target.checked
                              setShowNonTargetDevices(next)
                              void refreshRememberedDevices(next)
                            }}
                            className="accent-cyan-400 rounded"
                          />
                          顯示其他已授權具名裝置
                        </label>
                        <button
                          type="button"
                          onClick={() => void refreshRememberedDevices()}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 transition"
                        >
                          <RefreshCw className="h-3 w-3" />
                          重新整理
                        </button>
                      </div>
                    </div>

                    {rememberedDevices.length === 0 ? (
                      <p className="text-[11px] text-slate-500">
                        尚無已記憶的目標靶機。首次配對請點上方「掃描 DARTSLIVE Home」（已自動過濾只顯示 DARTSLIVE / 目標 UUID 裝置），連線成功後就會記憶在此，下次直接點選即可重連！
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {rememberedDevices.map((dev) => (
                          <button
                            key={dev.id}
                            type="button"
                            disabled={connection.status === 'connecting'}
                            onClick={() =>
                              handleConnectRememberedDevice(dev.id)
                            }
                            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                              dev.connected
                                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                                : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/20'
                            }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                dev.connected
                                  ? 'bg-emerald-400'
                                  : 'bg-cyan-400'
                              }`}
                            />
                            <span>{dev.name}</span>
                            <span className="text-[10px] font-normal opacity-80">
                              {dev.connected ? '連線中' : '點此連線'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

              {selectedMode === 'hid200s' && (
                <div className="mt-3 space-y-3 rounded-xl border border-amber-400/35 bg-slate-950/80 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-amber-200">
                      DARTSLIVE-200S 藍牙鍵盤模式（iPad 原生 Safari / Chrome / 電腦皆可用）
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-mono font-bold text-emerald-300">
                        已綁定 {hidBoundCount} 格
                      </span>
                      <button
                        type="button"
                        onClick={handleExportHidKeymap}
                        disabled={hidBoundCount === 0}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40 transition"
                      >
                        <Download className="h-3 w-3" />
                        匯出對應表
                      </button>
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 transition">
                        <Upload className="h-3 w-3" />
                        匯入
                        <input
                          type="file"
                          accept="application/json"
                          className="hidden"
                          onChange={(e) => {
                            void handleImportHidKeymap(e.target.files?.[0])
                            e.target.value = ''
                          }}
                        />
                      </label>
                      {hidBoundCount > 0 && (
                        <button
                          type="button"
                          onClick={handleClearHidKeymap}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-400 hover:text-rose-300 transition"
                          title="清除全部 200S 按鍵綁定"
                        >
                          <Trash2 className="h-3 w-3" />
                          重設
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    ① 先關閉官方 App，在系統「設定 → 藍牙」直接配對連上{' '}
                    <strong className="text-slate-200">DARTSLIVE-200S</strong>
                    （建議切為英文輸入法）。② 直接戳實靶測試下方訊號偵測框；看到鍵碼跳出後，即可點上方「依序校正」或直接點下方虛擬靶盤任一格→戳實靶完成綁定！
                  </p>

                  {/* Active Calibration Prompt */}
                  {hidLearningTarget && (
                    <div className="rounded-xl border-2 border-amber-400 bg-amber-500/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 animate-pulse">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                          {hidWizardQueue.length > 0
                            ? `校正進度 ${hidWizardIndex + 1} / ${hidWizardQueue.length}`
                            : '單格快速綁定中'}
                        </div>
                        <div className="text-lg sm:text-xl font-black text-white">
                          請現在戳實靶：{describeHidTarget(hidLearningTarget)}
                        </div>
                      </div>
                      <span className="rounded-lg bg-slate-950/80 px-2.5 py-1 text-xs font-mono text-amber-300">
                        等待 200S 送出按鍵…
                      </span>
                    </div>
                  )}

                  {/* Live HID Key Signal Detector Box */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-slate-800 bg-slate-900/90 px-3.5 py-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        即時藍牙鍵盤訊號偵測（戳實靶即時顯示）
                      </div>
                      {hidLastCapture ? (
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-sm sm:text-base font-black text-cyan-300">
                            {hidLastCapture.signature}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            key=&quot;{hidLastCapture.key}&quot;
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              hidLastCapture.mappedTarget
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {hidLastCapture.mappedTarget
                              ? `→ ${describeHidTarget(hidLastCapture.mappedTarget)}`
                              : '尚未綁定'}
                          </span>
                        </div>
                      ) : (
                        <div className="mt-1 text-xs text-slate-500">
                          尚未收到按鍵訊號 — 請配對 200S 後直接戳一下靶面測試！
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          點擊下方虛擬靶盤動作
                        </div>
                        <div className="mt-0.5 text-xs text-slate-300">
                          {hidBoardClickBinds
                            ? '點任一格 → 立即進入該格綁定'
                            : '點任一格 → 模擬投鏢測試'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setHidBoardClickBinds((v) => !v)}
                        className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                          hidBoardClickBinds
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {hidBoardClickBinds ? '模式：單格綁定' : '模式：模擬投鏢'}
                      </button>
                    </div>
                  </div>

                  {hidStatusMsg && (
                    <div className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-200">
                      {hidStatusMsg}
                    </div>
                  )}

                  {/* Per-Segment Independent Keymap Editor (edit or clear any single cell without restarting!) */}
                  <Hid200sKeymapEditor
                    keymap={hidKeymap}
                    learningTarget={hidLearningTarget}
                    onSelectTargetForBind={handleArmSingleHidTarget}
                    onUnbindTarget={handleUnbindHidTarget}
                  />
                </div>
              )}

              {selectedMode === 'bluetooth' && (
                <p className="mt-2 text-[11px] text-slate-500">
                  支援機型：<strong className="text-slate-300">DARTSLIVE Home</strong>（BLE 低功耗藍牙，請勿先在系統藍牙配對佔用）；舊款 <strong className="text-amber-300">DARTSLIVE-200S</strong> 請切換上方「200S 鍵盤 (HID)」模式！
                </p>
              )}
            </SpotlightCard>

            {/* Free Practice Dartboard + Packet Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <SpotlightCard
                spotlightColor="rgba(34, 211, 238, 0.14)"
                className="lg:col-span-6 rb-glass-panel rounded-3xl border border-white/[0.09] p-4 sm:p-5 shadow-[0_14px_45px_rgba(0,0,0,0.45)]"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-200">
                      自由練靶與靶位驗證
                    </h2>
                    <select
                      value={
                        selectedUser === '__ALL__' ? '__NONE__' : selectedUser
                      }
                      onChange={(e) =>
                        setSelectedUser(
                          e.target.value === '__NONE__'
                            ? '__ALL__'
                            : e.target.value,
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-0.5 text-xs font-semibold text-cyan-300 focus:border-cyan-400 focus:outline-none"
                      title="選擇自由練靶要記錄在哪位玩家名下"
                    >
                      {recordsStore.users.length === 0 ? (
                        <option value="__NONE__">暫時試投（不紀錄）</option>
                      ) : (
                        <>
                          {recordsStore.users.map((u) => (
                            <option key={u.id} value={u.name}>
                              記錄給：{u.name}
                            </option>
                          ))}
                          <option value="__NONE__">暫時試投（不紀錄）</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFatBull((v) => !v)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                    >
                      Bull: {fatBull ? '50/50' : '25/50'}
                    </button>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-mono text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {testedSegmentKeys.size}/{TOTAL_SCORABLE_SEGMENTS}
                    </span>
                    {testedSegmentKeys.size > 0 && (
                      <button
                        type="button"
                        onClick={() => setTestedSegmentKeys(new Set())}
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition"
                        title="重置已測試標記"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <InteractiveDartboard
                  activeHit={activeHit}
                  roundDarts={roundDarts}
                  hitPulseKey={hitPulseKey}
                  fatBull={fatBull}
                  testedSegmentKeys={boardHighlightedKeys}
                  onSimulateHit={handleSimulateHit}
                  onSimulateChange={handleSimulateChange}
                />
              </SpotlightCard>

              <section className="lg:col-span-6 space-y-5">
                <SpotlightCard
                  spotlightColor="rgba(56, 189, 248, 0.18)"
                  className="rb-glass-panel rounded-3xl border border-white/[0.09] p-5 shadow-[0_14px_45px_rgba(0,0,0,0.45)]"
                >
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                    <span>最新感應事件</span>
                    <span className="font-mono">
                      {lastEvent ? formatTime(lastEvent.timestamp) : '--:--:--'}
                    </span>
                  </div>

                  <div
                    key={hitPulseKey}
                    className="animate-hit-pulse flex items-baseline justify-between gap-4 py-2"
                  >
                    <div>
                      <div className="text-4xl sm:text-5xl font-black tracking-tight text-cyan-400">
                        {lastEvent?.type === 'HIT'
                          ? lastEvent.hit.label
                          : lastEvent?.type === 'CHANGE_BUTTON'
                            ? 'CHANGE'
                            : lastEvent?.type === 'UNKNOWN_PACKET'
                              ? 'UNKNOWN'
                              : 'READY'}
                      </div>
                      <div className="mt-1 text-xs font-mono text-slate-400">
                        RAW HEX:{' '}
                        <span className="text-slate-200">
                          {lastEvent?.rawHex ?? '等待實靶封包或點擊靶盤…'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs uppercase tracking-wider text-slate-400">
                        Score
                      </div>
                      <div className="text-4xl sm:text-5xl font-black tabular-nums text-white">
                        {lastEvent?.type === 'HIT'
                          ? getHitScore(lastEvent.hit, fatBull)
                          : '--'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-300">
                          試投計分條 — Round {roundNumber}
                        </span>
                        {roundAward && (
                          <span className="rounded-full border border-amber-400/50 bg-amber-400/15 px-2 py-0.5 text-[11px] font-bold tracking-wide text-amber-200">
                            🏆 {roundAward.title}
                          </span>
                        )}
                        {isPracticeWaitingChange &&
                          autoAdvanceSec > 0 &&
                          autoAdvanceRemainingMs !== null && (
                            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-mono text-amber-200">
                              {Math.ceil(autoAdvanceRemainingMs / 1000)}s 後下一輪
                            </span>
                          )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-400">
                          合計：
                          <strong className="ml-1 text-base font-bold text-emerald-400 tabular-nums">
                            {roundTotal}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = roundDartsRef.current.slice(0, -1)
                            roundDartsRef.current = next
                            setRoundDarts(next)
                          }}
                          disabled={roundDarts.length === 0}
                          className="rounded-md border border-slate-700 px-2 py-0.5 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40 transition"
                        >
                          Undo
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      {[0, 1, 2].map((slot) => {
                        const dart = roundDarts[slot]
                        return (
                          <div
                            key={slot}
                            className={`rounded-xl border px-3 py-2.5 text-center transition ${
                              dart
                                ? 'border-cyan-500/40 bg-cyan-500/10'
                                : 'border-slate-800 bg-slate-950/60'
                            }`}
                          >
                            <div className="text-[11px] text-slate-500">
                              Dart {slot + 1}
                            </div>
                            <div className="mt-0.5 text-lg font-bold text-white">
                              {dart ? dart.shortLabel : '—'}
                            </div>
                            <div className="text-xs font-mono text-cyan-300">
                              {dart ? `+${getHitScore(dart, fatBull)}` : ''}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </SpotlightCard>

                {/* Diagnostic Log */}
                <div className="rb-glass-panel rounded-3xl border border-white/[0.09] p-4 space-y-3 shadow-[0_12px_36px_rgba(0,0,0,0.4)]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-cyan-400" />
                      <h2 className="text-sm font-semibold text-slate-200">
                        BLE 封包與診斷紀錄
                      </h2>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyLogs()}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:text-white transition"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copiedLogs ? '已複製' : '複製 Log'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLogs([])
                          setEventHistory([])
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:text-rose-300 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        清空
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 h-48 overflow-y-auto font-mono text-xs space-y-1">
                    {logs.length === 0 ? (
                      <div className="text-slate-500 space-y-1">
                        <p>尚無紀錄。</p>
                        <p>Service UUID: {DARTSLIVE_SERVICE_UUIDS[0]}</p>
                        <p>Notify UUID: {DARTSLIVE_NOTIFY_CHARACTERISTIC_UUID}</p>
                      </div>
                    ) : (
                      logs.map((entry) => (
                        <div
                          key={entry.id}
                          className="text-slate-300 leading-relaxed break-all"
                        >
                          <span className="text-slate-500 mr-2">
                            [{entry.time}]
                          </span>
                          <span>{entry.message}</span>
                        </div>
                      ))
                    )}
                  </div>

                  {eventHistory.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {eventHistory.slice(0, 12).map((ev, idx) => (
                        <span
                          key={`${ev.timestamp}-${idx}`}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-mono border ${
                            ev.type === 'HIT'
                              ? 'bg-slate-800 border-slate-700 text-cyan-300'
                              : ev.type === 'CHANGE_BUTTON'
                                ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                          }`}
                        >
                          {ev.type === 'HIT'
                            ? ev.hit.shortLabel
                            : ev.type === 'CHANGE_BUTTON'
                              ? 'CHG'
                              : `UNK:${ev.rawHex}`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </main>

      {/* Non-Commercial Research Disclaimer Footer (hidden during full-screen gameplay) */}
      {!isInActiveGame && (
        <footer className="relative z-10 shrink-0 border-t border-white/[0.07] bg-[#05060b]/80 backdrop-blur-md px-4 py-3 text-center text-[11px] text-slate-500 leading-relaxed">
          <div className="mx-auto max-w-5xl">
            <strong className="text-slate-400">免責聲明：</strong>
            本專案為個人技術研究與居家練鏢興趣作品，與 DARTSLIVE Co., Ltd.
            無任何官方關聯或授權關係，所有商標歸原權利人所有。
            <span className="text-amber-400/80 font-semibold">
              {' '}
              嚴禁任何形式之商業營利使用
            </span>
            ；本軟體依現況提供（AS-IS），使用者請自行承擔使用與本機資料保存風險。
          </div>
        </footer>
      )}
    </div>
  )
}
