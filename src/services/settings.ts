export interface PomodoroSettings {
  enabled: boolean
  focusMinutes: number
  breakMinutes: number
  autoLoop: boolean
  soundEnabled: boolean
}

export interface AppSettings {
  pomodoro: PomodoroSettings
}

const SETTINGS_STORAGE_KEY = 'myq_app_settings_v1'

export const DEFAULT_APP_SETTINGS: AppSettings = {
  pomodoro: {
    enabled: true,
    focusMinutes: 25,
    breakMinutes: 5,
    autoLoop: true,
    soundEnabled: true,
  },
}

export function sanitizePomodoroSettings(
  partial?: Partial<PomodoroSettings> | null,
): PomodoroSettings {
  const base = DEFAULT_APP_SETTINGS.pomodoro
  if (!partial) return { ...base }

  const focusRaw = Number(partial.focusMinutes)
  const breakRaw = Number(partial.breakMinutes)

  return {
    enabled:
      typeof partial.enabled === 'boolean' ? partial.enabled : base.enabled,
    focusMinutes:
      Number.isFinite(focusRaw) && focusRaw >= 0.5
        ? Math.min(Number(focusRaw.toFixed(2)), 480)
        : base.focusMinutes,
    breakMinutes:
      Number.isFinite(breakRaw) && breakRaw >= 0
        ? Math.min(Number(breakRaw.toFixed(2)), 240)
        : base.breakMinutes,
    autoLoop:
      typeof partial.autoLoop === 'boolean' ? partial.autoLoop : base.autoLoop,
    soundEnabled:
      typeof partial.soundEnabled === 'boolean'
        ? partial.soundEnabled
        : base.soundEnabled,
  }
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return { pomodoro: { ...DEFAULT_APP_SETTINGS.pomodoro } }
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    return {
      pomodoro: sanitizePomodoroSettings(parsed?.pomodoro),
    }
  } catch {
    return { pomodoro: { ...DEFAULT_APP_SETTINGS.pomodoro } }
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch (err) {
    console.error('Failed to persist app settings:', err)
  }
}
