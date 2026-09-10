import axios from 'axios'

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()

// A missing frontend API URL means the standalone client mode documented by
// the project. Set VITE_API_URL when the client should use the API instead.
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true' || !configuredApiUrl

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback
  if (!error.response) return 'The server could not be reached. Check that the backend is running and try again.'
  const serverMessage = error.response.data?.error
  if (typeof serverMessage === 'string' && serverMessage.length > 0) return serverMessage
  if (error.response.status === 401) return 'Your session has expired. Please log in again.'
  if (error.response.status >= 500) return 'The server could not complete that request. Please try again shortly.'
  return fallback
}

const api = axios.create({
  baseURL: configuredApiUrl || '/api',
  timeout: 8000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('physio_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export default api
