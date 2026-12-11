import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { normalizeTracks } from '../core/scheduler'
import type { ImportanceLevel, ItemStatus, QueueItem } from '../core/types'
import { getFirebaseServices } from './firebase'

const LOCAL_ITEMS_KEY = 'myq_local_items_v1'

function isValidQueueItem(candidate: unknown): candidate is QueueItem {
  if (!candidate || typeof candidate !== 'object') return false
  const obj = candidate as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.title === 'string' &&
    obj.title.trim().length > 0 &&
    typeof obj.createdAt === 'number' &&
    (obj.status === 'active' ||
      obj.status === 'completed' ||
      obj.status === 'dropped')
  )
}

function normalizeStoredItem(raw: QueueItem): QueueItem {
  const tracks = normalizeTracks(
    Array.isArray((raw as { tracks?: unknown }).tracks)
      ? ((raw as { tracks: string[] }).tracks)
      : null,
    typeof raw.track === 'string' ? raw.track : null,
  )

  return {
    id: raw.id,
    title: raw.title,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    track: tracks[0] ?? null,
    tracks,
    importance:
      typeof raw.importance === 'number' &&
      raw.importance >= 1 &&
      raw.importance <= 5
        ? (Math.round(raw.importance) as ImportanceLevel)
        : null,
    effortHours:
      typeof raw.effortHours === 'number' &&
      Number.isFinite(raw.effortHours) &&
      raw.effortHours > 0
        ? raw.effortHours
        : null,
    deadline:
      typeof raw.deadline === 'number' && Number.isFinite(raw.deadline)
        ? raw.deadline
        : null,
    manualOrder:
      typeof (raw as { manualOrder?: unknown }).manualOrder === 'number' &&
      Number.isFinite((raw as { manualOrder: number }).manualOrder)
        ? (raw as { manualOrder: number }).manualOrder
        : null,
    status: raw.status as ItemStatus,
    createdAt: raw.createdAt,
    updatedAt:
      typeof raw.updatedAt === 'number' ? raw.updatedAt : raw.createdAt,
    resolvedAt:
      typeof raw.resolvedAt === 'number' ? raw.resolvedAt : null,
    focusedSeconds:
      typeof raw.focusedSeconds === 'number' &&
      Number.isFinite(raw.focusedSeconds) &&
      raw.focusedSeconds >= 0
        ? Math.round(raw.focusedSeconds)
        : 0,
    pomodoroSessions:
      typeof raw.pomodoroSessions === 'number' &&
      Number.isFinite(raw.pomodoroSessions) &&
      raw.pomodoroSessions >= 0
        ? Math.round(raw.pomodoroSessions)
        : 0,
  }
}

export function loadLocalItems(): QueueItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_ITEMS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isValidQueueItem).map(normalizeStoredItem)
  } catch {
    return []
  }
}

export function saveLocalItems(items: readonly QueueItem[]): void {
  try {
    localStorage.setItem(LOCAL_ITEMS_KEY, JSON.stringify(items))
  } catch (err) {
    console.error('Failed to persist local items:', err)
  }
}

export function subscribeToCloudItems(
  uid: string,
  onItems: (items: QueueItem[]) => void,
  onError?: (err: Error) => void,
): () => void {
  const services = getFirebaseServices()
  if (!services) return () => {}

  const itemsRef = collection(services.db, 'users', uid, 'items')
  return onSnapshot(
    itemsRef,
    (snapshot) => {
      const items: QueueItem[] = []
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as unknown
        if (isValidQueueItem(data)) {
          items.push(normalizeStoredItem(data))
        }
      })
      onItems(items)
    },
    (err) => {
      console.error('Firestore sync error:', err)
      onError?.(err)
    },
  )
}

export async function upsertCloudItem(uid: string, item: QueueItem): Promise<void> {
  const services = getFirebaseServices()
  if (!services) return
  const itemRef = doc(services.db, 'users', uid, 'items', item.id)
  await setDoc(itemRef, item)
}

export async function deleteCloudItem(uid: string, itemId: string): Promise<void> {
  const services = getFirebaseServices()
  if (!services) return
  const itemRef = doc(services.db, 'users', uid, 'items', itemId)
  await deleteDoc(itemRef)
}

export async function batchUpsertCloudItems(
  uid: string,
  items: readonly QueueItem[],
): Promise<void> {
  const services = getFirebaseServices()
  if (!services || items.length === 0) return

  const chunkSize = 400
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize)
    const batch = writeBatch(services.db)
    for (const item of chunk) {
      const ref = doc(services.db, 'users', uid, 'items', item.id)
      batch.set(ref, item)
    }
    await batch.commit()
  }
}

export interface BackupPayload {
  app: 'My-Q'
  version: 1
  exportedAt: number
  items: QueueItem[]
}

export function serializeBackupJson(items: readonly QueueItem[]): string {
  const payload: BackupPayload = {
    app: 'My-Q',
    version: 1,
    exportedAt: Date.now(),
    items: [...items],
  }
  return JSON.stringify(payload, null, 2)
}

export function parseBackupJson(jsonText: string): QueueItem[] {
  const parsed = JSON.parse(jsonText) as unknown
  const rawList = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as { items?: unknown }).items)
      ? (parsed as { items: unknown[] }).items
      : null

  if (!rawList) {
    throw new Error('Invalid backup structure')
  }

  return rawList.filter(isValidQueueItem).map(normalizeStoredItem)
}
