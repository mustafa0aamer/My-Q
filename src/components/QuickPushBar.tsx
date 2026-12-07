import React, { useState } from 'react'
import { ChevronDown, ChevronUp, Plus, RotateCcw } from 'lucide-react'
import type { CreateItemInput, ImportanceLevel } from '../core/types'
import type { Language, TranslationDict } from '../i18n/translations'
import { detectParagraphDirection, type TextDir } from '../utils/bidiCore'
import {
  datetimeLocalToTimestamp,
  formatEffortHours,
  timestampToDatetimeLocal,
} from '../utils/formatters'

interface QuickPushBarProps {
  t: TranslationDict
  lang: Language
  uiDir: TextDir
  existingTracks: string[]
  activeTrackFilter: string | null
  onPush: (input: CreateItemInput) => void
}

const EFFORT_PRESETS = [0.25, 0.5, 1, 2, 4, 8] as const
const IMPORTANCE_LEVELS: readonly ImportanceLevel[] = [1, 2, 3, 4, 5] as const

export const QuickPushBar: React.FC<QuickPushBarProps> = ({
  t,
  lang,
  uiDir,
  existingTracks,
  activeTrackFilter,
  onPush,
}) => {
  const [title, setTitle] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [track, setTrack] = useState('')
  const [importance, setImportance] = useState<ImportanceLevel | null>(null)
  const [effortInput, setEffortInput] = useState('')
  const [deadlineInput, setDeadlineInput] = useState('')
  const [notes, setNotes] = useState('')

  const resetOptionalParams = () => {
    setTrack('')
    setImportance(null)
    setEffortInput('')
    setDeadlineInput('')
    setNotes('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return

    const parsedEffort = effortInput.trim() ? Number(effortInput) : null
    const defaultTrack =
      track.trim() ||
      (activeTrackFilter &&
      activeTrackFilter !== 'all' &&
      activeTrackFilter !== '__untracked__'
        ? activeTrackFilter
        : null)

    onPush({
      title: trimmed,
      notes: notes.trim(),
      track: defaultTrack,
      importance,
      effortHours:
        parsedEffort !== null && Number.isFinite(parsedEffort) && parsedEffort > 0
          ? parsedEffort
          : null,
      deadline: datetimeLocalToTimestamp(deadlineInput),
    })

    setTitle('')
    resetOptionalParams()
  }

  const applyDeadlineOffsetHours = (hoursFromNow: number) => {
    const target = Date.now() + hoursFromNow * 3_600_000
    setDeadlineInput(timestampToDatetimeLocal(target))
  }

  const hasAnyOptionalParam =
    track.trim().length > 0 ||
    importance !== null ||
    effortInput.trim().length > 0 ||
    deadlineInput.trim().length > 0 ||
    notes.trim().length > 0

  const titleDir = detectParagraphDirection(title, uiDir)
  const notesDir = detectParagraphDirection(notes, uiDir)
  const trackDir = detectParagraphDirection(track, uiDir)

  return (
    <form
      id="quick-push-form"
      className="push-panel"
      onSubmit={handleSubmit}
      aria-label="Quick Push"
    >
      <div className="push-main-row">
        <input
          id="quick-push-title-input"
          type="text"
          className="push-input"
          dir={titleDir}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t.pushPlaceholder}
          autoComplete="off"
        />
        <button
          id="quick-push-submit-btn"
          type="submit"
          className="btn btn-primary"
          disabled={!title.trim()}
        >
          <Plus size={16} />
          <span>{t.pushBtn}</span>
        </button>
      </div>

      <div className="push-sub-bar">
        <button
          id="quick-push-toggle-params-btn"
          type="button"
          className="btn btn-ghost"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          <span>{expanded ? t.paramsToggleClose : t.paramsToggleOpen}</span>
        </button>

        <div className="param-preview-chips">
          {importance !== null && (
            <span className="meta-badge ltr-num">w={importance}</span>
          )}
          {effortInput.trim() && Number(effortInput) > 0 && (
            <span className="meta-badge">
              p={formatEffortHours(Number(effortInput), lang)}
            </span>
          )}
          {track.trim() && <span className="meta-badge track">{track.trim()}</span>}
          {hasAnyOptionalParam && (
            <button
              id="quick-push-reset-params-btn"
              type="button"
              className="btn btn-ghost"
              onClick={resetOptionalParams}
              style={{ fontSize: '0.75rem', paddingBlock: '0.2rem' }}
            >
              <RotateCcw size={13} />
              <span>{t.clearParams}</span>
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="params-drawer">
          <div className="field-group">
            <label className="field-label" htmlFor="push-track-input">
              {t.fieldTrack}
            </label>
            <input
              id="push-track-input"
              type="text"
              className="text-control"
              dir={trackDir}
              value={track}
              onChange={(e) => setTrack(e.target.value)}
              placeholder={t.fieldTrackPlaceholder}
            />
            {existingTracks.length > 0 && (
              <div className="chip-picker">
                {existingTracks.slice(0, 6).map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    className={`choice-chip ${track === tr ? 'active' : ''}`}
                    onClick={() => setTrack(track === tr ? '' : tr)}
                  >
                    {tr}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="field-group">
            <span className="field-label">{t.fieldImportance}</span>
            <div className="chip-picker">
              <button
                type="button"
                className={`choice-chip ${importance === null ? 'active' : ''}`}
                onClick={() => setImportance(null)}
              >
                {t.noneDefault} (1)
              </button>
              {IMPORTANCE_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`choice-chip ltr-num ${
                    importance === lvl ? 'active' : ''
                  }`}
                  onClick={() =>
                    setImportance(importance === lvl ? null : lvl)
                  }
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="push-effort-input">
              {t.fieldEffort}
            </label>
            <div className="chip-picker">
              {EFFORT_PRESETS.map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  className={`choice-chip ${
                    Number(effortInput) === hrs ? 'active' : ''
                  }`}
                  onClick={() =>
                    setEffortInput(
                      Number(effortInput) === hrs ? '' : String(hrs),
                    )
                  }
                >
                  {formatEffortHours(hrs, lang)}
                </button>
              ))}
            </div>
            <input
              id="push-effort-input"
              type="number"
              inputMode="decimal"
              step="any"
              min="0.01"
              dir="ltr"
              className="text-control"
              value={effortInput}
              onChange={(e) => setEffortInput(e.target.value)}
              placeholder={t.fieldEffortPlaceholder}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="push-deadline-input">
              {t.fieldDeadline}
            </label>
            <div className="chip-picker">
              <button
                type="button"
                className="choice-chip ltr-num"
                onClick={() => applyDeadlineOffsetHours(24)}
              >
                +24h
              </button>
              <button
                type="button"
                className="choice-chip ltr-num"
                onClick={() => applyDeadlineOffsetHours(72)}
              >
                +3d
              </button>
              <button
                type="button"
                className="choice-chip ltr-num"
                onClick={() => applyDeadlineOffsetHours(168)}
              >
                +7d
              </button>
              {deadlineInput && (
                <button
                  type="button"
                  className="choice-chip"
                  onClick={() => setDeadlineInput('')}
                >
                  ✕
                </button>
              )}
            </div>
            <input
              id="push-deadline-input"
              type="datetime-local"
              dir="ltr"
              className="text-control"
              value={deadlineInput}
              onChange={(e) => setDeadlineInput(e.target.value)}
            />
          </div>

          <div className="field-group params-field-full">
            <label className="field-label" htmlFor="push-notes-input">
              {t.fieldNotes}
            </label>
            <textarea
              id="push-notes-input"
              className="text-control"
              dir={notesDir}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.fieldNotesPlaceholder}
            />
          </div>
        </div>
      )}
    </form>
  )
}
