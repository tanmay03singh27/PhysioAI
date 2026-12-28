import api, { DEMO_MODE } from './api'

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
      user: { id: 'demo-user', name: 'Demo User', email },
    }
  }
  const { data } = await api.post<AuthResponse>('/auth/login', { email, password })
  return data
}

export async function register(name: string, email: string, password: string, age: number, notes?: string): Promise<AuthResponse> {
  if (DEMO_MODE) {
    return {
      token: 'demo-token',
      user: { id: 'demo-user', name, email, age, notes },
    }
  }
  const { data } = await api.post<AuthResponse>('/auth/register', { name, email, password, age, notes })
  return data
}

/** Checks the stored login with the server. In demo mode the stored user is all there is. */
export async function me(storedUser: AuthUser): Promise<{ user: AuthUser }> {
  if (DEMO_MODE) return { user: storedUser }
  const { data } = await api.get('/auth/me')
  return data
}
