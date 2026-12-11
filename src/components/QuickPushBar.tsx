import React, { useState } from 'react'
import { ChevronDown, ChevronUp, Plus, RotateCcw } from 'lucide-react'
import { normalizeTracks } from '../core/scheduler'
import type { CreateItemInput, ImportanceLevel } from '../core/types'
import type { Language, TranslationDict } from '../i18n/translations'
import { detectParagraphDirection, type TextDir } from '../utils/bidiCore'
import { formatDeadlineShort, formatEffortHours } from '../utils/formatters'
import { DateTimePicker } from './DateTimePicker'
import { TrackTagsInput } from './TrackTagsInput'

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
  const [tracks, setTracks] = useState<string[]>([])
  const [pendingTrack, setPendingTrack] = useState('')
  const [importance, setImportance] = useState<ImportanceLevel | null>(null)
  const [effortInput, setEffortInput] = useState('')
  const [deadlineMs, setDeadlineMs] = useState<number | null>(null)
  const [notes, setNotes] = useState('')

  const resetOptionalParams = () => {
    setTracks([])
    setPendingTrack('')
    setImportance(null)
    setEffortInput('')
    setDeadlineMs(null)
    setNotes('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return

    const parsedEffort = effortInput.trim() ? Number(effortInput) : null
    const explicitTracks = normalizeTracks([...tracks, pendingTrack])

    const finalTracks =
      explicitTracks.length > 0
        ? explicitTracks
        : activeTrackFilter &&
            activeTrackFilter !== 'all' &&
            activeTrackFilter !== '__untracked__'
          ? [activeTrackFilter]
          : []

    onPush({
      title: trimmed,
      notes: notes.trim(),
      tracks: finalTracks,
      importance,
      effortHours:
        parsedEffort !== null && Number.isFinite(parsedEffort) && parsedEffort > 0
          ? parsedEffort
          : null,
      deadline: deadlineMs,
    })

    setTitle('')
    resetOptionalParams()
  }

  const previewTracks = normalizeTracks([...tracks, pendingTrack])

  const hasAnyOptionalParam =
    previewTracks.length > 0 ||
    importance !== null ||
    effortInput.trim().length > 0 ||
    deadlineMs !== null ||
    notes.trim().length > 0

  const titleDir = detectParagraphDirection(title, uiDir)
  const notesDir = detectParagraphDirection(notes, uiDir)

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
            <span className="meta-badge ltr-num">
              p={formatEffortHours(Number(effortInput), 'en')}
            </span>
          )}
          {deadlineMs !== null && (
            <span className="meta-badge">
              {formatDeadlineShort(deadlineMs, lang)}
            </span>
          )}
          {previewTracks.map((tr) => (
            <span key={tr} className="meta-badge track">
              {tr}
            </span>
          ))}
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
            <TrackTagsInput
              id="push-track-input"
              tracks={tracks}
              pendingInput={pendingTrack}
              onChangeTracks={setTracks}
              onChangePendingInput={setPendingTrack}
              existingTracks={existingTracks}
              placeholder={t.fieldTrackPlaceholder}
              uiDir={uiDir}
            />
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
            <span className="field-label">{t.fieldDeadline}</span>
            <DateTimePicker
              id="push-deadline-picker-btn"
              value={deadlineMs}
              onChange={setDeadlineMs}
              lang={lang}
              t={t}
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
