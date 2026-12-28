import axios from 'axios'

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()

// A missing frontend API URL means the standalone client mode documented by
// the project. Set VITE_API_URL when the client should use the API instead.
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true' || !configuredApiUrl

export function isUnauthorized(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401
}

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback
  if (!error.response) return 'The server could not be reached. It may be starting up, or you may be offline. Please try again in a moment.'
  const serverMessage = error.response.data?.error
  if (typeof serverMessage === 'string' && serverMessage.length > 0) return serverMessage
  if (error.response.status === 401) return 'Your session has expired. Please log in again.'
  if (error.response.status >= 500) return 'The server could not complete that request. Please try again shortly.'
  return fallback
}

const api = axios.create({
  baseURL: configuredApiUrl || '/api',
  // Free hosting plans put idle servers to sleep, and the first request has to wake them.
  timeout: 20_000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('physio_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export default api
