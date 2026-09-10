import { Pool } from 'pg'
import { env } from './env'

/**
 * Lazily-created PostgreSQL pool. If DATABASE_URL is not configured, `pool`
 * stays null and the app falls back to demo-mode responses instead of
 * crashing, so the API can still boot for local frontend development.
 */
export const pool = env.databaseUrl
  ? new Pool({ connectionString: env.databaseUrl })
  : null

export function isDbConfigured() {
  return pool !== null
}
