import type {
  CreateItemInput,
  ImportanceLevel,
  ItemSchedulingMetrics,
  QueueItem,
  ScheduledItem,
  ScheduleOptions,
  UpdateItemInput,
} from './types'

export const DEFAULT_WEIGHT = 1
export const DEFAULT_EFFORT_HOURS = 1.0
export const MIN_EFFORT_HOURS = 0.01

export const DEFAULT_ATC_URGENCY_GAIN = 5
export const DEFAULT_ATC_LOOKAHEAD_K = 3
export const DEFAULT_ATC_MIN_HORIZON_HOURS = 48

const MS_PER_HOUR = 3_600_000
export const UNTRACKED_FILTER_KEY = '__untracked__'

export function normalizeTrack(track?: string | null): string | null {
  if (!track) return null
  const trimmed = track.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function splitTrackTokens(raw: string): string[] {
  return raw
    .split(/[,،]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
}

export function normalizeTracks(
  tracksInput?: readonly string[] | null,
  legacySingleTrack?: string | null,
): string[] {
  const result: string[] = []
  const seen = new Set<string>()

  const pushToken = (raw: string) => {
    for (const token of splitTrackTokens(raw)) {
      const key = token.toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        result.push(token)
      }
    }
  }

  if (Array.isArray(tracksInput)) {
    for (const entry of tracksInput) {
      if (typeof entry === 'string') {
        pushToken(entry)
      }
    }
  }

  if (result.length === 0 && typeof legacySingleTrack === 'string') {
    pushToken(legacySingleTrack)
  }

  return result
}

export function getItemTracks(item: QueueItem): string[] {
  if (Array.isArray(item.tracks) && item.tracks.length > 0) {
    return item.tracks
  }
  return item.track ? [item.track] : []
}

export function clampImportance(
  importance?: number | null,
): ImportanceLevel | null {
  if (importance === null || importance === undefined || Number.isNaN(importance)) {
    return null
  }
  const rounded = Math.round(importance)
  if (rounded <= 1) return 1
  if (rounded >= 5) return 5
  return rounded as ImportanceLevel
}

export function sanitizeEffortHours(effortHours?: number | null): number | null {
  if (
    effortHours === null ||
    effortHours === undefined ||
    Number.isNaN(effortHours) ||
    !Number.isFinite(effortHours) ||
    effortHours <= 0
  ) {
    return null
  }
  return Math.max(Number(effortHours.toFixed(2)), MIN_EFFORT_HOURS)
}

export function createQueueItem(
  input: CreateItemInput,
  nowMs: number = Date.now(),
  id: string = crypto.randomUUID(),
): QueueItem {
  const title = input.title.trim()
  if (!title) {
    throw new Error('Item title is required')
  }

  const tracks = normalizeTracks(input.tracks, input.track)

  return {
    id,
    title,
    notes: (input.notes ?? '').trim(),
    track: tracks[0] ?? null,
    tracks,
    importance: clampImportance(input.importance),
    effortHours: sanitizeEffortHours(input.effortHours),
    deadline:
      input.deadline !== undefined &&
      input.deadline !== null &&
      Number.isFinite(input.deadline)
        ? input.deadline
        : null,
    status: 'active',
    createdAt: nowMs,
    updatedAt: nowMs,
    resolvedAt: null,
    focusedSeconds: 0,
    pomodoroSessions: 0,
  }
}

export function applyItemUpdate(
  item: QueueItem,
  patch: UpdateItemInput,
  nowMs: number = Date.now(),
): QueueItem {
  const nextTitle =
    patch.title !== undefined ? patch.title.trim() : item.title
  if (!nextTitle) {
    throw new Error('Item title cannot be empty')
  }

  let nextTracks = getItemTracks(item)
  if (patch.tracks !== undefined) {
    nextTracks = normalizeTracks(patch.tracks)
  } else if (patch.track !== undefined) {
    nextTracks = normalizeTracks(null, patch.track)
  }

  return {
    ...item,
    title: nextTitle,
    notes: patch.notes !== undefined ? patch.notes.trim() : item.notes,
    track: nextTracks[0] ?? null,
    tracks: nextTracks,
    importance:
      patch.importance !== undefined
        ? clampImportance(patch.importance)
        : item.importance,
    effortHours:
      patch.effortHours !== undefined
        ? sanitizeEffortHours(patch.effortHours)
        : item.effortHours,
    deadline:
      patch.deadline !== undefined
        ? patch.deadline !== null && Number.isFinite(patch.deadline)
          ? patch.deadline
          : null
        : item.deadline,
    updatedAt: nowMs,
  }
}

export function computeEffectiveWeight(item: QueueItem): number {
  return item.importance ?? DEFAULT_WEIGHT
}

export function computeEffectiveEffortHours(item: QueueItem): number {
  if (item.effortHours === null || item.effortHours <= 0) {
    return DEFAULT_EFFORT_HOURS
  }
  return Math.max(item.effortHours, MIN_EFFORT_HOURS)
}

export function computeMeanEffortHours(items: readonly QueueItem[]): number {
  if (items.length === 0) return DEFAULT_EFFORT_HOURS
  const total = items.reduce(
    (sum, item) => sum + computeEffectiveEffortHours(item),
    0,
  )
  return Math.max(total / items.length, MIN_EFFORT_HOURS)
}

export function computeItemMetrics(
  item: QueueItem,
  nowMs: number,
  horizonHours: number,
  urgencyGain: number,
  mode: ScheduleOptions['mode'],
): ItemSchedulingMetrics {
  const effectiveWeight = computeEffectiveWeight(item)
  const effectiveEffortHours = computeEffectiveEffortHours(item)
  const valueDensity = effectiveWeight / effectiveEffortHours

  let slackHours: number | null = null
  let urgencyFactor = 0
  let isOverdue = false
  let isSlackNegative = false

  if (item.deadline !== null) {
    const remainingHours = (item.deadline - nowMs) / MS_PER_HOUR
    slackHours = remainingHours - effectiveEffortHours
    isOverdue = item.deadline < nowMs
    isSlackNegative = slackHours < 0

    if (slackHours >= 0) {
      urgencyFactor = Math.exp(-slackHours / horizonHours)
    } else {
      urgencyFactor = 1 + Math.abs(slackHours) / horizonHours
    }
  }

  const atcScore = valueDensity * (1 + urgencyGain * urgencyFactor)

  let score = atcScore
  if (mode === 'wspt') {
    score = valueDensity
  } else if (mode === 'mst') {
    score = slackHours !== null ? slackHours : Number.POSITIVE_INFINITY
  } else if (mode === 'stack' || mode === 'queue') {
    score = item.createdAt
  }

  const hasExplicitParams =
    item.importance !== null ||
    item.effortHours !== null ||
    item.deadline !== null

  return {
    effectiveWeight,
    effectiveEffortHours,
    valueDensity,
    slackHours,
    urgencyFactor,
    score,
    isOverdue,
    isSlackNegative,
    hasExplicitParams,
  }
}

export function scheduleItems(
  allItems: readonly QueueItem[],
  options: ScheduleOptions,
): ScheduledItem[] {
  const nowMs = options.nowMs ?? Date.now()
  const urgencyGain = options.atcUrgencyGain ?? DEFAULT_ATC_URGENCY_GAIN
  const lookaheadK = options.atcLookaheadK ?? DEFAULT_ATC_LOOKAHEAD_K
  const minHorizonHours =
    options.atcMinHorizonHours ?? DEFAULT_ATC_MIN_HORIZON_HOURS

  const query = (options.searchQuery ?? '').trim().toLowerCase()
  const trackFilter = options.trackFilter ?? null

  const filtered = allItems.filter((item) => {
    if (item.status !== 'active') return false

    const itemTracks = getItemTracks(item)

    if (trackFilter === UNTRACKED_FILTER_KEY) {
      if (itemTracks.length > 0) return false
    } else if (trackFilter && trackFilter !== 'all') {
      if (!itemTracks.includes(trackFilter)) return false
    }

    if (query.length > 0) {
      const inTitle = item.title.toLowerCase().includes(query)
      const inNotes = item.notes.toLowerCase().includes(query)
      const inTracks = itemTracks.some((tr) =>
        tr.toLowerCase().includes(query),
      )
      if (!inTitle && !inNotes && !inTracks) return false
    }

    return true
  })

  const meanEffort = computeMeanEffortHours(filtered)
  const horizonHours = Math.max(minHorizonHours, lookaheadK * meanEffort)

  const decorated = filtered.map((item) => ({
    item,
    metrics: computeItemMetrics(
      item,
      nowMs,
      horizonHours,
      urgencyGain,
      options.mode,
    ),
  }))

  decorated.sort((a, b) => {
    switch (options.mode) {
      case 'stack': {
        if (b.item.createdAt !== a.item.createdAt) {
          return b.item.createdAt - a.item.createdAt
        }
        return a.item.id.localeCompare(b.item.id)
      }

      case 'queue': {
        if (a.item.createdAt !== b.item.createdAt) {
          return a.item.createdAt - b.item.createdAt
        }
        return a.item.id.localeCompare(b.item.id)
      }

      case 'atc': {
        const diff = b.metrics.score - a.metrics.score
        if (Math.abs(diff) > 1e-9) return diff

        if (a.item.deadline !== null && b.item.deadline !== null) {
          if (a.item.deadline !== b.item.deadline) {
            return a.item.deadline - b.item.deadline
          }
        } else if (a.item.deadline !== null) {
          return -1
        } else if (b.item.deadline !== null) {
          return 1
        }

        if (b.item.createdAt !== a.item.createdAt) {
          return b.item.createdAt - a.item.createdAt
        }
        return a.item.id.localeCompare(b.item.id)
      }

      case 'mst': {
        const aHasDeadline = a.metrics.slackHours !== null
        const bHasDeadline = b.metrics.slackHours !== null

        if (aHasDeadline && bHasDeadline) {
          const slackDiff =
            (a.metrics.slackHours as number) - (b.metrics.slackHours as number)
          if (Math.abs(slackDiff) > 1e-9) return slackDiff

          if (b.metrics.effectiveWeight !== a.metrics.effectiveWeight) {
            return b.metrics.effectiveWeight - a.metrics.effectiveWeight
          }
          return a.item.createdAt - b.item.createdAt
        }

        if (aHasDeadline && !bHasDeadline) return -1
        if (!aHasDeadline && bHasDeadline) return 1

        if (b.metrics.effectiveWeight !== a.metrics.effectiveWeight) {
          return b.metrics.effectiveWeight - a.metrics.effectiveWeight
        }
        if (Math.abs(b.metrics.valueDensity - a.metrics.valueDensity) > 1e-9) {
          return b.metrics.valueDensity - a.metrics.valueDensity
        }
        return a.item.createdAt - b.item.createdAt
      }

      case 'wspt': {
        const densityDiff = b.metrics.valueDensity - a.metrics.valueDensity
        if (Math.abs(densityDiff) > 1e-9) return densityDiff

        if (a.item.deadline !== null && b.item.deadline !== null) {
          if (a.item.deadline !== b.item.deadline) {
            return a.item.deadline - b.item.deadline
          }
        } else if (a.item.deadline !== null) {
          return -1
        } else if (b.item.deadline !== null) {
          return 1
        }

        if (b.metrics.effectiveWeight !== a.metrics.effectiveWeight) {
          return b.metrics.effectiveWeight - a.metrics.effectiveWeight
        }
        return b.item.createdAt - a.item.createdAt
      }
    }
  })

  return decorated.map((entry, index) => ({
    item: entry.item,
    rank: index + 1,
    metrics: entry.metrics,
  }))
}

export function extractDistinctTracks(items: readonly QueueItem[]): string[] {
  const counts = new Map<string, number>()
  for (const item of items) {
    for (const tr of getItemTracks(item)) {
      counts.set(tr, (counts.get(tr) ?? 0) + 1)
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([track]) => track)
}
