import type { User } from 'firebase/auth'

const env = import.meta.env
export const firebaseConfigured = Boolean(
  env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_AUTH_DOMAIN && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_STORAGE_BUCKET && env.VITE_FIREBASE_APP_ID,
)

let servicePromise: Promise<{
  auth: import('firebase/auth').Auth
  db: import('firebase/firestore').Firestore
  storage: import('firebase/storage').FirebaseStorage
  functions: import('firebase/functions').Functions
  authSdk: typeof import('firebase/auth')
  functionsSdk: typeof import('firebase/functions')
}> | undefined

async function loadFirebase() {
  if (!firebaseConfigured) throw new Error('Firebase is not configured. Use the clearly labeled demo account for this prototype.')
  servicePromise ??= Promise.all([
    import('firebase/app'), import('firebase/auth'), import('firebase/firestore'), import('firebase/storage'), import('firebase/functions'),
  ]).then(([appSdk, authSdk, firestoreSdk, storageSdk, functionsSdk]) => {
    const app = appSdk.getApps()[0] ?? appSdk.initializeApp({
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      appId: env.VITE_FIREBASE_APP_ID,
    })
    return {
      auth: authSdk.getAuth(app), db: firestoreSdk.getFirestore(app), storage: storageSdk.getStorage(app),
      functions: functionsSdk.getFunctions(app, env.VITE_FIREBASE_FUNCTIONS_REGION || 'asia-south1'), authSdk, functionsSdk,
    }
  })
  return servicePromise
}

export async function getFirebaseServices() {
  return loadFirebase()
}

export async function listenForUser(callback: (user: User | null) => void) {
  const { auth, authSdk } = await loadFirebase()
  return authSdk.onAuthStateChanged(auth, callback)
}

export async function signInGoogle() {
  const { auth, functions, authSdk, functionsSdk } = await loadFirebase()
  const provider = new authSdk.GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const result = await authSdk.signInWithPopup(auth, provider)
  try {
    const ensureCampus = functionsSdk.httpsCallable(functions, 'ensureCampusAccess')
    await ensureCampus()
    await result.user.getIdToken(true)
  } catch (error) {
    await authSdk.signOut(auth)
    throw error
  }
  return result.user
}

export async function signOutUser() {
  if (!firebaseConfigured) return
  const { auth, authSdk } = await loadFirebase()
  await authSdk.signOut(auth)
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong. Please try again.'
}
