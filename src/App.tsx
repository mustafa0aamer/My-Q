import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import {
  BookOpen,
  Cloud,
  Languages,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react'
import { ArchiveView } from './components/ArchiveView'
import { ModesGuideModal } from './components/ModesGuideModal'
import { PomodoroBar } from './components/PomodoroBar'
import { QueueCard, type DropIndicatorPosition } from './components/QueueCard'
import { QuickPushBar } from './components/QuickPushBar'
import { SettingsModal } from './components/SettingsModal'
import { SyncBackupModal } from './components/SyncBackupModal'
import { MODES_DOCUMENTATION } from './core/modesMeta'
import {
  advancePomodoro,
  formatCountdownClock,
  loadPersistedActiveTimer,
  pausePomodoro,
  resumePomodoro,
  savePersistedActiveTimer,
  skipPomodoroPhase,
  startPomodoroForItem,
  type ActivePomodoroState,
  type PomodoroAdvanceResult,
} from './core/pomodoro'
import {
  applyItemUpdate,
  computeManualReorderMutations,
  createQueueItem,
  extractDistinctTracks,
  MANUAL_ORDER_STEP,
  scheduleItems,
  UNTRACKED_FILTER_KEY,
} from './core/scheduler'
import {
  SCHEDULING_MODES,
  type CreateItemInput,
  type QueueItem,
  type SchedulingMode,
  type UpdateItemInput,
} from './core/types'
import { TRANSLATIONS, type Language } from './i18n/translations'
import { getFirebaseServices, subscribeToAuthState } from './services/firebase'
import {
  loadAppSettings,
  sanitizePomodoroSettings,
  saveAppSettings,
  type AppSettings,
  type PomodoroSettings,
} from './services/settings'
import {
  batchUpsertCloudItems,
  deleteCloudItem,
  loadLocalItems,
  saveLocalItems,
  subscribeToCloudItems,
  upsertCloudItem,
} from './services/storage'
import { BidiText } from './utils/bidi'
import { detectParagraphDirection, type TextDir } from './utils/bidiCore'
import {
  playBreakCompleteSound,
  playFocusCompleteSound,
  unlockNotificationAudio,
} from './utils/sound'

const PREF_LANG_KEY = 'myq_pref_lang_v1'
const PREF_THEME_KEY = 'myq_pref_theme_v1'
const PREF_MODE_KEY = 'myq_pref_mode_v1'
const DEFAULT_DOC_TITLE = 'My-Q · Operations Research Personal Queue'

type ActiveTab = 'queue' | 'archive'
type ThemeMode = 'light' | 'dark'

export function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem(PREF_LANG_KEY)
    return saved === 'en' || saved === 'ar' ? saved : 'ar'
  })

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(PREF_THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
  })

  const [mode, setMode] = useState<SchedulingMode>(() => {
    const saved = localStorage.getItem(PREF_MODE_KEY) as SchedulingMode | null
    return saved && SCHEDULING_MODES.includes(saved) ? saved : 'atc'
  })

  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings())
  const [activeTimer, setActiveTimer] = useState<ActivePomodoroState | null>(
    () => loadPersistedActiveTimer(),
  )

  const [tab, setTab] = useState<ActiveTab>('queue')
  const [trackFilter, setTrackFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [guideOpen, setGuideOpen] = useState(false)
  const [syncModalOpen, setSyncModalOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [dragState, setDragState] = useState<{
    fromIndex: number
    startY: number
    currentY: number
    hoverIndex: number
  } | null>(null)

  const [localItems, setLocalItems] = useState<QueueItem[]>(() =>
    loadLocalItems(),
  )
  const [cloudItems, setCloudItems] = useState<QueueItem[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [firebaseEpoch, setFirebaseEpoch] = useState(0)

  const t = TRANSLATIONS[lang]
  const uiDir: TextDir = lang === 'ar' ? 'rtl' : 'ltr'
  const items = user ? cloudItems : localItems

  // Mutable refs for race-free 1-second timer ticks & pointer drag
  const itemsRef = useRef<QueueItem[]>(items)
  const userRef = useRef<User | null>(user)
  const settingsRef = useRef<AppSettings>(settings)
  const timerRef = useRef<ActivePomodoroState | null>(activeTimer)
  const streamRef = useRef<HTMLDivElement | null>(null)
  const dragStateRef = useRef(dragState)

  useEffect(() => {
    itemsRef.current = items
    userRef.current = user
    settingsRef.current = settings
    timerRef.current = activeTimer
    dragStateRef.current = dragState
  }, [items, user, settings, activeTimer, dragState])

  // Sync document attributes (lang, dir, data-theme)
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = uiDir
    localStorage.setItem(PREF_LANG_KEY, lang)
  }, [lang, uiDir])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'dark' ? '#13171b' : '#f9f8f5',
      )
    }
    localStorage.setItem(PREF_THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem(PREF_MODE_KEY, mode)
  }, [mode])

  // Refresh scheduling clock every 60s so Slack & ATC indices stay live
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = subscribeToAuthState((nextUser) => {
      setUser(nextUser)
      if (!nextUser) {
        setCloudItems([])
      }
    })
    return unsub
  }, [firebaseEpoch])

  // Subscribe to Cloud Firestore when signed in
  useEffect(() => {
    if (!user) return
    const unsub = subscribeToCloudItems(user.uid, (nextItems) => {
      setCloudItems(nextItems)
    })
    return unsub
  }, [user])

  const persistMutation = useCallback(
    (
      mutatedItem: QueueItem,
      updater: (prev: QueueItem[]) => QueueItem[],
    ) => {
      const currentUser = userRef.current
      if (currentUser) {
        setCloudItems(updater)
        void upsertCloudItem(currentUser.uid, mutatedItem)
      } else {
        setLocalItems((prev) => {
          const next = updater(prev)
          saveLocalItems(next)
          return next
        })
      }
    },
    [],
  )

  const commitTimerAdvanceResult = useCallback(
    (itemId: string, result: PomodoroAdvanceResult) => {
      timerRef.current = result.nextState
      setActiveTimer(result.nextState)
      savePersistedActiveTimer(result.nextState)

      if (result.focusSecToFlush > 0 || result.sessionsToFlush > 0) {
        const target = itemsRef.current.find((i) => i.id === itemId)
        if (target) {
          const updated: QueueItem = {
            ...target,
            focusedSeconds:
              (target.focusedSeconds || 0) + result.focusSecToFlush,
            pomodoroSessions:
              (target.pomodoroSessions || 0) + result.sessionsToFlush,
            updatedAt: Date.now(),
          }
          persistMutation(updated, (prev) =>
            prev.map((i) => (i.id === itemId ? updated : i)),
          )
        }
      }

      if (result.completedPhase && settingsRef.current.pomodoro.soundEnabled) {
        if (result.completedPhase === 'focus') {
          playFocusCompleteSound()
        } else {
          playBreakCompleteSound()
        }
      }
    },
    [persistMutation],
  )

  const isTickerActive = Boolean(
    settings.pomodoro.enabled && activeTimer?.isRunning,
  )

  // 1-second wall-clock Pomodoro ticker + background tab visibility catch-up
  useEffect(() => {
    if (!isTickerActive) {
      return
    }

    const tick = () => {
      const cur = timerRef.current
      if (!cur || !cur.isRunning) return
      const res = advancePomodoro(
        cur,
        settingsRef.current.pomodoro,
        Date.now(),
        false,
      )
      commitTimerAdvanceResult(cur.itemId, res)
    }

    const intervalId = window.setInterval(tick, 1000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [isTickerActive, commitTimerAdvanceResult])

  // Update browser tab title with live countdown while active
  useEffect(() => {
    if (!settings.pomodoro.enabled || !activeTimer) {
      document.title = DEFAULT_DOC_TITLE
      return
    }
    const prefix = activeTimer.phase === 'break' ? '☕' : '▶'
    document.title = `${prefix} ${formatCountdownClock(
      activeTimer.remainingSecAtSync,
    )} · My-Q`
  }, [
    settings.pomodoro.enabled,
    activeTimer?.phase,
    activeTimer?.remainingSecAtSync,
    activeTimer,
  ])

  const handleUpdatePomodoroSettings = (patch: Partial<PomodoroSettings>) => {
    const nextPomodoro = sanitizePomodoroSettings({
      ...settings.pomodoro,
      ...patch,
    })

    // If user toggles Pomodoro feature OFF while a timer is running, pause & flush safely
    if (settings.pomodoro.enabled && !nextPomodoro.enabled && timerRef.current) {
      const cur = timerRef.current
      const paused = pausePomodoro(cur, settings.pomodoro, Date.now())
      commitTimerAdvanceResult(cur.itemId, paused)
    }

    const nextSettings: AppSettings = {
      ...settings,
      pomodoro: nextPomodoro,
    }
    settingsRef.current = nextSettings
    setSettings(nextSettings)
    saveAppSettings(nextSettings)
  }

  const handleToggleCardTimer = (itemId: string) => {
    unlockNotificationAudio()
    const now = Date.now()
    const cur = timerRef.current

    if (cur && cur.itemId === itemId) {
      if (cur.isRunning) {
        const paused = pausePomodoro(cur, settings.pomodoro, now)
        commitTimerAdvanceResult(cur.itemId, paused)
      } else {
        const resumed = resumePomodoro(cur, now)
        timerRef.current = resumed
        setActiveTimer(resumed)
        savePersistedActiveTimer(resumed)
      }
      return
    }

    // Flush previous task's worked seconds before switching to a different task
    if (cur) {
      const flushed = pausePomodoro(cur, settings.pomodoro, now)
      commitTimerAdvanceResult(cur.itemId, flushed)
    }

    const started = startPomodoroForItem(itemId, settings.pomodoro, now)
    timerRef.current = started
    setActiveTimer(started)
    savePersistedActiveTimer(started)
  }

  const handlePauseResumeBar = () => {
    unlockNotificationAudio()
    const cur = timerRef.current
    if (!cur) return
    handleToggleCardTimer(cur.itemId)
  }

  const handleSkipPhaseBar = () => {
    unlockNotificationAudio()
    const cur = timerRef.current
    if (!cur) return
    const skipped = skipPomodoroPhase(cur, settings.pomodoro, Date.now())
    commitTimerAdvanceResult(cur.itemId, skipped)
  }

  const handleStopBar = () => {
    const cur = timerRef.current
    if (!cur) return
    const flushed = advancePomodoro(cur, settings.pomodoro, Date.now(), true)
    commitTimerAdvanceResult(cur.itemId, {
      ...flushed,
      nextState: null,
      completedPhase: null,
    })
  }

  const handlePush = (input: CreateItemInput) => {
    let minManualOrder: number | null = null
    for (const it of items) {
      if (
        it.status === 'active' &&
        it.manualOrder !== null &&
        it.manualOrder !== undefined
      ) {
        if (minManualOrder === null || it.manualOrder < minManualOrder) {
          minManualOrder = it.manualOrder
        }
      }
    }

    const created = createQueueItem(
      {
        ...input,
        manualOrder:
          minManualOrder !== null
            ? minManualOrder - MANUAL_ORDER_STEP
            : null,
      },
      Date.now(),
    )
    setNowMs(Date.now())
    persistMutation(created, (prev) => [created, ...prev])
  }

  const handleUpdate = (id: string, patch: UpdateItemInput) => {
    const target = items.find((i) => i.id === id)
    if (!target) return
    const updated = applyItemUpdate(target, patch, Date.now())
    persistMutation(updated, (prev) =>
      prev.map((i) => (i.id === id ? updated : i)),
    )
  }

  const handleResolve = (id: string, status: 'completed' | 'dropped') => {
    const ts = Date.now()
    let extraFocusSec = 0
    let extraSessions = 0

    // If this task's timer is currently active, flush its worked seconds before Pop/Drop
    const cur = timerRef.current
    if (cur && cur.itemId === id) {
      const flushed = advancePomodoro(cur, settings.pomodoro, ts, true)
      extraFocusSec = flushed.focusSecToFlush
      extraSessions = flushed.sessionsToFlush
      timerRef.current = null
      setActiveTimer(null)
      savePersistedActiveTimer(null)
    }

    const target = items.find((i) => i.id === id)
    if (!target) return

    const resolved: QueueItem = {
      ...target,
      focusedSeconds: (target.focusedSeconds || 0) + extraFocusSec,
      pomodoroSessions: (target.pomodoroSessions || 0) + extraSessions,
      status,
      updatedAt: ts,
      resolvedAt: ts,
    }
    persistMutation(resolved, (prev) =>
      prev.map((i) => (i.id === id ? resolved : i)),
    )
  }

  const handleRestore = (id: string) => {
    const target = items.find((i) => i.id === id)
    if (!target) return
    const restored: QueueItem = {
      ...target,
      status: 'active',
      updatedAt: Date.now(),
      resolvedAt: null,
    }
    persistMutation(restored, (prev) =>
      prev.map((i) => (i.id === id ? restored : i)),
    )
  }

  const handleDeleteForever = (id: string) => {
    if (timerRef.current?.itemId === id) {
      timerRef.current = null
      setActiveTimer(null)
      savePersistedActiveTimer(null)
    }

    if (user) {
      setCloudItems((prev) => prev.filter((i) => i.id !== id))
      void deleteCloudItem(user.uid, id)
    } else {
      setLocalItems((prev) => {
        const next = prev.filter((i) => i.id !== id)
        saveLocalItems(next)
        return next
      })
    }
  }

  const handleImportItems = async (imported: QueueItem[]) => {
    const mergedMap = new Map<string, QueueItem>()
    for (const existing of items) mergedMap.set(existing.id, existing)
    for (const inc of imported) mergedMap.set(inc.id, inc)
    const merged = Array.from(mergedMap.values())

    if (user) {
      setCloudItems(merged)
      await batchUpsertCloudItems(user.uid, imported)
    } else {
      setLocalItems(merged)
      saveLocalItems(merged)
    }
  }

  const handleMigrateLocalToCloud = async () => {
    if (!user || localItems.length === 0) return
    await batchUpsertCloudItems(user.uid, localItems)
  }

  const activeItems = useMemo(
    () => items.filter((i) => i.status === 'active'),
    [items],
  )
  const archivedCount = items.length - activeItems.length

  const distinctTracks = useMemo(
    () => extractDistinctTracks(activeItems),
    [activeItems],
  )
  const hasUntrackedActive = useMemo(
    () => activeItems.some((i) => i.track === null),
    [activeItems],
  )

  const scheduled = useMemo(
    () =>
      scheduleItems(items, {
        mode,
        nowMs,
        trackFilter,
        searchQuery,
      }),
    [items, mode, nowMs, trackFilter, searchQuery],
  )

  const scheduledRef = useRef(scheduled)
  useEffect(() => {
    scheduledRef.current = scheduled
  }, [scheduled])

  const handleReorderManual = useCallback(
    (fromIndex: number, toIndex: number) => {
      const visibleItems = scheduledRef.current.map((s) => s.item)
      const mutations = computeManualReorderMutations(
        visibleItems,
        fromIndex,
        toIndex,
        Date.now(),
      )
      if (mutations.length === 0) return

      const mutationMap = new Map(mutations.map((m) => [m.id, m]))
      const applyAll = (prev: QueueItem[]) =>
        prev.map((it) => mutationMap.get(it.id) ?? it)

      const currentUser = userRef.current
      if (currentUser) {
        setCloudItems(applyAll)
        if (mutations.length === 1) {
          void upsertCloudItem(currentUser.uid, mutations[0])
        } else {
          void batchUpsertCloudItems(currentUser.uid, mutations)
        }
      } else {
        setLocalItems((prev) => {
          const next = applyAll(prev)
          saveLocalItems(next)
          return next
        })
      }
    },
    [],
  )

  const handleStartPointerDrag = useCallback(
    (index: number, clientY: number) => {
      setDragState({
        fromIndex: index,
        startY: clientY,
        currentY: clientY,
        hoverIndex: index,
      })
    },
    [],
  )

  const isDraggingActive = dragState !== null

  useEffect(() => {
    if (!isDraggingActive) return

    const onPointerMove = (e: PointerEvent) => {
      const cur = dragStateRef.current
      if (!cur) return

      if (e.clientY < 64) {
        window.scrollBy(0, -10)
      } else if (e.clientY > window.innerHeight - 64) {
        window.scrollBy(0, 10)
      }

      let nextHover = cur.fromIndex
      const container = streamRef.current
      if (container) {
        const cards = Array.from(
          container.querySelectorAll<HTMLElement>('[data-queue-index]'),
        )
        if (e.clientY >= cur.startY) {
          for (const el of cards) {
            const idx = Number(el.dataset.queueIndex)
            if (idx > cur.fromIndex) {
              const rect = el.getBoundingClientRect()
              if (e.clientY > rect.top + rect.height * 0.42) {
                nextHover = idx
              }
            }
          }
        } else {
          for (let i = cards.length - 1; i >= 0; i--) {
            const el = cards[i]
            const idx = Number(el.dataset.queueIndex)
            if (idx < cur.fromIndex) {
              const rect = el.getBoundingClientRect()
              if (e.clientY < rect.bottom - rect.height * 0.42) {
                nextHover = idx
              }
            }
          }
        }
      }

      setDragState((prev) =>
        prev
          ? {
              ...prev,
              currentY: e.clientY,
              hoverIndex: nextHover,
            }
          : null,
      )
    }

    const onPointerEnd = () => {
      const cur = dragStateRef.current
      setDragState(null)
      if (cur && cur.fromIndex !== cur.hoverIndex) {
        handleReorderManual(cur.fromIndex, cur.hoverIndex)
      }
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerEnd)
    window.addEventListener('pointercancel', onPointerEnd)

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerEnd)
      window.removeEventListener('pointercancel', onPointerEnd)
    }
  }, [isDraggingActive, handleReorderManual])

  const currentModeDoc = MODES_DOCUMENTATION[mode][lang]

  const timedTask = activeTimer
    ? items.find((i) => i.id === activeTimer.itemId)
    : undefined

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="top-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <div className="brand-mark-bars">
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="brand-titles">
            <h1>{t.appName}</h1>
            <p className="brand-subtitle">{t.appSubtitle}</p>
          </div>
        </div>

        <div className="header-actions">
          <button
            id="open-modes-guide-btn"
            type="button"
            className="btn"
            onClick={() => setGuideOpen(true)}
          >
            <BookOpen size={15} />
            <span>{t.modesGuideBtn}</span>
          </button>

          <button
            id="open-sync-modal-btn"
            type="button"
            className="btn"
            onClick={() => setSyncModalOpen(true)}
          >
            <span className={`sync-dot ${user ? 'online' : ''}`} />
            <Cloud size={15} />
            <span>
              {user
                ? t.syncBtnConnected
                : getFirebaseServices()
                  ? t.syncBtnReadySignIn
                  : t.syncBtnLocal}
            </span>
          </button>

          <button
            id="toggle-lang-btn"
            type="button"
            className="btn"
            title={t.langToggleTitle}
            onClick={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
          >
            <Languages size={15} />
            <span>{t.langToggleLabel}</span>
          </button>

          <button
            id="toggle-theme-btn"
            type="button"
            className="btn btn-icon-only"
            title={t.themeToggleTitle}
            onClick={() =>
              setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
            }
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <button
            id="open-settings-modal-btn"
            type="button"
            className="btn btn-icon-only"
            title={t.settingsBtnTitle}
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      <main>
        {/* O(1) Quick Push Bar */}
        <QuickPushBar
          t={t}
          lang={lang}
          uiDir={uiDir}
          existingTracks={extractDistinctTracks(items)}
          activeTrackFilter={trackFilter}
          onPush={handlePush}
        />

        {/* Active Pomodoro Session Bar (only visible when feature is ON and a timer is active) */}
        {settings.pomodoro.enabled && activeTimer && timedTask && (
          <PomodoroBar
            timer={activeTimer}
            task={timedTask}
            settings={settings.pomodoro}
            liveRemainingSec={activeTimer.remainingSecAtSync}
            liveTotalFocusedOnTaskSec={
              (timedTask.focusedSeconds || 0) +
              Math.floor(activeTimer.unflushedFocusSec)
            }
            t={t}
            lang={lang}
            uiDir={uiDir}
            onPauseResume={handlePauseResumeBar}
            onSkipPhase={handleSkipPhaseBar}
            onStop={handleStopBar}
          />
        )}

        {/* View Switcher (Active Queue vs Archive) */}
        <div className="view-tabs-row">
          <div className="segmented-tabs" role="tablist">
            <button
              id="tab-active-queue"
              type="button"
              role="tab"
              aria-selected={tab === 'queue'}
              className={`seg-tab ${tab === 'queue' ? 'active' : ''}`}
              onClick={() => setTab('queue')}
            >
              <span>{t.activeQueueTab}</span>
              <span className="count-pill">{activeItems.length}</span>
            </button>

            <button
              id="tab-archive"
              type="button"
              role="tab"
              aria-selected={tab === 'archive'}
              className={`seg-tab ${tab === 'archive' ? 'active' : ''}`}
              onClick={() => setTab('archive')}
            >
              <span>{t.archiveTab}</span>
              <span className="count-pill">{archivedCount}</span>
            </button>
          </div>
        </div>

        {tab === 'queue' ? (
          <>
            {/* Service Discipline / Scheduling Mode Bar */}
            <section className="modes-bar" aria-label={t.orderingModeLabel}>
              <div className="modes-header">
                <span className="modes-label">{t.orderingModeLabel}</span>
                <span className="modes-tagline">
                  <BidiText
                    as="span"
                    text={currentModeDoc.tagline}
                    fallbackDir={uiDir}
                  />
                </span>
              </div>

              <div className="modes-strip" role="radiogroup">
                {SCHEDULING_MODES.map((m) => {
                  const doc = MODES_DOCUMENTATION[m][lang]
                  return (
                    <button
                      key={m}
                      id={`mode-btn-${m}`}
                      type="button"
                      role="radio"
                      aria-checked={mode === m}
                      className={`mode-pill ${mode === m ? 'active' : ''}`}
                      onClick={() => setMode(m)}
                    >
                      {doc.shortLabel}
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Life Track Filter + Live Search */}
            <div className="filter-row">
              <div className="tracks-scroll">
                <button
                  type="button"
                  className={`track-chip ${
                    trackFilter === 'all' ? 'active' : ''
                  }`}
                  onClick={() => setTrackFilter('all')}
                >
                  {t.allTracks}
                </button>

                {distinctTracks.map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    className={`track-chip ${
                      trackFilter === tr ? 'active' : ''
                    }`}
                    onClick={() =>
                      setTrackFilter(trackFilter === tr ? 'all' : tr)
                    }
                  >
                    <BidiText as="span" text={tr} fallbackDir={uiDir} />
                  </button>
                ))}

                {hasUntrackedActive && distinctTracks.length > 0 && (
                  <button
                    type="button"
                    className={`track-chip ${
                      trackFilter === UNTRACKED_FILTER_KEY ? 'active' : ''
                    }`}
                    onClick={() =>
                      setTrackFilter(
                        trackFilter === UNTRACKED_FILTER_KEY
                          ? 'all'
                          : UNTRACKED_FILTER_KEY,
                      )
                    }
                  >
                    {t.untrackedLabel}
                  </button>
                )}
              </div>

              <div className="search-box">
                <Search size={14} className="search-icon" />
                <input
                  id="queue-search-input"
                  type="text"
                  className="search-input"
                  dir={detectParagraphDirection(searchQuery, uiDir)}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setSearchQuery('')}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Ordered Queue Stream */}
            {scheduled.length === 0 ? (
              <div className="empty-box">
                {activeItems.length === 0 ? (
                  <>
                    <h3>{t.emptyActiveTitle}</h3>
                    <p style={{ marginBlockEnd: 0 }}>{t.emptyActiveBody}</p>
                  </>
                ) : (
                  <h3 style={{ marginBlockEnd: 0 }}>{t.emptySearchTitle}</h3>
                )}
              </div>
            ) : (
              <div ref={streamRef} className="queue-stream">
                {scheduled.map((entry, idx) => {
                  const isCardTimed = activeTimer?.itemId === entry.item.id
                  const liveFocused =
                    (entry.item.focusedSeconds || 0) +
                    (isCardTimed && activeTimer
                      ? Math.floor(activeTimer.unflushedFocusSec)
                      : 0)

                  const isCardDragging = dragState?.fromIndex === idx
                  let dropIndicator: DropIndicatorPosition = null
                  if (
                    dragState &&
                    dragState.hoverIndex === idx &&
                    dragState.fromIndex !== idx
                  ) {
                    dropIndicator =
                      dragState.fromIndex < idx ? 'below' : 'above'
                  }

                  return (
                    <QueueCard
                      key={entry.item.id}
                      scheduled={entry}
                      index={idx}
                      totalItems={scheduled.length}
                      mode={mode}
                      t={t}
                      lang={lang}
                      uiDir={uiDir}
                      existingTracks={distinctTracks}
                      pomodoroEnabled={settings.pomodoro.enabled}
                      isTimerActiveForCard={isCardTimed}
                      isTimerRunning={Boolean(
                        isCardTimed && activeTimer?.isRunning,
                      )}
                      liveFocusedSeconds={liveFocused}
                      isDragging={isCardDragging}
                      dragOffsetY={
                        isCardDragging && dragState
                          ? dragState.currentY - dragState.startY
                          : 0
                      }
                      dropIndicator={dropIndicator}
                      onStartPointerDrag={handleStartPointerDrag}
                      onNudgeManual={handleReorderManual}
                      onToggleTimer={handleToggleCardTimer}
                      onPop={(id) => handleResolve(id, 'completed')}
                      onDrop={(id) => handleResolve(id, 'dropped')}
                      onUpdate={handleUpdate}
                      onSelectTrack={(tr) =>
                        setTrackFilter((prev) => (prev === tr ? 'all' : tr))
                      }
                    />
                  )
                })}
              </div>
            )}
          </>
        ) : (
          <ArchiveView
            items={items}
            t={t}
            lang={lang}
            uiDir={uiDir}
            pomodoroEnabled={settings.pomodoro.enabled}
            onRestore={handleRestore}
            onDeleteForever={handleDeleteForever}
          />
        )}
      </main>

      <ModesGuideModal
        open={guideOpen}
        activeMode={mode}
        lang={lang}
        uiDir={uiDir}
        t={t}
        onClose={() => setGuideOpen(false)}
        onSelectMode={(m) => {
          setMode(m)
          setTab('queue')
        }}
      />

      <SyncBackupModal
        open={syncModalOpen}
        t={t}
        user={user}
        items={items}
        localItemsCount={localItems.length}
        onClose={() => setSyncModalOpen(false)}
        onImportItems={handleImportItems}
        onMigrateLocalToCloud={handleMigrateLocalToCloud}
        onFirebaseReconfigured={() => setFirebaseEpoch((n) => n + 1)}
      />

      <SettingsModal
        open={settingsOpen}
        t={t}
        settings={settings}
        onUpdatePomodoro={handleUpdatePomodoroSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}

export default App
