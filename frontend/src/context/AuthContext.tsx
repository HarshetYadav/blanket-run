import React, { createContext, useCallback, useContext, useState } from 'react'
import { DEMO_USERS } from '../data/demoData'
import type { User, UserRole } from '../types'

interface AuthContextValue {
  user: User | null
  isDemo: boolean
  login: (role: UserRole) => void
  logout: () => void
  switchRole: (role: UserRole) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

const ROLE_DEFAULT_USERS: Record<UserRole, string> = {
  admin: 'user-admin-001',
  donation_center: 'user-dc-001',
  shelter: 'user-sh-001',
  volunteer: 'user-vol-001',
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const saved = sessionStorage.getItem('blanketrun_demo_user')
    if (saved) {
      try { return JSON.parse(saved) } catch { return null }
    }
    return null
  })

  const login = useCallback((role: UserRole) => {
    const userId = ROLE_DEFAULT_USERS[role]
    const found = DEMO_USERS.find(u => u.userId === userId) ?? null
    setUser(found)
    if (found) sessionStorage.setItem('blanketrun_demo_user', JSON.stringify(found))
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    sessionStorage.removeItem('blanketrun_demo_user')
  }, [])

  const switchRole = useCallback((role: UserRole) => {
    login(role)
  }, [login])

  return (
    <AuthContext.Provider value={{ user, isDemo: true, login, logout, switchRole }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
