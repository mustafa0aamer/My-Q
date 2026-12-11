import { describe, expect, it } from 'vitest'
import type { PomodoroSettings } from '../services/settings'
import {
  advancePomodoro,
  formatCountdownClock,
  pausePomodoro,
  resumePomodoro,
  skipPomodoroPhase,
  startPomodoroForItem,
} from './pomodoro'

const BASE_SETTINGS: PomodoroSettings = {
  enabled: true,
  focusMinutes: 30,
  breakMinutes: 5,
  autoLoop: true,
  soundEnabled: true,
}

describe('My-Q Pomodoro & Focus Timer Engine', () => {
  it('tracks exact focused work seconds and auto-loops Focus <-> Break continuously', () => {
    const t0 = 1_000_000
    let state = startPomodoroForItem('task-1', BASE_SETTINGS, t0)
    expect(state.phase).toBe('focus')
    expect(state.remainingSecAtSync).toBe(1800)

    // After 10 minutes of focus
    const step1 = advancePomodoro(state, BASE_SETTINGS, t0 + 600_000)
    expect(step1.completedPhase).toBeNull()
    expect(step1.focusSecToFlush).toBe(600)
    state = step1.nextState!
    expect(state.remainingSecAtSync).toBe(1200)

    // Complete remaining 20 minutes -> transitions automatically to 5m Break
    const step2 = advancePomodoro(state, BASE_SETTINGS, t0 + 1_800_000)
    expect(step2.completedPhase).toBe('focus')
    expect(step2.focusSecToFlush).toBe(1200)
    expect(step2.sessionsToFlush).toBe(1)
    state = step2.nextState!
    expect(state.phase).toBe('break')
    expect(state.remainingSecAtSync).toBe(300)

    // Complete 5m Break -> does NOT add break time to focused work, loops back to 30m Focus!
    const step3 = advancePomodoro(state, BASE_SETTINGS, t0 + 2_100_000)
    expect(step3.completedPhase).toBe('break')
    expect(step3.focusSecToFlush).toBe(0)
    expect(step3.sessionsToFlush).toBe(0)
    state = step3.nextState!
    expect(state.phase).toBe('focus')
    expect(state.remainingSecAtSync).toBe(1800)
  })

  it('stops cleanly after one cycle when autoLoop is false (or right after focus when breakMinutes = 0)', () => {
    const t0 = 2_000_000
    const singleCycle: PomodoroSettings = {
      ...BASE_SETTINGS,
      autoLoop: false,
    }
    const s0 = startPomodoroForItem('task-2', singleCycle, t0)
    const afterFocus = advancePomodoro(s0, singleCycle, t0 + 1_800_000)
    expect(afterFocus.nextState?.phase).toBe('break')

    const afterBreak = advancePomodoro(
      afterFocus.nextState!,
      singleCycle,
      t0 + 2_100_000,
    )
    expect(afterBreak.completedPhase).toBe('break')
    expect(afterBreak.nextState).toBeNull()

    // Pure countdown timer (breakMinutes = 0, autoLoop = false)
    const pureTimer: PomodoroSettings = {
      ...BASE_SETTINGS,
      focusMinutes: 15,
      breakMinutes: 0,
      autoLoop: false,
    }
    const p0 = startPomodoroForItem('task-3', pureTimer, t0)
    const done = advancePomodoro(p0, pureTimer, t0 + 900_000)
    expect(done.completedPhase).toBe('focus')
    expect(done.focusSecToFlush).toBe(900)
    expect(done.nextState).toBeNull()
  })

  it('flushes partial worked time accurately on pause or skip without crediting unworked time', () => {
    const t0 = 5_000_000
    const s0 = startPomodoroForItem('task-4', BASE_SETTINGS, t0)
    const paused = pausePomodoro(s0, BASE_SETTINGS, t0 + 45_000)
    expect(paused.focusSecToFlush).toBe(45)
    expect(paused.nextState?.isRunning).toBe(false)

    const resumed = resumePomodoro(paused.nextState!, t0 + 100_000)
    const skipped = skipPomodoroPhase(resumed, BASE_SETTINGS, t0 + 115_000)
    expect(skipped.focusSecToFlush).toBe(15)
    expect(skipped.nextState?.phase).toBe('break')

    expect(formatCountdownClock(1800)).toBe('30:00')
    expect(formatCountdownClock(65)).toBe('01:05')
  })
})
