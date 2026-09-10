import React, { createContext, useContext, useEffect, useState } from 'react'
import * as authService from '../services/auth'
import type { AuthUser } from '../services/auth'

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string, age: number, notes?: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('physio_token')
    const raw = localStorage.getItem('physio_user')
    if (token && raw) {
      try {
        const parsed = JSON.parse(raw) as AuthUser
        setUser(parsed)
      } catch {
        localStorage.removeItem('physio_user')
      }
      authService
        .me()
        .then((data) => setUser(data.user))
        .catch(() => {
          localStorage.removeItem('physio_token')
          localStorage.removeItem('physio_user')
          setUser(null)
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const persist = (token: string, u: AuthUser) => {
    localStorage.setItem('physio_token', token)
    localStorage.setItem('physio_user', JSON.stringify(u))
    setUser(u)
  }

  const login = async (email: string, password: string) => {
    const res = await authService.login(email, password)
    persist(res.token, res.user)
  }

  const register = async (name: string, email: string, password: string, age: number, notes?: string) => {
    const res = await authService.register(name, email, password, age, notes)
    persist(res.token, res.user)
  }

  const logout = () => {
    localStorage.removeItem('physio_token')
    localStorage.removeItem('physio_user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
