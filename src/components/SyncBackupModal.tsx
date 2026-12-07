import React, { useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import { Cloud, Download, LogIn, LogOut, Upload, X } from 'lucide-react'
import type { QueueItem } from '../core/types'
import type { TranslationDict } from '../i18n/translations'
import {
  clearRuntimeFirebaseConfig,
  getFirebaseServices,
  hasRuntimeFirebaseConfig,
  saveRuntimeFirebaseConfig,
  signInWithGoogleAccount,
  signOutFromFirebase,
} from '../services/firebase'
import { parseBackupJson, serializeBackupJson } from '../services/storage'

interface SyncBackupModalProps {
  open: boolean
  t: TranslationDict
  user: User | null
  items: readonly QueueItem[]
  localItemsCount: number
  onClose: () => void
  onImportItems: (imported: QueueItem[]) => Promise<void>
  onMigrateLocalToCloud: () => Promise<void>
  onFirebaseReconfigured: () => void
}

export const SyncBackupModal: React.FC<SyncBackupModalProps> = ({
  open,
  t,
  user,
  items,
  localItemsCount,
  onClose,
  onImportItems,
  onMigrateLocalToCloud,
  onFirebaseReconfigured,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [configInput, setConfigInput] = useState('')
  const [feedback, setFeedback] = useState<{
    message: string
    isError: boolean
  } | null>(null)
  const [busy, setBusy] = useState(false)

  if (!open) return null

  const firebaseServices = getFirebaseServices()
  const isFirebaseReady = firebaseServices !== null

  const handleExport = () => {
    const json = serializeBackupJson(items)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const dateTag = new Date().toISOString().slice(0, 10)
    link.href = url
    link.download = `my-q-backup-${dateTag}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      setBusy(true)
      const text = await file.text()
      const imported = parseBackupJson(text)
      await onImportItems(imported)
      setFeedback({ message: `${t.importSuccessMsg} (${imported.length})`, isError: false })
    } catch {
      setFeedback({ message: t.importErrorMsg, isError: true })
    } finally {
      setBusy(false)
      e.target.value = ''
    }
  }

  const handleGoogleSignIn = async () => {
    try {
      setBusy(true)
      setFeedback(null)
      await signInWithGoogleAccount()
    } catch (err) {
      setFeedback({
        message: err instanceof Error ? err.message : 'Sign-in failed',
        isError: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const handleSaveConfig = () => {
    const ok = saveRuntimeFirebaseConfig(configInput)
    if (!ok) {
      setFeedback({
        message: 'Could not find valid apiKey & projectId in snippet.',
        isError: true,
      })
      return
    }
    setConfigInput('')
    setFeedback({ message: 'Firebase connected!', isError: false })
    onFirebaseReconfigured()
  }

  const handleClearConfig = () => {
    clearRuntimeFirebaseConfig()
    setFeedback(null)
    onFirebaseReconfigured()
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-dialog">
        <div className="modal-header">
          <h2 id="sync-modal-title">{t.syncModalTitle}</h2>
          <button
            id="close-sync-modal-btn"
            type="button"
            className="btn btn-ghost btn-icon-only"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {feedback && (
            <div className={`status-banner ${feedback.isError ? 'error' : ''}`}>
              {feedback.message}
            </div>
          )}

          {/* Cloud Sync Section */}
          <section className="guide-mode-section">
            <div className="guide-mode-head">
              <h3>
                <Cloud
                  size={16}
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: 6 }}
                />
                {t.firebaseSectionTitle}
              </h3>
            </div>

            {isFirebaseReady ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.84rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {t.firebaseReadyDesc}
                </p>

                {user ? (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.6rem',
                    }}
                  >
                    <div
                      className="ltr-num"
                      style={{
                        fontSize: '0.82rem',
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                      }}
                    >
                      {user.email ?? user.displayName ?? user.uid}
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {localItemsCount > 0 && (
                        <button
                          type="button"
                          className="btn btn-pop"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true)
                            await onMigrateLocalToCloud()
                            setBusy(false)
                          }}
                        >
                          <Upload size={15} />
                          <span>
                            {t.migrateLocalBtn} ({localItemsCount})
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn"
                        disabled={busy}
                        onClick={() => signOutFromFirebase()}
                      >
                        <LogOut size={15} />
                        <span>{t.signOutBtn}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      id="google-signin-btn"
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={handleGoogleSignIn}
                    >
                      <LogIn size={15} />
                      <span>{t.signInGoogleBtn}</span>
                    </button>

                    {hasRuntimeFirebaseConfig() && (
                      <button
                        type="button"
                        className="btn"
                        onClick={handleClearConfig}
                      >
                        {t.clearFirebaseConfigBtn}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.84rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {t.firebaseNotConfiguredDesc}
                </p>

                <textarea
                  dir="ltr"
                  className="text-control ltr-num"
                  style={{ minHeight: '95px', fontSize: '0.78rem' }}
                  value={configInput}
                  onChange={(e) => setConfigInput(e.target.value)}
                  placeholder={t.firebaseConfigPlaceholder}
                />

                <div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!configInput.trim()}
                    onClick={handleSaveConfig}
                  >
                    {t.saveFirebaseConfigBtn}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Portable JSON Backup Section */}
          <section className="guide-mode-section">
            <div className="guide-mode-head">
              <h3>{t.backupSectionTitle}</h3>
            </div>
            <p
              style={{
                margin: '0 0 0.75rem',
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
              }}
            >
              {t.backupSectionDesc}
            </p>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                id="export-json-btn"
                type="button"
                className="btn"
                onClick={handleExport}
              >
                <Download size={15} />
                <span>{t.exportJsonBtn}</span>
              </button>

              <button
                id="import-json-btn"
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} />
                <span>{t.importJsonBtn}</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
