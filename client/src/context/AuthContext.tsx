import React, { useEffect, useState } from 'react'
import * as authService from '../services/auth'
import type { AuthUser } from '../services/auth'
import { isUnauthorized } from '../services/api'
import { readJson, writeJson } from '../utils/storage'
import { AuthContext } from './authContextValue'

function readStoredUser(): AuthUser | null {
  return localStorage.getItem('physio_token') ? readJson<AuthUser | null>('physio_user', null) : null
}

function clearStoredLogin() {
  localStorage.removeItem('physio_token')
  localStorage.removeItem('physio_user')
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(readStoredUser)

  useEffect(() => {
    const stored = readStoredUser()
    if (!stored) return
    authService
      .me(stored)
      .then((data) => setUser(data.user))
      .catch((error) => {
        // Only a rejected token ends the login. An unreachable server does not.
        if (!isUnauthorized(error)) return
        clearStoredLogin()
        setUser(null)
      })
  }, [])

  const persist = (token: string, u: AuthUser) => {
    localStorage.setItem('physio_token', token)
    writeJson('physio_user', u)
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
    clearStoredLogin()
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, register, logout }}>{children}</AuthContext.Provider>
}
