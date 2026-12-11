import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app'
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth'
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'

const RUNTIME_CONFIG_STORAGE_KEY = 'myq_firebase_runtime_config_v1'

export interface FirebaseServices {
  app: FirebaseApp
  auth: Auth
  db: Firestore
  source: 'env' | 'runtime'
}

let cachedServices: FirebaseServices | null = null

function cleanEnvValue(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const stripped = raw.trim().replace(/^['"]+|['"]+$/g, '').trim()
  return stripped.length > 0 ? stripped : undefined
}

function readEnvFirebaseConfig(): FirebaseOptions | null {
  const apiKey = cleanEnvValue(
    import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  )
  const authDomain = cleanEnvValue(
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  )
  const projectId = cleanEnvValue(
    import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  )
  const rawAppId = cleanEnvValue(
    import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
  )

  if (!apiKey || !projectId || !authDomain) {
    return null
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: cleanEnvValue(
      import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
    ),
    messagingSenderId: cleanEnvValue(
      import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
    ),
    appId: rawAppId && !rawAppId.startsWith('G-') ? rawAppId : undefined,
  }
}

/**
 * Parses either strict JSON or a pasted JS snippet from Firebase Console:
 * e.g. `const firebaseConfig = { apiKey: "...", projectId: "..." };`
 */
export function parseFirebaseConfigSnippet(raw: string): FirebaseOptions | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const braceStart = trimmed.indexOf('{')
  const braceEnd = trimmed.lastIndexOf('}')
  if (braceStart === -1 || braceEnd <= braceStart) return null

  const objectBody = trimmed.slice(braceStart, braceEnd + 1)

  try {
    const parsed = JSON.parse(objectBody) as Record<string, unknown>
    if (typeof parsed.apiKey === 'string' && typeof parsed.projectId === 'string') {
      return {
        apiKey: parsed.apiKey,
        authDomain:
          typeof parsed.authDomain === 'string'
            ? parsed.authDomain
            : `${parsed.projectId}.firebaseapp.com`,
        projectId: parsed.projectId,
        storageBucket:
          typeof parsed.storageBucket === 'string' ? parsed.storageBucket : undefined,
        messagingSenderId:
          typeof parsed.messagingSenderId === 'string'
            ? parsed.messagingSenderId
            : undefined,
        appId: typeof parsed.appId === 'string' ? parsed.appId : undefined,
      }
    }
  } catch {
    // Fall back to safe key-value extraction for unquoted JS object keys
  }

  const extractField = (key: string): string | undefined => {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`)
    const match = objectBody.match(regex)
    return match ? match[1].trim() : undefined
  }

  const apiKey = extractField('apiKey')
  const projectId = extractField('projectId')
  if (!apiKey || !projectId) return null

  return {
    apiKey,
    authDomain: extractField('authDomain') ?? `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: extractField('storageBucket'),
    messagingSenderId: extractField('messagingSenderId'),
    appId: extractField('appId'),
  }
}

export function readRuntimeFirebaseConfig(): FirebaseOptions | null {
  try {
    const raw = localStorage.getItem(RUNTIME_CONFIG_STORAGE_KEY)
    if (!raw) return null
    return parseFirebaseConfigSnippet(raw)
  } catch {
    return null
  }
}

export function saveRuntimeFirebaseConfig(rawSnippet: string): boolean {
  const parsed = parseFirebaseConfigSnippet(rawSnippet)
  if (!parsed) return false
  localStorage.setItem(RUNTIME_CONFIG_STORAGE_KEY, JSON.stringify(parsed))
  cachedServices = null
  return true
}

export function clearRuntimeFirebaseConfig(): void {
  localStorage.removeItem(RUNTIME_CONFIG_STORAGE_KEY)
  cachedServices = null
}

export function hasRuntimeFirebaseConfig(): boolean {
  return readRuntimeFirebaseConfig() !== null
}

export function getFirebaseServices(): FirebaseServices | null {
  if (cachedServices) return cachedServices

  const envConfig = readEnvFirebaseConfig()
  const runtimeConfig = envConfig ? null : readRuntimeFirebaseConfig()
  const config = envConfig ?? runtimeConfig
  if (!config) return null

  try {
    const existing = getApps()
    const app = existing.length > 0 ? existing[0] : initializeApp(config)
    const auth = getAuth(app)

    let db: Firestore
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      })
    } catch {
      db = getFirestore(app)
    }

    cachedServices = {
      app,
      auth,
      db,
      source: envConfig ? 'env' : 'runtime',
    }
    return cachedServices
  } catch (err) {
    console.error('Failed to initialize Firebase:', err)
    return null
  }
}

export async function signInWithGoogleAccount(): Promise<void> {
  const services = getFirebaseServices()
  if (!services) {
    throw new Error('Firebase is not configured yet')
  }
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })

  try {
    await signInWithPopup(services.auth, provider)
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? ''
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(services.auth, provider)
      return
    }
    throw err
  }
}

export async function signOutFromFirebase(): Promise<void> {
  const services = getFirebaseServices()
  if (!services) return
  await signOut(services.auth)
}

export function subscribeToAuthState(
  callback: (user: User | null) => void,
): () => void {
  const services = getFirebaseServices()
  if (!services) {
    callback(null)
    return () => {}
  }
  return onAuthStateChanged(services.auth, callback)
}
