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

/**
 * Human mental context-switch setup constant (15 minutes = 0.25h) used in ATC
 * so 5-15m non-deadline tasks do not explode `1/p_i` by 20x-100x over deep projects.
 */
export const ATC_SETUP_SMOOTHING_HOURS = 0.25
export const MANUAL_ORDER_STEP = 1024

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
    manualOrder:
      input.manualOrder !== undefined &&
      input.manualOrder !== null &&
      Number.isFinite(input.manualOrder)
        ? input.manualOrder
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
    manualOrder:
      patch.manualOrder !== undefined
        ? patch.manualOrder !== null && Number.isFinite(patch.manualOrder)
          ? patch.manualOrder
          : null
        : (item.manualOrder ?? null),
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

/**
 * Calibrated Two-Scale Human ATC Index:
 * - Setup-smoothed rate R_i = w_i / (p_i + 0.25h) prevents 5-15m non-deadline tasks
 *   from overpowering multi-hour high-stakes projects via raw 1/p_i division.
 * - Multi-scale urgency M_i(s_i) + Critical Slack Escalation C_i(s_i) is 100%
 *   continuous at slack = 0, strictly monotonic in deadline d_i, and guarantees
 *   tight or negative-slack tasks surge decisively above non-deadline quick wins.
 */
export function computeItemMetrics(
  item: QueueItem,
  nowMs: number,
  mode: ScheduleOptions['mode'],
): ItemSchedulingMetrics {
  const effectiveWeight = computeEffectiveWeight(item)
  const effectiveEffortHours = computeEffectiveEffortHours(item)
  const valueDensity = effectiveWeight / effectiveEffortHours
  const smoothedRate =
    effectiveWeight / (effectiveEffortHours + ATC_SETUP_SMOOTHING_HOURS)

  let slackHours: number | null = null
  let urgencyMultiplier = 1
  let criticalEscalation = 0
  let isOverdue = false
  let isSlackNegative = false

  if (item.deadline !== null) {
    const remainingHours = (item.deadline - nowMs) / MS_PER_HOUR
    slackHours = remainingHours - effectiveEffortHours
    isOverdue = item.deadline < nowMs
    isSlackNegative = slackHours < 0

    if (slackHours >= 0) {
      urgencyMultiplier =
        1 +
        2 * Math.exp(-slackHours / 72) +
        10 * Math.exp(-slackHours / 8)
      criticalEscalation = 6 * effectiveWeight * Math.exp(-slackHours / 4)
    } else {
      const deficit = Math.abs(slackHours)
      urgencyMultiplier = 13 + 4 * deficit
      criticalEscalation = 6 * effectiveWeight * (1 + deficit / 2)
    }
  }

  const atcScore = smoothedRate * urgencyMultiplier + criticalEscalation

  let score = atcScore
  if (mode === 'wspt') {
    score = valueDensity
  } else if (mode === 'mst') {
    score = slackHours !== null ? slackHours : Number.POSITIVE_INFINITY
  } else if (mode === 'stack' || mode === 'queue') {
    score = item.createdAt
  } else if (mode === 'manual') {
    score = item.manualOrder ?? Number.POSITIVE_INFINITY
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
    urgencyFactor: urgencyMultiplier - 1,
    score,
    isOverdue,
    isSlackNegative,
    hasExplicitParams,
  }
}

export function compareManualOrder(a: QueueItem, b: QueueItem): number {
  const aOrd = a.manualOrder
  const bOrd = b.manualOrder
  if (aOrd !== null && aOrd !== undefined && bOrd !== null && bOrd !== undefined) {
    if (aOrd !== bOrd) return aOrd - bOrd
  } else if (aOrd !== null && aOrd !== undefined) {
    return -1
  } else if (bOrd !== null && bOrd !== undefined) {
    return 1
  }
  if (b.createdAt !== a.createdAt) {
    return b.createdAt - a.createdAt
  }
  return a.id.localeCompare(b.id)
}

export function scheduleItems(
  allItems: readonly QueueItem[],
  options: ScheduleOptions,
): ScheduledItem[] {
  const nowMs = options.nowMs ?? Date.now()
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

  const decorated = filtered.map((item) => ({
    item,
    metrics: computeItemMetrics(item, nowMs, options.mode),
  }))

  decorated.sort((a, b) => {
    switch (options.mode) {
      case 'manual': {
        return compareManualOrder(a.item, b.item)
      }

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

/**
 * Moves item at `fromIndex` to `toIndex` inside `visibleOrderedItems` and returns
 * the minimal list of mutated `QueueItem`s with updated `manualOrder` values.
 * Uses fractional midpoint indexing (O(1) single-document cloud write in common case).
 */
export function computeManualReorderMutations(
  visibleOrderedItems: readonly QueueItem[],
  fromIndex: number,
  toIndex: number,
  nowMs: number = Date.now(),
): QueueItem[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= visibleOrderedItems.length ||
    toIndex >= visibleOrderedItems.length
  ) {
    return []
  }

  const reordered = [...visibleOrderedItems]
  const [moved] = reordered.splice(fromIndex, 1)
  reordered.splice(toIndex, 0, moved)

  const needsFullIndexInit = reordered.some(
    (it) => it.manualOrder === null || it.manualOrder === undefined,
  )

  if (!needsFullIndexInit) {
    const prev = toIndex > 0 ? reordered[toIndex - 1].manualOrder! : null
    const next =
      toIndex < reordered.length - 1 ? reordered[toIndex + 1].manualOrder! : null

    let candidateOrder: number | null = null
    if (prev !== null && next !== null) {
      if (Math.abs(next - prev) > 1e-4) {
        candidateOrder = (prev + next) / 2
      }
    } else if (prev === null && next !== null) {
      candidateOrder = next - MANUAL_ORDER_STEP
    } else if (prev !== null && next === null) {
      candidateOrder = prev + MANUAL_ORDER_STEP
    }

    if (candidateOrder !== null) {
      return [
        {
          ...moved,
          manualOrder: candidateOrder,
          updatedAt: nowMs,
        },
      ]
    }
  }

  // First-time initialization or precision rebalance across visible list
  const mutations: QueueItem[] = []
  for (let i = 0; i < reordered.length; i++) {
    const targetOrder = (i + 1) * MANUAL_ORDER_STEP
    if (reordered[i].manualOrder !== targetOrder) {
      mutations.push({
        ...reordered[i],
        manualOrder: targetOrder,
        updatedAt: nowMs,
      })
    }
  }
  return mutations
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
