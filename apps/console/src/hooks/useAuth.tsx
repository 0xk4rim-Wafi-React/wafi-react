// wafi-console - Auth hook
// Email/password login against the API, JWT kept in localStorage.

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import type { User } from '@wafi/core'

const TOKEN_KEY = 'wafi_token'

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) {
      setLoading(false)
      return
    }

    let cancelled = false
    fetch('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (response.status === 401) {
          localStorage.removeItem(TOKEN_KEY)
          return null
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const data = await response.json()
        return data.user as User
      })
      .then((current) => {
        if (!cancelled && current) setUser(current)
      })
      .catch(() => {
        // API unreachable: keep the token, stay logged out for now.
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const login = async (email: string, password: string) => {
    const response = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(typeof data.error === 'string' ? data.error : `HTTP ${response.status}`)
    }
    localStorage.setItem(TOKEN_KEY, data.token)
    setUser(data.user as User)
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
