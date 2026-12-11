import React, { useMemo, useState } from 'react'
import { Folder, RotateCcw, Search, Timer, Trash2, X } from 'lucide-react'
import { getItemTracks } from '../core/scheduler'
import type { QueueItem } from '../core/types'
import type { Language, TranslationDict } from '../i18n/translations'
import { BidiText } from '../utils/bidi'
import { detectParagraphDirection, type TextDir } from '../utils/bidiCore'
import { formatDeadlineShort, formatFocusedDuration } from '../utils/formatters'

interface ArchiveViewProps {
  items: readonly QueueItem[]
  t: TranslationDict
  lang: Language
  uiDir: TextDir
  pomodoroEnabled: boolean
  onRestore: (id: string) => void
  onDeleteForever: (id: string) => void
}

type ArchiveFilter = 'all' | 'completed' | 'dropped'

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  items,
  t,
  lang,
  uiDir,
  pomodoroEnabled,
  onRestore,
  onDeleteForever,
}) => {
  const [filter, setFilter] = useState<ArchiveFilter>('all')
  const [query, setQuery] = useState('')

  const archived = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items
      .filter((item) => {
        if (item.status === 'active') return false
        if (filter !== 'all' && item.status !== filter) return false
        if (q) {
          const inTitle = item.title.toLowerCase().includes(q)
          const inNotes = item.notes.toLowerCase().includes(q)
          const inTracks = getItemTracks(item).some((tr) =>
            tr.toLowerCase().includes(q),
          )
          if (!inTitle && !inNotes && !inTracks) return false
        }
        return true
      })
      .sort(
        (a, b) =>
          (b.resolvedAt ?? b.updatedAt) - (a.resolvedAt ?? a.updatedAt),
      )
  }, [items, filter, query])

  return (
    <section aria-label={t.archiveTab}>
      <div className="filter-row">
        <div className="tracks-scroll">
          <button
            type="button"
            className={`track-chip ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            {t.archiveAll}
          </button>
          <button
            type="button"
            className={`track-chip ${filter === 'completed' ? 'active' : ''}`}
            onClick={() => setFilter('completed')}
          >
            {t.archiveCompleted}
          </button>
          <button
            type="button"
            className={`track-chip ${filter === 'dropped' ? 'active' : ''}`}
            onClick={() => setFilter('dropped')}
          >
            {t.archiveDropped}
          </button>
        </div>

        <div className="search-box">
          <Search size={14} className="search-icon" />
          <input
            type="text"
            className="search-input"
            dir={detectParagraphDirection(query, uiDir)}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery('')}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {archived.length === 0 ? (
        <div className="empty-box">
          <h3>{t.emptyArchiveTitle}</h3>
          <p style={{ marginBlockEnd: 0 }}>{t.emptyArchiveBody}</p>
        </div>
      ) : (
        <div className="queue-stream">
          {archived.map((item) => {
            const itemTracks = getItemTracks(item)
            return (
              <article key={item.id} className="queue-card">
                <div className="card-top-meta">
                  <div className="card-meta-start">
                    <span
                      className={`meta-badge ${
                        item.status === 'dropped' ? 'warn' : ''
                      }`}
                    >
                      {item.status === 'completed'
                        ? t.statusCompleted
                        : t.statusDropped}
                    </span>
                    {itemTracks.map((tr) => (
                      <span key={tr} className="meta-badge track">
                        <Folder size={12} />
                        <BidiText as="span" text={tr} fallbackDir={uiDir} />
                      </span>
                    ))}
                  </div>

                  <div className="card-meta-end">
                    <span className="meta-badge">
                      {formatDeadlineShort(
                        item.resolvedAt ?? item.updatedAt,
                        lang,
                      )}
                    </span>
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
                    {item.importance !== null && (
                      <span className="ltr-num">w={item.importance}</span>
                    )}
                    {item.effortHours !== null && (
                      <span className="ltr-num">p={item.effortHours}h</span>
                    )}
                    {pomodoroEnabled && item.focusedSeconds > 0 && (
                      <span className="meta-badge" style={{ gap: 4 }}>
                        <Timer size={12} />
                        <span>
                          {formatFocusedDuration(item.focusedSeconds, lang)}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="card-actions">
                    <button
                      type="button"
                      className="btn btn-drop btn-icon-only"
                      title={t.deleteForeverBtn}
                      onClick={() => onDeleteForever(item.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => onRestore(item.id)}
                    >
                      <RotateCcw size={14} />
                      <span>{t.restoreBtn}</span>
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
