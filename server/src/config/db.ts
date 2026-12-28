import { Pool } from 'pg'
import { env } from './env'
import { HttpError } from '../utils/httpError'

/**
 * PostgreSQL pool. If DATABASE_URL is not configured, `pool` stays null so the
 * API can still boot, and every route that needs data answers 503.
 */
export const pool = env.databaseUrl
  ? new Pool({ connectionString: env.databaseUrl })
  : null

// Without this listener, a dropped idle connection would crash the process.
pool?.on('error', (error) => console.error('[db] Idle client error', error.message))

export function isDbConfigured() {
  return pool !== null
}

export function getPool(): Pool {
  if (!pool) throw new HttpError(503, 'Database is not configured. Set DATABASE_URL to enable accounts and history.')
  return pool
}
