import React from 'react'
import { Pause, Play, Repeat, SkipForward, Square } from 'lucide-react'
import {
  formatCountdownClock,
  type ActivePomodoroState,
} from '../core/pomodoro'
import type { QueueItem } from '../core/types'
import type { Language, TranslationDict } from '../i18n/translations'
import type { PomodoroSettings } from '../services/settings'
import { BidiText } from '../utils/bidi'
import type { TextDir } from '../utils/bidiCore'
import { formatFocusedDuration } from '../utils/formatters'

interface PomodoroBarProps {
  timer: ActivePomodoroState
  task: QueueItem | undefined
  settings: PomodoroSettings
  liveRemainingSec: number
  liveTotalFocusedOnTaskSec: number
  t: TranslationDict
  lang: Language
  uiDir: TextDir
  onPauseResume: () => void
  onSkipPhase: () => void
  onStop: () => void
}

export const PomodoroBar: React.FC<PomodoroBarProps> = ({
  timer,
  task,
  settings,
  liveRemainingSec,
  liveTotalFocusedOnTaskSec,
  t,
  lang,
  uiDir,
  onPauseResume,
  onSkipPhase,
  onStop,
}) => {
  const isBreak = timer.phase === 'break'
  const progressPct =
    timer.phaseTotalSec > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((timer.phaseTotalSec - liveRemainingSec) / timer.phaseTotalSec) *
              100,
          ),
        )
      : 0

  return (
    <section
      id="active-pomodoro-bar"
      className={`pomodoro-bar ${isBreak ? 'is-break' : ''}`}
      aria-label={t.pomoFeatureName}
    >
      <div className="pomodoro-info">
        <div className="pomodoro-badges">
          <span className={`pomo-phase-pill ${isBreak ? 'break' : ''}`}>
            {isBreak ? t.pomoPhaseBreak : t.pomoPhaseFocus}
          </span>

          {settings.autoLoop && (
            <span className="meta-badge">
              <Repeat size={11} />
              <span>{t.pomoLoopBadge}</span>
            </span>
          )}

          {liveTotalFocusedOnTaskSec > 0 && (
            <span className="meta-badge">
              {t.pomoWorkedPrefix}{' '}
              {formatFocusedDuration(liveTotalFocusedOnTaskSec, lang)}
            </span>
          )}
        </div>

        {task && (
          <div className="pomodoro-task-title">
            <BidiText as="span" text={task.title} fallbackDir={uiDir} />
          </div>
        )}
      </div>

      <div className="pomodoro-controls-group">
        <span className="pomodoro-clock">
          {formatCountdownClock(liveRemainingSec)}
        </span>

        <button
          id="pomo-pause-resume-btn"
          type="button"
          className="btn btn-primary btn-icon-only"
          title={timer.isRunning ? t.pomoPauseBtnTitle : t.pomoResumeBtnTitle}
          onClick={onPauseResume}
        >
          {timer.isRunning ? <Pause size={16} /> : <Play size={16} />}
        </button>

        <button
          id="pomo-skip-btn"
          type="button"
          className="btn btn-icon-only"
          title={t.pomoSkipBtnTitle}
          onClick={onSkipPhase}
        >
          <SkipForward size={15} />
        </button>

        <button
          id="pomo-stop-btn"
          type="button"
          className="btn btn-drop btn-icon-only"
          title={t.pomoStopBtnTitle}
          onClick={onStop}
        >
          <Square size={15} />
        </button>
      </div>

      <div className="pomodoro-progress-track" aria-hidden="true">
        <div
          className={`pomodoro-progress-fill ${isBreak ? 'break' : ''}`}
          style={{ width: `${progressPct.toFixed(1)}%` }}
        />
      </div>
    </section>
  )
}
