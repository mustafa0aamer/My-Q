import React, { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Folder,
  GripVertical,
  Pause,
  Pencil,
  Play,
  Timer,
  X,
} from 'lucide-react'
import { getItemTracks, normalizeTracks } from '../core/scheduler'
import type {
  ImportanceLevel,
  ScheduledItem,
  SchedulingMode,
  UpdateItemInput,
} from '../core/types'
import type { Language, TranslationDict } from '../i18n/translations'
import { BidiText } from '../utils/bidi'
import { detectParagraphDirection, type TextDir } from '../utils/bidiCore'
import {
  formatDeadlineShort,
  formatEffortHours,
  formatFocusedDuration,
  formatSlackBadge,
} from '../utils/formatters'
import { DateTimePicker } from './DateTimePicker'
import { TrackTagsInput } from './TrackTagsInput'

export type DropIndicatorPosition = 'above' | 'below' | null

interface QueueCardProps {
  scheduled: ScheduledItem
  index: number
  totalItems: number
  mode: SchedulingMode
  t: TranslationDict
  lang: Language
  uiDir: TextDir
  existingTracks: string[]
  pomodoroEnabled: boolean
  isTimerActiveForCard: boolean
  isTimerRunning: boolean
  liveFocusedSeconds: number
  isDragging?: boolean
  dragOffsetY?: number
  dropIndicator?: DropIndicatorPosition
  onStartPointerDrag?: (index: number, clientY: number) => void
  onNudgeManual?: (fromIndex: number, toIndex: number) => void
  onToggleTimer: (id: string) => void
  onPop: (id: string) => void
  onDrop: (id: string) => void
  onUpdate: (id: string, patch: UpdateItemInput) => void
  onSelectTrack: (track: string) => void
}

const IMPORTANCE_LEVELS: readonly ImportanceLevel[] = [1, 2, 3, 4, 5] as const
const EFFORT_PRESETS = [0.25, 0.5, 1, 2, 4, 8] as const

