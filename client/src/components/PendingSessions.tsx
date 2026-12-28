import { useState } from 'react'
import { getExerciseById } from '../exercises/library'
import { getApiErrorMessage } from '../services/api'
import { listPending, removePending } from '../services/pendingSessions'
import { saveSession } from '../services/sessions'

/** Sessions that were finished but never reached the server, with a way to try again. */
export default function PendingSessions({ userId, onSaved }: { userId: string; onSaved: () => void }) {
  const [pending, setPending] = useState(() => listPending(userId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (pending.length === 0) return null

  const retry = async () => {
    setSaving(true)
    setError(null)
    try {
      for (const session of pending) {
        await saveSession(session)
        removePending(userId, session.id)
      }
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'Still not able to save.'))
    }
    const remaining = listPending(userId)
    setPending(remaining)
    setSaving(false)
    if (remaining.length < pending.length) onSaved()
  }

  const discard = () => {
    if (!window.confirm('Delete these unsaved sessions? This cannot be undone.')) return
    pending.forEach((session) => removePending(userId, session.id))
    setPending([])
  }

  const names = pending.map((s) => getExerciseById(s.exerciseId)?.name ?? s.exerciseId).join(', ')
  return (
    <div role="alert" className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p>{pending.length === 1 ? '1 session has' : `${pending.length} sessions have`} not been saved yet: {names}.</p>
      {error && <p className="mt-1 text-red-700">{error}</p>}
      <div className="mt-3 flex gap-3">
        <button type="button" onClick={retry} disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Retry'}</button>
        <button type="button" onClick={discard} disabled={saving} className="btn-secondary">Discard</button>
      </div>
    </div>
  )
}
