import React, { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react'
import type { Language, TranslationDict } from '../i18n/translations'

interface DateTimePickerProps {
  id?: string
  value: number | null
  onChange: (nextTimestampMs: number | null) => void
  lang: Language
  t: TranslationDict
}

interface CalendarCell {
  year: number
  month: number
  day: number
  outsideMonth: boolean
}

const WEEKDAYS_AR = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'] as const
const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const

const TIME_PRESETS = [
  { labelAr: '9:00 ص', labelEn: '9:00 AM', hour24: 9, minute: 0 },
  { labelAr: '12:00 م', labelEn: '12:00 PM', hour24: 12, minute: 0 },
  { labelAr: '6:00 م', labelEn: '6:00 PM', hour24: 18, minute: 0 },
  { labelAr: '11:59 م', labelEn: '11:59 PM', hour24: 23, minute: 59 },
] as const

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => i)

function createDefaultDeadline(): Date {
  const now = new Date()
  const target = new Date(now)
  if (now.getHours() === 23 && now.getMinutes() >= 50) {
    target.setDate(target.getDate() + 1)
  }
  target.setHours(23, 59, 0, 0)
  return target
}

function buildCalendarCells(year: number, month: number): CalendarCell[] {
  const firstOfMonth = new Date(year, month, 1)
  const startDayOfWeek = firstOfMonth.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const daysInPrevMonth = new Date(year, month, 0).getDate()

  const cells: CalendarCell[] = []

  const prevMonthDate = new Date(year, month - 1, 1)
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    cells.push({
      year: prevMonthDate.getFullYear(),
      month: prevMonthDate.getMonth(),
      day: daysInPrevMonth - i,
      outsideMonth: true,
    })
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      year,
      month,
      day: d,
      outsideMonth: false,
    })
  }

  const nextMonthDate = new Date(year, month + 1, 1)
  let nextDay = 1
  while (cells.length % 7 !== 0) {
    cells.push({
      year: nextMonthDate.getFullYear(),
      month: nextMonthDate.getMonth(),
      day: nextDay++,
      outsideMonth: true,
    })
  }

  return cells
}

function formatFullDateTime(ts: number, lang: Language): string {
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ts))
  } catch {
    return new Date(ts).toLocaleString()
  }
}

function formatRelativeDelta(
  targetMs: number,
  nowMs: number,
  lang: Language,
): string {
  const diffHours = (targetMs - nowMs) / 3_600_000
  const sign = diffHours >= 0 ? 1 : -1
  const absH = Math.abs(diffHours)

  if (absH < 1) {
    const mins = Math.max(1, Math.round(absH * 60))
    if (lang === 'ar') {
      return sign >= 0 ? `بعد ${mins} د` : `منذ ${mins} د`
    }
    return sign >= 0 ? `In ${mins}m` : `${mins}m ago`
  }

  if (absH >= 24) {
    const days = Math.floor(absH / 24)
    const remH = Math.round(absH - days * 24)
    if (lang === 'ar') {
      const base = remH > 0 ? `${days}ي و ${remH}س` : `${days} يوم`
      return sign >= 0 ? `بعد ${base}` : `متأخر ${base}`
    }
    const base = remH > 0 ? `${days}d ${remH}h` : `${days}d`
    return sign >= 0 ? `In ${base}` : `${base} ago`
  }

  const h = absH.toFixed(1)
  if (lang === 'ar') {
    return sign >= 0 ? `بعد ${h} ساعة` : `متأخر ${h} ساعة`
  }
  return sign >= 0 ? `In ${h}h` : `${h}h ago`
}