export const QueueCard: React.FC<QueueCardProps> = ({
  scheduled,
  index,
  totalItems,
  mode,
  t,
  lang,
  uiDir,
  existingTracks,
  pomodoroEnabled,
  isTimerActiveForCard,
  isTimerRunning,
  liveFocusedSeconds,
  isDragging = false,
  dragOffsetY = 0,
  dropIndicator = null,
  onStartPointerDrag,
  onNudgeManual,
  onToggleTimer,
  onPop,
  onDrop,
  onUpdate,
  onSelectTrack,
}) => {
  const { item, rank, metrics } = scheduled
  const isHead = rank === 1
  const isManual = mode === 'manual'
  const itemTracks = getItemTracks(item)

  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(item.title)
  const [editNotes, setEditNotes] = useState(item.notes)
  const [editTracks, setEditTracks] = useState<string[]>(itemTracks)
  const [pendingTrack, setPendingTrack] = useState('')
  const [editImportance, setEditImportance] = useState<ImportanceLevel | null>(
    item.importance,
  )
  const [editEffort, setEditEffort] = useState(
    item.effortHours !== null ? String(item.effortHours) : '',
  )
  const [editDeadlineMs, setEditDeadlineMs] = useState<number | null>(
    item.deadline,
  )

  const openEditor = () => {
    setEditTitle(item.title)
    setEditNotes(item.notes)
    setEditTracks(getItemTracks(item))
    setPendingTrack('')
    setEditImportance(item.importance)
    setEditEffort(item.effortHours !== null ? String(item.effortHours) : '')
    setEditDeadlineMs(item.deadline)
    setEditing(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTitle.trim()) return

    const parsedEffort = editEffort.trim() ? Number(editEffort) : null
    const mergedTracks = normalizeTracks([...editTracks, pendingTrack])

    onUpdate(item.id, {
      title: editTitle.trim(),
      notes: editNotes.trim(),
      tracks: mergedTracks,
      importance: editImportance,
      effortHours:
        parsedEffort !== null && Number.isFinite(parsedEffort) && parsedEffort > 0
          ? parsedEffort
          : null,
      deadline: editDeadlineMs,
    })
    setEditing(false)
  }

  const slackTone =
    metrics.slackHours === null
      ? null
      : metrics.isOverdue || metrics.isSlackNegative
        ? 'danger'
        : metrics.slackHours <= 24
          ? 'warn'
          : 'normal'

  if (editing) {
    return (
      <article
        data-queue-index={index}
        className={`queue-card ${isHead ? 'is-head' : ''}`}
      >
        <form
          onSubmit={handleSave}
          className="params-drawer"
          style={{
            marginBlockStart: 0,
            paddingBlockStart: 0,
            borderBlockStart: 'none',
          }}
        >
          <div className="field-group params-field-full">
            <input
              type="text"
              className="text-control"
              dir={detectParagraphDirection(editTitle, uiDir)}
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label">{t.fieldTrack}</label>
            <TrackTagsInput
              tracks={editTracks}
              pendingInput={pendingTrack}
              onChangeTracks={setEditTracks}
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
                className={`choice-chip ${
                  editImportance === null ? 'active' : ''
                }`}
                onClick={() => setEditImportance(null)}
              >
                {t.noneDefault}
              </button>
              {IMPORTANCE_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`choice-chip ltr-num ${
                    editImportance === lvl ? 'active' : ''
                  }`}
                  onClick={() => setEditImportance(lvl)}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">{t.fieldEffort}</label>
            <div className="chip-picker">
              {EFFORT_PRESETS.map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  className={`choice-chip ${
                    Number(editEffort) === hrs ? 'active' : ''
                  }`}
                  onClick={() =>
                    setEditEffort(Number(editEffort) === hrs ? '' : String(hrs))
                  }
                >
                  {formatEffortHours(hrs, lang)}
                </button>
              ))}
            </div>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="0.01"
              dir="ltr"
              className="text-control"
              value={editEffort}
              onChange={(e) => setEditEffort(e.target.value)}
              placeholder={t.fieldEffortPlaceholder}
            />
          </div>

          <div className="field-group">
            <span className="field-label">{t.fieldDeadline}</span>
            <DateTimePicker
              value={editDeadlineMs}
              onChange={setEditDeadlineMs}
              lang={lang}
              t={t}
            />
          </div>

          <div className="field-group params-field-full">
            <label className="field-label">{t.fieldNotes}</label>
            <textarea
              className="text-control"
              dir={detectParagraphDirection(editNotes, uiDir)}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder={t.fieldNotesPlaceholder}
            />
          </div>

          <div
            className="params-field-full"
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.45rem',
            }}
          >
            <button
              type="button"
              className="btn"
              onClick={() => setEditing(false)}
            >
              {t.cancelBtn}
            </button>
            <button type="submit" className="btn btn-primary">
              {t.saveBtn}
            </button>
          </div>
        </form>
      </article>
    )
  }

  const cardClasses = [
    'queue-card',
    isHead ? 'is-head' : '',
    isDragging ? 'is-dragging' : '',
    dropIndicator === 'above' ? 'drop-above' : '',
    dropIndicator === 'below' ? 'drop-below' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <article
      id={`queue-item-${item.id}`}
      data-queue-index={index}
      className={cardClasses}
      style={
        isDragging
          ? { transform: `translateY(${dragOffsetY}px) scale(1.01)` }
          : undefined
      }
      onPointerDown={(e) => {
        if (!isManual || !onStartPointerDrag || e.pointerType !== 'mouse') return
        if (e.button !== 0) return
        const targetEl = e.target as HTMLElement
        if (targetEl.closest('button, input, textarea, select, a')) return
        e.preventDefault()
        onStartPointerDrag(index, e.clientY)
      }}
    >
      <div className="card-top-meta">
        <div className="card-meta-start">
          {isManual && (
            <>
              <button
                type="button"
                className="drag-handle-btn"
                title={t.dragHandleTitle}
                aria-label={t.dragHandleTitle}
                onPointerDown={(e) => {
                  if (!onStartPointerDrag) return
                  e.preventDefault()
                  e.stopPropagation()
                  onStartPointerDrag(index, e.clientY)
                }}
              >
                <GripVertical size={15} />
              </button>

              {totalItems > 1 && onNudgeManual && (
                <span className="manual-nudge-group">
                  <button
                    type="button"
                    className="nudge-btn"
                    disabled={index === 0}
                    title={t.moveUpTitle}
                    onClick={() => onNudgeManual(index, index - 1)}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="nudge-btn"
                    disabled={index === totalItems - 1}
                    title={t.moveDownTitle}
                    onClick={() => onNudgeManual(index, index + 1)}
                  >
                    <ArrowDown size={13} />
                  </button>
                </span>
              )}
            </>
          )}

          <span className={`rank-tag ${isHead ? 'head' : ''}`}>
            {isHead ? t.headBadge : `#${rank}`}
          </span>

          {itemTracks.map((tr) => (
            <button
              key={tr}
              type="button"
              className="meta-badge track"
              style={{ border: 'none' }}
              onClick={() => onSelectTrack(tr)}
            >
              <Folder size={12} />
              <BidiText as="span" text={tr} fallbackDir={uiDir} />
            </button>
          ))}

          {!metrics.hasExplicitParams && (
            <span className="meta-badge tail">{t.safeTailBadge}</span>
          )}
        </div>

        <div className="card-meta-end">
          {metrics.slackHours !== null && (
            <span
              className={`meta-badge ${
                slackTone === 'danger'
                  ? 'danger'
                  : slackTone === 'warn'
                    ? 'warn'
                    : ''
              }`}
            >
              <Clock size={12} />
              <span>
                {metrics.isOverdue
                  ? t.overdueBadge
                  : formatSlackBadge(metrics.slackHours, lang)}
              </span>
            </span>
          )}

          {item.deadline !== null && (
            <span className="meta-badge">
              {t.duePrefix} {formatDeadlineShort(item.deadline, lang)}
            </span>
          )}
        </div>
      </div>

      <BidiText
        as="h3"
        className="card-title"
        text={item.title}
        fallbackDir={uiDir}
      />

      {item.notes && (
        <BidiText
          as="div"
          className="card-notes"
          text={item.notes}
          fallbackDir={uiDir}
        />
      )}

      <div className="card-bottom-row">
        <div className="card-metrics-list">
          {(mode === 'atc' || mode === 'wspt') && (
            <span className="ltr-num">
              {mode === 'atc' ? 'ATC' : 'WSPT'}={metrics.score.toFixed(2)}
            </span>
          )}
          <span className="ltr-num">w={metrics.effectiveWeight}</span>
          <span className="ltr-num">
            p={formatEffortHours(metrics.effectiveEffortHours, 'en')}
          </span>
          {pomodoroEnabled && liveFocusedSeconds > 0 && (
            <span className="meta-badge" style={{ gap: 4 }}>
              <Timer size={12} />
              <span>{formatFocusedDuration(liveFocusedSeconds, lang)}</span>
            </span>
          )}
        </div>

        <div className="card-actions">
          {pomodoroEnabled && (
            <button
              id={`timer-item-${item.id}`}
              type="button"
              className={`btn btn-icon-only ${
                isTimerActiveForCard && isTimerRunning
                  ? 'btn-timer-active'
                  : 'btn-ghost'
              }`}
              title={
                isTimerActiveForCard
                  ? isTimerRunning
                    ? t.pomoPauseBtnTitle
                    : t.pomoResumeBtnTitle
                  : t.pomoStartBtnTitle
              }
              onClick={() => onToggleTimer(item.id)}
            >
              {isTimerActiveForCard && isTimerRunning ? (
                <Pause size={15} />
              ) : (
                <Play size={15} />
              )}
            </button>
          )}

          <button
            id={`edit-item-${item.id}`}
            type="button"
            className="btn btn-ghost btn-icon-only"
            title={t.editBtn}
            onClick={openEditor}
          >
            <Pencil size={15} />
          </button>

          <button
            id={`drop-item-${item.id}`}
            type="button"
            className="btn btn-drop"
            title={t.dropTitle}
            onClick={() => onDrop(item.id)}
          >
            <X size={15} />
            <span>{t.dropBtn}</span>
          </button>

          <button
            id={`pop-item-${item.id}`}
            type="button"
            className="btn btn-pop"
            title={t.popTitle}
            onClick={() => onPop(item.id)}
          >
            <Check size={15} />
            <span>{t.popBtn}</span>
          </button>
        </div>
      </div>
    </article>
  )
}
