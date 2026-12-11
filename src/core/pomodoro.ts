import type { PomodoroSettings } from '../services/settings'

export type PomodoroPhase = 'focus' | 'break'

export interface ActivePomodoroState {
  itemId: string
  phase: PomodoroPhase
  isRunning: boolean
  phaseTotalSec: number
  remainingSecAtSync: number
  lastSyncedAtMs: number | null
  unflushedFocusSec: number
  unflushedSessions: number
}

export interface PomodoroAdvanceResult {
  nextState: ActivePomodoroState | null
  completedPhase: PomodoroPhase | null
  focusSecToFlush: number
  sessionsToFlush: number
}

const ACTIVE_TIMER_STORAGE_KEY = 'myq_active_pomodoro_v1'

export function startPomodoroForItem(
  itemId: string,
  settings: PomodoroSettings,
  nowMs: number,
): ActivePomodoroState {
  const focusSec = Math.max(1, Math.round(settings.focusMinutes * 60))
  return {
    itemId,
    phase: 'focus',
    isRunning: true,
    phaseTotalSec: focusSec,
    remainingSecAtSync: focusSec,
    lastSyncedAtMs: nowMs,
    unflushedFocusSec: 0,
    unflushedSessions: 0,
  }
}

/**
 * Pure wall-clock advancement of an active Pomodoro/Timer session.
 * Resistant to browser background tab throttling while safely capping a single
 * hibernation gap to at most completing the current phase (preventing phantom
 * hours if a laptop lid is closed overnight).
 */
export function advancePomodoro(
  state: ActivePomodoroState,
  settings: PomodoroSettings,
  nowMs: number,
  forceFlush: boolean = false,
): PomodoroAdvanceResult {
  if (!state.isRunning || state.lastSyncedAtMs === null) {
    if (forceFlush) {
      const wholeSec = Math.round(state.unflushedFocusSec)
      const sess = state.unflushedSessions
      return {
        nextState: {
          ...state,
          unflushedFocusSec: 0,
          unflushedSessions: 0,
        },
        completedPhase: null,
        focusSecToFlush: wholeSec,
        sessionsToFlush: sess,
      }
    }
    return {
      nextState: state,
      completedPhase: null,
      focusSecToFlush: 0,
      sessionsToFlush: 0,
    }
  }

  const elapsedSec = Math.max(0, (nowMs - state.lastSyncedAtMs) / 1000)

  // Still within current phase
  if (elapsedSec < state.remainingSecAtSync) {
    const nextUnflushedFocus =
      state.phase === 'focus'
        ? state.unflushedFocusSec + elapsedSec
        : state.unflushedFocusSec
    const nextRemaining = state.remainingSecAtSync - elapsedSec

    if (forceFlush || nextUnflushedFocus >= 60) {
      const wholeSec = Math.floor(nextUnflushedFocus)
      const remainder = nextUnflushedFocus - wholeSec
      return {
        nextState: {
          ...state,
          remainingSecAtSync: nextRemaining,
          lastSyncedAtMs: nowMs,
          unflushedFocusSec: forceFlush ? 0 : remainder,
          unflushedSessions: 0,
        },
        completedPhase: null,
        focusSecToFlush: forceFlush ? Math.round(nextUnflushedFocus) : wholeSec,
        sessionsToFlush: state.unflushedSessions,
      }
    }

    return {
      nextState: {
        ...state,
        remainingSecAtSync: nextRemaining,
        lastSyncedAtMs: nowMs,
        unflushedFocusSec: nextUnflushedFocus,
      },
      completedPhase: null,
      focusSecToFlush: 0,
      sessionsToFlush: 0,
    }
  }

  // Current phase completed!
  const consumedInPhase = state.remainingSecAtSync
  const totalFocusSec =
    state.phase === 'focus'
      ? Math.round(state.unflushedFocusSec + consumedInPhase)
      : Math.round(state.unflushedFocusSec)
  const totalSessions =
    state.phase === 'focus'
      ? state.unflushedSessions + 1
      : state.unflushedSessions

  const focusDurationSec = Math.max(1, Math.round(settings.focusMinutes * 60))
  const breakDurationSec = Math.max(0, Math.round(settings.breakMinutes * 60))

  if (state.phase === 'focus') {
    if (breakDurationSec > 0) {
      return {
        nextState: {
          itemId: state.itemId,
          phase: 'break',
          isRunning: true,
          phaseTotalSec: breakDurationSec,
          remainingSecAtSync: breakDurationSec,
          lastSyncedAtMs: nowMs,
          unflushedFocusSec: 0,
          unflushedSessions: 0,
        },
        completedPhase: 'focus',
        focusSecToFlush: totalFocusSec,
        sessionsToFlush: totalSessions,
      }
    }

    // Break is 0 (pure Focus Timer mode)
    if (settings.autoLoop) {
      return {
        nextState: {
          itemId: state.itemId,
          phase: 'focus',
          isRunning: true,
          phaseTotalSec: focusDurationSec,
          remainingSecAtSync: focusDurationSec,
          lastSyncedAtMs: nowMs,
          unflushedFocusSec: 0,
          unflushedSessions: 0,
        },
        completedPhase: 'focus',
        focusSecToFlush: totalFocusSec,
        sessionsToFlush: totalSessions,
      }
    }

    return {
      nextState: null,
      completedPhase: 'focus',
      focusSecToFlush: totalFocusSec,
      sessionsToFlush: totalSessions,
    }
  }

  // Break completed!
  if (settings.autoLoop) {
    return {
      nextState: {
        itemId: state.itemId,
        phase: 'focus',
        isRunning: true,
        phaseTotalSec: focusDurationSec,
        remainingSecAtSync: focusDurationSec,
        lastSyncedAtMs: nowMs,
        unflushedFocusSec: 0,
        unflushedSessions: 0,
      },
      completedPhase: 'break',
      focusSecToFlush: totalFocusSec,
      sessionsToFlush: totalSessions,
    }
  }

  return {
    nextState: null,
    completedPhase: 'break',
    focusSecToFlush: totalFocusSec,
    sessionsToFlush: totalSessions,
  }
}

