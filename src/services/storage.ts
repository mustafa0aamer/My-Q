import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { createQueueItem } from '../core/scheduler'
import type { ImportanceLevel, ItemStatus, QueueItem } from '../core/types'
import { getFirebaseServices } from './firebase'

const LOCAL_ITEMS_KEY = 'myq_local_items_v1'
const LOCAL_SEEDED_KEY = 'myq_local_seeded_v1'

const HOUR = 3_600_000

export function buildSampleItems(nowMs: number = Date.now()): QueueItem[] {
  return [
    createQueueItem(
      {
        title: 'مراجعة شابتر Dynamic Programming & Branch-and-Bound قبل امتحان الـ OR',
        notes:
          'التركيز على إثبات Smith’s Rule (WSPT) ومقارنتها مع معادلة ATC في حالة وجود Setup Times.',
        track: 'دراسة',
        importance: 5,
        effortHours: 6,
        deadline: nowMs + 30 * HOUR,
      },
      nowMs - 4 * HOUR,
    ),
    createQueueItem(
      {
        title: 'ربط دومين Cloudflare مع مشروع My-Q وتجربة الـ PWA على الموبايل',
        notes: 'إعداد Subdomain مثل q.mydomain.com وتفعيل Firebase Google Auth.',
        track: 'مشاريع',
        importance: 4,
        effortHours: 0.5,
        deadline: nowMs + 72 * HOUR,
      },
      nowMs - 2 * HOUR,
    ),
    createQueueItem(
      {
        title: 'قراءة ورقة بحثية عن Multi-Armed Bandits & Gittins Index في الجدولة',
        notes: 'تقييم هل نحتاج استكشاف (Exploration) للأفكار ذات العائد غير المؤكد في الإصدار القادم.',
        track: 'بحث علمي',
        importance: 3,
        effortHours: 1.5,
      },
      nowMs - 10 * HOUR,
    ),
    createQueueItem(
      {
        title: 'فكرة عابرة: أداة CLI صغيرة بتعمل push مباشر لنفس الداتابيز من التيرمينال',
        track: 'أفكار',
      },
      nowMs - 20 * HOUR,
    ),
  ]
}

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
  return {
    id: raw.id,
    title: raw.title,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    track: typeof raw.track === 'string' && raw.track.trim() ? raw.track.trim() : null,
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
    status: raw.status as ItemStatus,
    createdAt: raw.createdAt,
    updatedAt:
      typeof raw.updatedAt === 'number' ? raw.updatedAt : raw.createdAt,
    resolvedAt:
      typeof raw.resolvedAt === 'number' ? raw.resolvedAt : null,
  }
}

export function loadLocalItems(): QueueItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_ITEMS_KEY)
    if (!raw) {
      const alreadySeeded = localStorage.getItem(LOCAL_SEEDED_KEY)
      if (!alreadySeeded) {
        const samples = buildSampleItems()
        saveLocalItems(samples)
        localStorage.setItem(LOCAL_SEEDED_KEY, '1')
        return samples
      }
      return []
    }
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
    localStorage.setItem(LOCAL_SEEDED_KEY, '1')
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
