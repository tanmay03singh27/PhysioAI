import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import SampleBadge from '../components/SampleBadge'
import StatusMessage from '../components/StatusMessage'
import { useAsyncData } from '../hooks/useAsyncData'
import { getApiErrorMessage } from '../services/api'
import { listSessions } from '../services/sessions'
import { formatDuration } from '../utils/sessionClock'

export default function History() {
  const load = useCallback(() => listSessions(), [])
  const { data, setData, loading, error, reload } = useAsyncData(load, 'Your history could not be loaded.')
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState<string | null>(null)

  const loadMore = async () => {
    if (!data) return
    setLoadingMore(true)
    setMoreError(null)
    try {
      const next = await listSessions(data.sessions.length)
      setData({ sessions: [...data.sessions, ...next.sessions], hasMore: next.hasMore })
    } catch (cause) {
      setMoreError(getApiErrorMessage(cause, 'More sessions could not be loaded.'))
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold text-ink-900">Session history</h1>
      <p className="mt-1 text-ink-500">Open a session to see every rep.</p>

      <div className="mt-6 space-y-3">
        {loading && <StatusMessage>Loading your sessions…</StatusMessage>}
        {error && <StatusMessage tone="error" onRetry={reload}>{error}</StatusMessage>}
        {data?.sessions.length === 0 && (
          <StatusMessage>No sessions yet. <Link to="/exercises" className="font-semibold underline">Choose an exercise</Link> to start.</StatusMessage>
        )}
        <ul className="space-y-3">
          {data?.sessions.map((session) => (
            <li key={session.id}>
              <Link to={`/history/${session.id}`} className="card flex items-center justify-between gap-4 hover:border-brand-300">
                <span>
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">{session.exerciseName}{session.isSample && <SampleBadge />}</span>
                  <span className="block text-sm text-ink-500">{new Date(session.completedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                </span>
                <span className="text-right text-sm">
                  <span className="block font-semibold text-brand-700">{Math.round(session.averageFormScore)}% form</span>
                  <span className="block text-ink-500">{session.repCount} reps · {formatDuration(session.durationSeconds)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {moreError && <StatusMessage tone="error">{moreError}</StatusMessage>}
        {data?.hasMore && (
          <button type="button" onClick={loadMore} disabled={loadingMore} className="btn-secondary w-full">{loadingMore ? 'Loading…' : 'Load more'}</button>
        )}
      </div>
    </div>
  )
}