export function pausePomodoro(
  state: ActivePomodoroState,
  settings: PomodoroSettings,
  nowMs: number,
): PomodoroAdvanceResult {
  const advanced = advancePomodoro(state, settings, nowMs, true)
  if (!advanced.nextState) return advanced
  return {
    ...advanced,
    nextState: {
      ...advanced.nextState,
      isRunning: false,
      lastSyncedAtMs: null,
    },
  }
}

export function resumePomodoro(
  state: ActivePomodoroState,
  nowMs: number,
): ActivePomodoroState {
  if (state.isRunning) return state
  return {
    ...state,
    isRunning: true,
    lastSyncedAtMs: nowMs,
  }
}

export function skipPomodoroPhase(
  state: ActivePomodoroState,
  settings: PomodoroSettings,
  nowMs: number,
): PomodoroAdvanceResult {
  const flushed = advancePomodoro(state, settings, nowMs, true)
  const focusDurationSec = Math.max(1, Math.round(settings.focusMinutes * 60))
  const breakDurationSec = Math.max(0, Math.round(settings.breakMinutes * 60))

  if (state.phase === 'focus') {
    if (breakDurationSec > 0) {
      return {
        nextState: {
          itemId: state.itemId,
          phase: 'break',
          isRunning: true,
          phaseTotalSec: breakDurationSec,
          remainingSecAtSync: breakDurationSec,
          lastSyncedAtMs: nowMs,
          unflushedFocusSec: 0,
          unflushedSessions: 0,
        },
        completedPhase: null,
        focusSecToFlush: flushed.focusSecToFlush,
        sessionsToFlush: flushed.sessionsToFlush,
      }
    }
    if (settings.autoLoop) {
      return {
        nextState: {
          itemId: state.itemId,
          phase: 'focus',
          isRunning: true,
          phaseTotalSec: focusDurationSec,
          remainingSecAtSync: focusDurationSec,
          lastSyncedAtMs: nowMs,
          unflushedFocusSec: 0,
          unflushedSessions: 0,
        },
        completedPhase: null,
        focusSecToFlush: flushed.focusSecToFlush,
        sessionsToFlush: flushed.sessionsToFlush,
      }
    }
    return {
      nextState: null,
      completedPhase: null,
      focusSecToFlush: flushed.focusSecToFlush,
      sessionsToFlush: flushed.sessionsToFlush,
    }
  }

  // Skipping break -> go to focus if loop or jump straight into next focus
  return {
    nextState: {
      itemId: state.itemId,
      phase: 'focus',
      isRunning: true,
      phaseTotalSec: focusDurationSec,
      remainingSecAtSync: focusDurationSec,
      lastSyncedAtMs: nowMs,
      unflushedFocusSec: 0,
      unflushedSessions: 0,
    },
    completedPhase: null,
    focusSecToFlush: flushed.focusSecToFlush,
    sessionsToFlush: flushed.sessionsToFlush,
  }
}

export function formatCountdownClock(remainingSec: number): string {
  const clamped = Math.max(0, Math.ceil(remainingSec))
  const hrs = Math.floor(clamped / 3600)
  const mins = Math.floor((clamped % 3600) / 60)
  const secs = clamped % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`
  }
  return `${pad(mins)}:${pad(secs)}`
}

export function loadPersistedActiveTimer(): ActivePomodoroState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_TIMER_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ActivePomodoroState>
    if (
      !parsed ||
      typeof parsed.itemId !== 'string' ||
      (parsed.phase !== 'focus' && parsed.phase !== 'break') ||
      typeof parsed.remainingSecAtSync !== 'number' ||
      typeof parsed.phaseTotalSec !== 'number'
    ) {
      return null
    }
    return {
      itemId: parsed.itemId,
      phase: parsed.phase,
      isRunning: Boolean(parsed.isRunning),
      phaseTotalSec: parsed.phaseTotalSec,
      remainingSecAtSync: parsed.remainingSecAtSync,
      lastSyncedAtMs:
        typeof parsed.lastSyncedAtMs === 'number' ? parsed.lastSyncedAtMs : null,
      unflushedFocusSec:
        typeof parsed.unflushedFocusSec === 'number'
          ? parsed.unflushedFocusSec
          : 0,
      unflushedSessions:
        typeof parsed.unflushedSessions === 'number'
          ? parsed.unflushedSessions
          : 0,
    }
  } catch {
    return null
  }
}

export function savePersistedActiveTimer(
  state: ActivePomodoroState | null,
): void {
  try {
    if (!state) {
      localStorage.removeItem(ACTIVE_TIMER_STORAGE_KEY)
    } else {
      localStorage.setItem(ACTIVE_TIMER_STORAGE_KEY, JSON.stringify(state))
    }
  } catch {
    // Ignore storage quota errors
  }
}
