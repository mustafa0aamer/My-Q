import React, { useState } from 'react'
import { Timer, Volume2, X } from 'lucide-react'
import type { TranslationDict } from '../i18n/translations'
import type { AppSettings, PomodoroSettings } from '../services/settings'
import {
  playFocusCompleteSound,
  unlockNotificationAudio,
} from '../utils/sound'

interface SettingsModalProps {
  open: boolean
  t: TranslationDict
  settings: AppSettings
  onUpdatePomodoro: (patch: Partial<PomodoroSettings>) => void
  onClose: () => void
}

const FOCUS_PRESETS = [15, 25, 30, 45, 60] as const
const BREAK_PRESETS = [0, 5, 10, 15] as const

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  t,
  settings,
  onUpdatePomodoro,
  onClose,
}) => {
  const { pomodoro } = settings
  const [focusDraft, setFocusDraft] = useState(String(pomodoro.focusMinutes))
  const [breakDraft, setBreakDraft] = useState(String(pomodoro.breakMinutes))

  if (!open) return null

  const handleFocusInput = (raw: string) => {
    setFocusDraft(raw)
    const num = Number(raw)
    if (Number.isFinite(num) && num >= 0.5) {
      onUpdatePomodoro({ focusMinutes: num })
    }
  }

  const handleBreakInput = (raw: string) => {
    setBreakDraft(raw)
    if (raw.trim() === '') return
    const num = Number(raw)
    if (Number.isFinite(num) && num >= 0) {
      onUpdatePomodoro({ breakMinutes: num })
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-dialog">
        <div className="modal-header">
          <h2 id="settings-modal-title">{t.settingsModalTitle}</h2>
          <button
            id="close-settings-modal-btn"
            type="button"
            className="btn btn-ghost btn-icon-only"
            onClick={onClose}
            title={t.closeModal}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p
            style={{
              margin: 0,
              fontSize: '0.84rem',
              color: 'var(--text-secondary)',
            }}
          >
            {t.settingsModalDesc}
          </p>

          {/* Modular Feature #1: Pomodoro & Task Timer */}
          <section className="feature-card" aria-label={t.pomoFeatureName}>
            <div className="feature-card-head">
              <div className="feature-card-info">
                <h3>
                  <Timer
                    size={16}
                    style={{
                      verticalAlign: 'text-bottom',
                      marginInlineEnd: 6,
                    }}
                  />
                  {t.pomoFeatureName}
                </h3>
                <p>{t.pomoFeatureDesc}</p>
              </div>

              <button
                id="toggle-feature-pomodoro"
                type="button"
                role="switch"
                aria-checked={pomodoro.enabled}
                className={`toggle-switch ${pomodoro.enabled ? 'checked' : ''}`}
                onClick={() =>
                  onUpdatePomodoro({ enabled: !pomodoro.enabled })
                }
              >
                <span className="toggle-knob" />
              </button>
            </div>

            {pomodoro.enabled && (
              <div className="feature-card-body">
                {/* Focus Duration */}
                <div className="field-group">
                  <label className="field-label" htmlFor="pomo-focus-mins">
                    {t.pomoFocusDurationLabel}
                  </label>
                  <div className="chip-picker">
                    {FOCUS_PRESETS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        className={`choice-chip ltr-num ${
                          pomodoro.focusMinutes === mins ? 'active' : ''
                        }`}
                        onClick={() => {
                          setFocusDraft(String(mins))
                          onUpdatePomodoro({ focusMinutes: mins })
                        }}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                  <input
                    id="pomo-focus-mins"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.5"
                    max="480"
                    dir="ltr"
                    className="text-control ltr-num"
                    value={focusDraft}
                    onChange={(e) => handleFocusInput(e.target.value)}
                  />
                </div>

                {/* Break Duration */}
                <div className="field-group">
                  <label className="field-label" htmlFor="pomo-break-mins">
                    {t.pomoBreakDurationLabel}
                  </label>
                  <div className="chip-picker">
                    {BREAK_PRESETS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        className={`choice-chip ${
                          mins > 0 ? 'ltr-num' : ''
                        } ${pomodoro.breakMinutes === mins ? 'active' : ''}`}
                        onClick={() => {
                          setBreakDraft(String(mins))
                          onUpdatePomodoro({ breakMinutes: mins })
                        }}
                      >
                        {mins === 0 ? t.pomoNoBreakChip : `${mins}m`}
                      </button>
                    ))}
                  </div>
                  <input
                    id="pomo-break-mins"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    max="240"
                    dir="ltr"
                    className="text-control ltr-num"
                    value={breakDraft}
                    onChange={(e) => handleBreakInput(e.target.value)}
                  />
                </div>

                {/* Auto-Loop Toggle */}
                <div className="setting-row-inline">
                  <div>
                    <strong>{t.pomoLoopLabel}</strong>
                    <span>{t.pomoLoopDesc}</span>
                  </div>
                  <button
                    id="toggle-pomo-autoloop"
                    type="button"
                    role="switch"
                    aria-checked={pomodoro.autoLoop}
                    className={`toggle-switch ${
                      pomodoro.autoLoop ? 'checked' : ''
                    }`}
                    onClick={() =>
                      onUpdatePomodoro({ autoLoop: !pomodoro.autoLoop })
                    }
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>

                {/* Sound Alert Toggle + Test Button */}
                <div className="setting-row-inline">
                  <div>
                    <strong>{t.pomoSoundLabel}</strong>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <button
                      type="button"
                      className="btn"
                      style={{ paddingBlock: '0.3rem', fontSize: '0.77rem' }}
                      onClick={() => {
                        unlockNotificationAudio()
                        playFocusCompleteSound()
                      }}
                    >
                      <Volume2 size={14} />
                      <span>{t.pomoTestSoundBtn}</span>
                    </button>
                    <button
                      id="toggle-pomo-sound"
                      type="button"
                      role="switch"
                      aria-checked={pomodoro.soundEnabled}
                      className={`toggle-switch ${
                        pomodoro.soundEnabled ? 'checked' : ''
                      }`}
                      onClick={() =>
                        onUpdatePomodoro({
                          soundEnabled: !pomodoro.soundEnabled,
                        })
                      }
                    >
                      <span className="toggle-knob" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
