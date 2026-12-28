import { useCallback, useState } from 'react'
import { getApiErrorMessage } from '../services/api'
import { addPending, removePending } from '../services/pendingSessions'
import { saveSession, type SaveSessionPayload } from '../services/sessions'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed'

/**
 * Saves a finished session. It is written to this browser first and removed only
 * after the server confirms it, so a failure (or a closed tab) loses nothing.
 */
export function useSessionSave(userId: string) {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const save = useCallback(async (session: SaveSessionPayload) => {
    setStatus('saving')
    setError(null)
    addPending(userId, session)
    try {
      await saveSession(session)
      removePending(userId, session.id)
      setStatus('saved')
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'Your session could not be saved.'))
      setStatus('failed')
    }
  }, [userId])

  return { status, error, save }
}
