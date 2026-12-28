import api, { DEMO_MODE } from './api'
import * as demo from './demoStore'
import type { BodySide, RepEvent } from '../types/exercise'

export interface SavedRep {
  setNumber: number
  repNumber: number
  formScore: number
  violations: string[]
}

export interface SaveSessionPayload {
  /** Chosen here, so retrying after a timeout cannot store the session twice. */
  id: string
  exerciseId: string
  side: BodySide | null
  targetReps: number
  targetSets: number
  reps: SavedRep[]
  durationSeconds: number
  completedAt: string
}

export interface SessionSummary {
  id: string
  exerciseId: string
  exerciseName: string
  side: BodySide | null
  averageFormScore: number
  durationSeconds: number
  completedAt: string
  repCount: number
  isSample?: boolean
}

export interface SessionDetail extends SessionSummary {
  /** Null for sessions saved before sets were tracked. */
  targetReps: number | null
  targetSets: number | null
  reps: SavedRep[]
}

export function toSavedReps(reps: readonly RepEvent[]): SavedRep[] {
  return reps.map(({ setNumber, repNumber, formScore, violations }) => ({ setNumber, repNumber, formScore, violations }))
}

export async function saveSession(payload: SaveSessionPayload): Promise<void> {
  if (DEMO_MODE) return demo.saveSession(payload)
  await api.post('/sessions', payload)
}

export async function listSessions(offset = 0, limit = 20): Promise<{ sessions: SessionSummary[]; hasMore: boolean }> {
  if (DEMO_MODE) return demo.listSessions(offset, limit)
  const { data } = await api.get('/sessions', { params: { offset, limit } })
  return data
}

/** Returns null when the session does not exist (or belongs to someone else). */
export async function getSession(id: string): Promise<SessionDetail | null> {
  if (DEMO_MODE) return demo.getSession(id)
  const { data, status } = await api.get(`/sessions/${encodeURIComponent(id)}`, { validateStatus: isFoundOrMissing })
  return status === 200 ? data : null
}

/** 400 means the id in the address bar is not even an id, which is "not found" to the user. */
export function isFoundOrMissing(status: number): boolean {
  return status === 200 || status === 400 || status === 404
}