export const DateTimePicker: React.FC<DateTimePickerProps> = ({
  id,
  value,
  onChange,
  lang,
  t,
}) => {
  const [open, setOpen] = useState(false)
  const [refDate, setRefDate] = useState<Date>(() => new Date())
  const [draftDate, setDraftDate] = useState<Date>(() =>
    value !== null ? new Date(value) : createDefaultDeadline(),
  )
  const [viewYear, setViewYear] = useState<number>(() => draftDate.getFullYear())
  const [viewMonth, setViewMonth] = useState<number>(() => draftDate.getMonth())

  const openPicker = () => {
    const now = new Date()
    const initial = value !== null ? new Date(value) : createDefaultDeadline()
    setRefDate(now)
    setDraftDate(initial)
    setViewYear(initial.getFullYear())
    setViewMonth(initial.getMonth())
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const cells = useMemo(
    () => buildCalendarCells(viewYear, viewMonth),
    [viewYear, viewMonth],
  )

  const monthHeaderLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
        month: 'long',
        year: 'numeric',
      }).format(new Date(viewYear, viewMonth, 1))
    } catch {
      return `${viewYear}-${viewMonth + 1}`
    }
  }, [viewYear, viewMonth, lang])

  const shiftMonth = (delta: number) => {
    const shifted = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(shifted.getFullYear())
    setViewMonth(shifted.getMonth())
  }

  const selectCalendarDay = (cell: CalendarCell) => {
    const next = new Date(draftDate)
    next.setFullYear(cell.year, cell.month, cell.day)
    setDraftDate(next)
    setViewYear(cell.year)
    setViewMonth(cell.month)
  }

  const applyQuickDayOffset = (daysFromToday: number) => {
    const next = new Date()
    next.setDate(next.getDate() + daysFromToday)
    if (value !== null) {
      const prev = new Date(draftDate)
      next.setHours(prev.getHours(), prev.getMinutes(), 0, 0)
    } else {
      next.setHours(23, 59, 0, 0)
    }
    setDraftDate(next)
    setViewYear(next.getFullYear())
    setViewMonth(next.getMonth())
  }

  const applyTonightPreset = () => {
    const next = new Date()
    next.setHours(23, 59, 0, 0)
    setDraftDate(next)
    setViewYear(next.getFullYear())
    setViewMonth(next.getMonth())
  }

  const applyInlineOffsetHours = (hoursFromNow: number) => {
    onChange(Date.now() + hoursFromNow * 3_600_000)
  }

  const setExactTime24 = (hour24: number, minute: number) => {
    const next = new Date(draftDate)
    next.setHours(hour24, minute, 0, 0)
    setDraftDate(next)
  }

  const currentHour24 = draftDate.getHours()
  const isPm = currentHour24 >= 12
  const currentHour12 = currentHour24 % 12 === 0 ? 12 : currentHour24 % 12
  const currentMinute = draftDate.getMinutes()

  const handleHour12Change = (newHour12: number) => {
    const base = newHour12 === 12 ? 0 : newHour12
    const hour24 = isPm ? base + 12 : base
    setExactTime24(hour24, currentMinute)
  }

  const handlePeriodChange = (nextPm: boolean) => {
    if (nextPm === isPm) return
    const hour24 = nextPm
      ? (currentHour24 % 12) + 12
      : currentHour24 % 12
    setExactTime24(hour24, currentMinute)
  }

  const today = refDate
  const weekdays = lang === 'ar' ? WEEKDAYS_AR : WEEKDAYS_EN
  const PrevIcon = lang === 'ar' ? ChevronRight : ChevronLeft
  const NextIcon = lang === 'ar' ? ChevronLeft : ChevronRight

  return (
    <>
      <div className="chip-picker">
        <button
          type="button"
          className="choice-chip ltr-num"
          onClick={() => applyInlineOffsetHours(24)}
        >
          +24h
        </button>
        <button
          type="button"
          className="choice-chip ltr-num"
          onClick={() => applyInlineOffsetHours(72)}
        >
          +3d
        </button>
        <button
          type="button"
          className="choice-chip ltr-num"
          onClick={() => applyInlineOffsetHours(168)}
        >
          +7d
        </button>
      </div>

      <div className="dtp-trigger-row">
        <button
          id={id}
          type="button"
          className={`dtp-trigger-btn ${value === null ? 'is-empty' : ''}`}
          onClick={openPicker}
        >
          <span className="dtp-trigger-content">
            <Calendar size={15} />
            <span>
              {value !== null
                ? formatFullDateTime(value, lang)
                : t.pickDateTimePlaceholder}
            </span>
          </span>
        </button>

        {value !== null && (
          <button
            type="button"
            className="btn btn-icon-only"
            title={t.dtpClearBtn}
            onClick={() => onChange(null)}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {open &&
        createPortal(
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={t.dtpModalTitle}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false)
            }}
          >
            <div className="dtp-dialog">
              <div className="modal-header" style={{ padding: '0.8rem 1.05rem' }}>
                <h2 style={{ fontSize: '0.95rem' }}>{t.dtpModalTitle}</h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon-only"
                  onClick={() => setOpen(false)}
                >
                  <X size={17} />
                </button>
              </div>

              <div className="dtp-body">
                {/* Smart Day Presets */}
                <div className="chip-picker">
                  <button
                    type="button"
                    className="choice-chip"
                    onClick={applyTonightPreset}
                  >
                    {t.dtpPresetTonight}
                  </button>
                  <button
                    type="button"
                    className="choice-chip"
                    onClick={() => applyQuickDayOffset(1)}
                  >
                    {t.dtpPresetTomorrow}
                  </button>
                  <button
                    type="button"
                    className="choice-chip"
                    onClick={() => applyQuickDayOffset(3)}
                  >
                    {t.dtpPreset3Days}
                  </button>
                  <button
                    type="button"
                    className="choice-chip"
                    onClick={() => applyQuickDayOffset(7)}
                  >
                    {t.dtpPresetNextWeek}
                  </button>
                </div>

                {/* Month Navigation */}
                <div>
                  <div className="dtp-month-bar" style={{ marginBlockEnd: '0.55rem' }}>
                    <span className="dtp-month-title">{monthHeaderLabel}</span>
                    <div className="dtp-month-nav">
                      <button
                        type="button"
                        className="btn btn-icon-only"
                        style={{ paddingBlock: '0.28rem' }}
                        onClick={() => shiftMonth(-1)}
                      >
                        <PrevIcon size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        style={{ paddingBlock: '0.28rem', fontSize: '0.76rem' }}
                        onClick={() => applyQuickDayOffset(0)}
                      >
                        {t.dtpTodayBtn}
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon-only"
                        style={{ paddingBlock: '0.28rem' }}
                        onClick={() => shiftMonth(1)}
                      >
                        <NextIcon size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Calendar Grid */}
                  <div className="dtp-weekdays">
                    {weekdays.map((wd) => (
                      <span key={wd}>{wd}</span>
                    ))}
                  </div>

                  <div className="dtp-days-grid">
                    {cells.map((cell, idx) => {
                      const isSelected =
                        draftDate.getFullYear() === cell.year &&
                        draftDate.getMonth() === cell.month &&
                        draftDate.getDate() === cell.day
                      const isToday =
                        today.getFullYear() === cell.year &&
                        today.getMonth() === cell.month &&
                        today.getDate() === cell.day

                      return (
                        <button
                          key={`${cell.year}-${cell.month}-${cell.day}-${idx}`}
                          type="button"
                          className={`dtp-day-cell ${
                            cell.outsideMonth ? 'outside' : ''
                          } ${isToday ? 'today' : ''} ${
                            isSelected ? 'selected' : ''
                          }`}
                          onClick={() => selectCalendarDay(cell)}
                        >
                          {cell.day}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Visual Time Selector */}
                <div className="dtp-time-box">
                  <div className="dtp-time-header">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={13} />
                      {t.dtpTimeSectionLabel}
                    </span>
                    <span className="dtp-preview-text">
                      {formatRelativeDelta(
                        draftDate.getTime(),
                        refDate.getTime(),
                        lang,
                      )}
                    </span>
                  </div>

                  <div className="chip-picker">
                    {TIME_PRESETS.map((tp) => {
                      const active =
                        currentHour24 === tp.hour24 && currentMinute === tp.minute
                      return (
                        <button
                          key={`${tp.hour24}:${tp.minute}`}
                          type="button"
                          className={`choice-chip ${active ? 'active' : ''}`}
                          onClick={() => setExactTime24(tp.hour24, tp.minute)}
                        >
                          {lang === 'ar' ? tp.labelAr : tp.labelEn}
                        </button>
                      )
                    })}
                  </div>

                  <div className="dtp-time-controls">
                    <div className="dtp-clock-selects">
                      <select
                        aria-label="Hour"
                        className="dtp-select"
                        value={currentHour12}
                        onChange={(e) => handleHour12Change(Number(e.target.value))}
                      >
                        {HOURS_12.map((h) => (
                          <option key={h} value={h}>
                            {String(h).padStart(2, '0')}
                          </option>
                        ))}
                      </select>
                      <span style={{ fontWeight: 700 }}>:</span>
                      <select
                        aria-label="Minute"
                        className="dtp-select"
                        value={currentMinute}
                        onChange={(e) =>
                          setExactTime24(currentHour24, Number(e.target.value))
                        }
                      >
                        {MINUTES_60.map((m) => (
                          <option key={m} value={m}>
                            {String(m).padStart(2, '0')}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="dtp-period-toggle">
                      <button
                        type="button"
                        className={`dtp-period-btn ${!isPm ? 'active' : ''}`}
                        onClick={() => handlePeriodChange(false)}
                      >
                        {t.dtpAm}
                      </button>
                      <button
                        type="button"
                        className={`dtp-period-btn ${isPm ? 'active' : ''}`}
                        onClick={() => handlePeriodChange(true)}
                      >
                        {t.dtpPm}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="dtp-footer">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    onChange(null)
                    setOpen(false)
                  }}
                >
                  {t.dtpClearBtn}
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onChange(draftDate.getTime())
                    setOpen(false)
                  }}
                >
                  {t.dtpConfirmBtn}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
