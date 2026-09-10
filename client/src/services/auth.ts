import api, { DEMO_MODE } from './api'
import type { RepEvent } from '../types/exercise'

export interface AuthUser {
  id: string
  name: string
  email: string
  age?: number
  notes?: string
}

export interface AuthResponse {
  token: string
  user: AuthUser
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  if (DEMO_MODE) {
    return {
      token: 'demo-token',
      user: { id: 'demo-user', name: 'Demo Patient', email },
    }
  }
  const { data } = await api.post<AuthResponse>('/auth/login', { email, password })
  return data
}

export async function register(name: string, email: string, password: string, age: number, notes?: string): Promise<AuthResponse> {
  if (DEMO_MODE) {
    return {
      token: 'demo-token',
      user: { id: 'demo-user', name, email },
    }
  }
  const { data } = await api.post<AuthResponse>('/auth/register', { name, email, password, age, notes })
  return data
}

export async function me(): Promise<{ user: AuthUser }> {
  if (DEMO_MODE) {
    return { user: { id: 'demo-user', name: 'Demo Patient', email: 'demo@physio.ai' } }
  }
  const { data } = await api.get('/auth/me')
  return data
}

export async function logout(): Promise<{ ok: boolean }> {
  if (DEMO_MODE) return { ok: true }
  const { data } = await api.post('/auth/logout')
  return data
}

export interface SaveSessionPayload {
  exerciseId: string
  exerciseName: string
  reps: RepEvent[]
  targetReps: number
  averageFormScore: number
  bestFormScore: number
  durationSeconds: number
  completedAt: string
}

export async function saveSession(payload: SaveSessionPayload): Promise<{ ok: boolean; persisted?: boolean; sessionId?: string }> {
  if (DEMO_MODE) return { ok: true }
  if (import.meta.env.DEV) console.debug('[Session] POST /api/sessions payload', payload)
  try {
    const { data } = await api.post<{ ok: boolean; persisted?: boolean; sessionId?: string }>('/sessions', payload)
    if (import.meta.env.DEV) console.debug('[Session] POST /api/sessions response', data)
    return data
  } catch (error) {
    console.error('[Session] POST /api/sessions failed.', error)
    throw error
  }
}

export async function fetchDashboard() {
  const { data } = await api.get('/progress')
  return data
}
