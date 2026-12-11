import { useEffect, useMemo, useState } from 'react'
import type { User } from 'firebase/auth'
import {
  BookOpen,
  Cloud,
  Languages,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import { ArchiveView } from './components/ArchiveView'
import { ModesGuideModal } from './components/ModesGuideModal'
import { QueueCard } from './components/QueueCard'
import { QuickPushBar } from './components/QuickPushBar'
import { SyncBackupModal } from './components/SyncBackupModal'
import { MODES_DOCUMENTATION } from './core/modesMeta'
import {
  applyItemUpdate,
  createQueueItem,
  extractDistinctTracks,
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
  batchUpsertCloudItems,
  buildSampleItems,
  deleteCloudItem,
  loadLocalItems,
  saveLocalItems,
  subscribeToCloudItems,
  upsertCloudItem,
} from './services/storage'
import { BidiText } from './utils/bidi'
import { detectParagraphDirection, type TextDir } from './utils/bidiCore'

const PREF_LANG_KEY = 'myq_pref_lang_v1'
const PREF_THEME_KEY = 'myq_pref_theme_v1'
const PREF_MODE_KEY = 'myq_pref_mode_v1'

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

  const [tab, setTab] = useState<ActiveTab>('queue')
  const [trackFilter, setTrackFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [guideOpen, setGuideOpen] = useState(false)
  const [syncModalOpen, setSyncModalOpen] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [localItems, setLocalItems] = useState<QueueItem[]>(() =>
    loadLocalItems(),
  )
  const [cloudItems, setCloudItems] = useState<QueueItem[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [firebaseEpoch, setFirebaseEpoch] = useState(0)

  const t = TRANSLATIONS[lang]
  const uiDir: TextDir = lang === 'ar' ? 'rtl' : 'ltr'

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

  // Refresh time every 60s so Slack & ATC indices stay live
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

  const items = user ? cloudItems : localItems

  const persistMutation = (
    mutatedItem: QueueItem,
    updater: (prev: QueueItem[]) => QueueItem[],
  ) => {
    if (user) {
      setCloudItems(updater)
      void upsertCloudItem(user.uid, mutatedItem)
    } else {
      setLocalItems((prev) => {
        const next = updater(prev)
        saveLocalItems(next)
        return next
      })
    }
  }

  const handlePush = (input: CreateItemInput) => {
    const created = createQueueItem(input, Date.now())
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
    const target = items.find((i) => i.id === id)
    if (!target) return
    const ts = Date.now()
    const resolved: QueueItem = {
      ...target,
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

  const handleLoadSamples = () => {
    const samples = buildSampleItems(Date.now())
    void handleImportItems(samples)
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

  const currentModeDoc = MODES_DOCUMENTATION[mode][lang]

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
                    <p>{t.emptyActiveBody}</p>
                    <button
                      type="button"
                      className="btn"
                      onClick={handleLoadSamples}
                    >
                      <Sparkles size={15} />
                      <span>{t.loadDemoBtn}</span>
                    </button>
                  </>
                ) : (
                  <h3>{t.emptySearchTitle}</h3>
                )}
              </div>
            ) : (
              <div className="queue-stream">
                {scheduled.map((entry) => (
                  <QueueCard
                    key={entry.item.id}
                    scheduled={entry}
                    mode={mode}
                    t={t}
                    lang={lang}
                    uiDir={uiDir}
                    existingTracks={distinctTracks}
                    onPop={(id) => handleResolve(id, 'completed')}
                    onDrop={(id) => handleResolve(id, 'dropped')}
                    onUpdate={handleUpdate}
                    onSelectTrack={(tr) =>
                      setTrackFilter((prev) => (prev === tr ? 'all' : tr))
                    }
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <ArchiveView
            items={items}
            t={t}
            lang={lang}
            uiDir={uiDir}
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
    </div>
  )
}

export default App
