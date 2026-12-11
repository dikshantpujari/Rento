import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AppUser } from './types'
import { demoUsers } from './data/demo'
import { listenForUser, signInGoogle, signOutUser, errorMessage, firebaseConfigured } from './services/firebase'

interface ContextValue {
  user: AppUser | null
  loginOpen: boolean
  openLogin: () => void
  closeLogin: () => void
  loginDemo: (uid?: string) => void
  loginGoogle: () => Promise<void>
  logout: () => Promise<void>
  toast: (message: string, kind?: 'success' | 'error') => void
  toastState: { message: string; kind: 'success' | 'error' } | null
  refresh: () => void
  revision: number
}

const AppContext = createContext<ContextValue | null>(null)
const DEMO_SESSION = 'rento-demo-user-v1'

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [loginOpen, setLoginOpen] = useState(false)
  const [toastState, setToastState] = useState<ContextValue['toastState']>(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (firebaseConfigured) {
      let cancelled = false
      let unsubscribe: () => void = () => {}
      void listenForUser(firebaseUser => {
        setUser(firebaseUser ? { uid: firebaseUser.uid, name: firebaseUser.displayName || 'Student', email: firebaseUser.email || undefined, photoURL: firebaseUser.photoURL || undefined } : null)
      }).then(stop => { if (cancelled) stop(); else unsubscribe = stop }).catch(error => {
        setToastState({ message: errorMessage(error), kind: 'error' })
      })
      return () => { cancelled = true; unsubscribe() }
    }
    const sync = () => {
      const uid = localStorage.getItem(DEMO_SESSION)
      const selected = demoUsers.find(x => x.uid === uid)
      setUser(selected ? { ...selected, demo: true } : null)
    }
    sync()
    window.addEventListener('storage', sync)
    window.addEventListener('rento-auth-change', sync)
    return () => { window.removeEventListener('storage', sync); window.removeEventListener('rento-auth-change', sync) }
  }, [])

  const toast = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    setToastState({ message, kind })
    window.setTimeout(() => setToastState(null), 3600)
  }, [])
  const loginDemo = useCallback((uid = demoUsers[0].uid) => {
    localStorage.setItem(DEMO_SESSION, uid)
    const selected = demoUsers.find(x => x.uid === uid) ?? demoUsers[0]
    setUser({ ...selected, demo: true })
    setLoginOpen(false)
    toast(`You’re signed in as ${selected.name} in demo mode.`)
  }, [toast])
  const loginGoogle = useCallback(async () => {
    try {
      await signInGoogle()
      setLoginOpen(false)
      toast('You’re signed in.')
    } catch (error) {
      toast(errorMessage(error), 'error')
      throw error
    }
  }, [toast])
  const logout = useCallback(async () => {
    await signOutUser()
    localStorage.removeItem(DEMO_SESSION)
    setUser(null)
    window.dispatchEvent(new Event('rento-auth-change'))
    toast('You’re signed out.')
  }, [toast])
  const value = useMemo(() => ({
    user, loginOpen, openLogin: () => setLoginOpen(true), closeLogin: () => setLoginOpen(false), loginDemo, loginGoogle, logout,
    toast, toastState, refresh: () => setRevision(x => x + 1), revision,
  }), [user, loginOpen, loginDemo, loginGoogle, logout, toast, toastState, revision])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used inside AppProvider')
  return value
}
