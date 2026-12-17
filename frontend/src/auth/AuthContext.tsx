import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setUnauthorizedHandler } from '../api/client'
import { authApi } from '../api/endpoints'
import type { User } from '../api/types'

type Status = 'loading' | 'authenticated' | 'anonymous'

interface AuthContextValue {
  user: User | null
  status: Status
  sessionExpired: boolean
  /** Signs in to one system; the server refuses an account that cannot use it, before any session exists. */
  login: (username: string, password: string) => Promise<User>
  logout: () => Promise<void>
  /** Reloads the signed-in user (e.g. after administrators edit their own account). */
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [sessionExpired, setSessionExpired] = useState(false)

  // Restore an existing session on load (the session cookie itself is HttpOnly).
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await authApi.csrf()
        const me = await authApi.me()
        if (!cancelled) {
          setUser(me)
          setStatus('authenticated')
        }
      } catch {
        if (!cancelled) {
          setUser(null)
          setStatus('anonymous')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Any 401 while signed in means the server-side session expired.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser((current) => {
        if (current) setSessionExpired(true)
        return null
      })
      setStatus('anonymous')
    })
    return () => setUnauthorizedHandler(null)
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    await authApi.csrf()
    const me = await authApi.login(username, password)
    setUser(me)
    setStatus('authenticated')
    setSessionExpired(false)
    return me
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      setUser(null)
      setStatus('anonymous')
      setSessionExpired(false)
    }
  }, [])

  const refreshUser = useCallback(async () => {
    try {
      setUser(await authApi.me())
    } catch {
      // A 401 is handled by the unauthorized handler (session ended).
    }
  }, [])

  const value = useMemo(
    () => ({ user, status, sessionExpired, login, logout, refreshUser }),
    [user, status, sessionExpired, login, logout, refreshUser],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
