import React from 'react'
import { Plus, X } from 'lucide-react'
import { normalizeTracks } from '../core/scheduler'
import { BidiText } from '../utils/bidi'
import { detectParagraphDirection, type TextDir } from '../utils/bidiCore'

interface TrackTagsInputProps {
  id?: string
  tracks: string[]
  pendingInput: string
  onChangeTracks: (next: string[]) => void
  onChangePendingInput: (next: string) => void
  existingTracks: string[]
  placeholder: string
  uiDir: TextDir
}

export const TrackTagsInput: React.FC<TrackTagsInputProps> = ({
  id,
  tracks,
  pendingInput,
  onChangeTracks,
  onChangePendingInput,
  existingTracks,
  placeholder,
  uiDir,
}) => {
  const commitPending = () => {
    const trimmed = pendingInput.trim()
    if (!trimmed) return
    const merged = normalizeTracks([...tracks, trimmed])
    onChangeTracks(merged)
    onChangePendingInput('')
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === '،') {
      if (pendingInput.trim()) {
        e.preventDefault()
        commitPending()
      } else if (e.key !== 'Enter') {
        e.preventDefault()
      }
      return
    }

    if (e.key === 'Backspace' && !pendingInput && tracks.length > 0) {
      onChangeTracks(tracks.slice(0, -1))
    }
  }

  const removeTrack = (target: string) => {
    onChangeTracks(tracks.filter((tr) => tr !== target))
  }

  const toggleExistingTrack = (tr: string) => {
    const exists = tracks.some((t) => t.toLowerCase() === tr.toLowerCase())
    if (exists) {
      onChangeTracks(
        tracks.filter((t) => t.toLowerCase() !== tr.toLowerCase()),
      )
    } else {
      onChangeTracks(normalizeTracks([...tracks, tr]))
    }
  }

  const inputDir = detectParagraphDirection(pendingInput, uiDir)

  return (
    <>
      <div className="tags-input-box">
        {tracks.map((tr) => (
          <span key={tr} className="tag-pill">
            <BidiText as="span" text={tr} fallbackDir={uiDir} />
            <button
              type="button"
              className="tag-pill-remove"
              onClick={() => removeTrack(tr)}
              aria-label={`Remove ${tr}`}
            >
              <X size={13} />
            </button>
          </span>
        ))}

        <input
          id={id}
          type="text"
          className="tags-inline-input"
          dir={inputDir}
          value={pendingInput}
          onChange={(e) => {
            const val = e.target.value
            if (val.includes(',') || val.includes('،')) {
              const merged = normalizeTracks([...tracks, val])
              onChangeTracks(merged)
              onChangePendingInput('')
            } else {
              onChangePendingInput(val)
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={tracks.length === 0 ? placeholder : '+'}
          autoComplete="off"
        />

        {pendingInput.trim().length > 0 && (
          <button
            type="button"
            className="tags-add-btn"
            onClick={commitPending}
            aria-label="Add track"
          >
            <Plus size={14} />
          </button>
        )}
      </div>

      {existingTracks.length > 0 && (
        <div className="chip-picker">
          {existingTracks.slice(0, 10).map((tr) => {
            const isSelected = tracks.some(
              (t) => t.toLowerCase() === tr.toLowerCase(),
            )
            return (
              <button
                key={tr}
                type="button"
                className={`choice-chip ${isSelected ? 'active' : ''}`}
                onClick={() => toggleExistingTrack(tr)}
              >
                <BidiText as="span" text={tr} fallbackDir={uiDir} />
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}
