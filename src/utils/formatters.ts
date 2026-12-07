import type { Language } from '../i18n/translations'

export function formatEffortHours(hours: number, lang: Language): string {
  if (hours < 1) {
    const mins = Math.round(hours * 60)
    return lang === 'ar' ? `${mins} د` : `${mins}m`
  }
  const clean = Number.isInteger(hours) ? `${hours}` : hours.toFixed(1)
  return lang === 'ar' ? `${clean} س` : `${clean}h`
}

export function formatSlackBadge(slackHours: number, lang: Language): string {
  const sign = slackHours >= 0 ? '+' : '-'
  const abs = Math.abs(slackHours)
  if (abs >= 48) {
    const days = (abs / 24).toFixed(1)
    return lang === 'ar' ? `سماح ${sign}${days}ي` : `Slack ${sign}${days}d`
  }
  return lang === 'ar'
    ? `سماح ${sign}${abs.toFixed(1)}س`
    : `Slack ${sign}${abs.toFixed(1)}h`
}

export function formatDeadlineShort(timestampMs: number, lang: Language): string {
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestampMs))
  } catch {
    return new Date(timestampMs).toLocaleString()
  }
}

export function timestampToDatetimeLocal(timestampMs: number | null): string {
  if (timestampMs === null || !Number.isFinite(timestampMs)) return ''
  const d = new Date(timestampMs)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`
}

export function datetimeLocalToTimestamp(value: string): number | null {
  if (!value.trim()) return null
  const parsed = new Date(value).getTime()
  return Number.isFinite(parsed) ? parsed : null
}
