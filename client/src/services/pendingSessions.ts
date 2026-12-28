import type { SaveSessionPayload } from './sessions'
import { readJson, writeJson } from '../utils/storage'

/**
 * Finished sessions wait here until the server confirms them, so a failed save
 * survives a page reload. Keyed by user: people sharing a computer must never
 * upload each other's sessions.
 */
const key = (userId: string) => `physio_pending_sessions_${userId}`

export function listPending(userId: string): SaveSessionPayload[] {
  return readJson<SaveSessionPayload[]>(key(userId), [])
}

export function addPending(userId: string, session: SaveSessionPayload): boolean {
  return writeJson(key(userId), [...listPending(userId).filter((s) => s.id !== session.id), session])
}

export function removePending(userId: string, sessionId: string) {
  writeJson(key(userId), listPending(userId).filter((s) => s.id !== sessionId))
}
