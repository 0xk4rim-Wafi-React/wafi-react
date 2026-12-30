// wafi-console - Auth hook
// Simplified auth for demo - in production, use OIDC + token refresh.

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import type { User, UserRole } from '@wafi/core'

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
    // Check for existing session
    const token = localStorage.getItem('wafi_token')
    if (token) {
      // In production, validate token with API
      setUser({
        id: 'user_1',
        tenantId: 'tenant_1',
        email: 'admin@wafi.local',
        name: 'Admin User',
        role: 'admin',
        webauthnCredentials: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      } as any)
    }
    setLoading(false)
  }, [])

  const login = async (email: string, password: string) => {
    // In production, call API
    const mockUser = {
      id: 'user_1',
      tenantId: 'tenant_1',
      email,
      name: email.split('@')[0] || email,
      role: 'admin',
      webauthnCredentials: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    } as any
    localStorage.setItem('wafi_token', 'mock_token')
    setUser(mockUser)
  }

  const logout = () => {
    localStorage.removeItem('wafi_token')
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