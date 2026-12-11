export type ItemStatus = 'active' | 'completed' | 'dropped'

export type ImportanceLevel = 1 | 2 | 3 | 4 | 5

export type SchedulingMode =
  | 'atc'
  | 'stack'
  | 'queue'
  | 'mst'
  | 'wspt'
  | 'manual'

export const SCHEDULING_MODES: readonly SchedulingMode[] = [
  'atc',
  'stack',
  'queue',
  'mst',
  'wspt',
  'manual',
] as const

export interface QueueItem {
  id: string
  title: string
  notes: string
  track: string | null
  tracks: string[]
  importance: ImportanceLevel | null
  effortHours: number | null
  deadline: number | null
  manualOrder: number | null
  status: ItemStatus
  createdAt: number
  updatedAt: number
  resolvedAt: number | null
  focusedSeconds: number
  pomodoroSessions: number
}

export interface CreateItemInput {
  title: string
  notes?: string
  track?: string | null
  tracks?: string[]
  importance?: ImportanceLevel | null
  effortHours?: number | null
  deadline?: number | null
  manualOrder?: number | null
}

export interface UpdateItemInput {
  title?: string
  notes?: string
  track?: string | null
  tracks?: string[]
  importance?: ImportanceLevel | null
  effortHours?: number | null
  deadline?: number | null
  manualOrder?: number | null
}

export interface ItemSchedulingMetrics {
  effectiveWeight: number
  effectiveEffortHours: number
  valueDensity: number
  slackHours: number | null
  urgencyFactor: number
  score: number
  isOverdue: boolean
  isSlackNegative: boolean
  hasExplicitParams: boolean
}

export interface ScheduledItem {
  item: QueueItem
  rank: number
  metrics: ItemSchedulingMetrics
}

export interface ScheduleOptions {
  mode: SchedulingMode
  nowMs?: number
  trackFilter?: string | null
  searchQuery?: string
}
