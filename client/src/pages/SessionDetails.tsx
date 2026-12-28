import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import SampleBadge from '../components/SampleBadge'
import StatCard from '../components/StatCard'
import StatusMessage from '../components/StatusMessage'
import { useAsyncData } from '../hooks/useAsyncData'
import { getSession } from '../services/sessions'
import { formatDuration } from '../utils/sessionClock'
import NotFound from './NotFound'

export default function SessionDetails() {
  const { id = '' } = useParams()
  const load = useCallback(() => getSession(id), [id])
  const { data: session, loading, error, reload } = useAsyncData(load, 'This session could not be loaded.')

  if (loading || error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        {error ? <StatusMessage tone="error" onRetry={reload}>{error}</StatusMessage> : <StatusMessage>Loading session…</StatusMessage>}
      </div>
    )
  }
  if (!session) return <NotFound message="This session does not exist in your history." />

  const sets = [...new Set(session.reps.map((rep) => rep.setNumber))]
  const best = Math.max(...session.reps.map((rep) => rep.formScore), 0)

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link to="/history" className="text-sm font-semibold text-brand-700">← All sessions</Link>
      <h1 className="mt-3 flex flex-wrap items-center gap-3 text-3xl font-extrabold text-ink-900">
        {session.exerciseName}{session.isSample && <SampleBadge />}
      </h1>
      <p className="mt-1 text-ink-500">
        {new Date(session.completedAt).toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })}
        {session.side && ` · ${session.side} side`}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Reps" value={String(session.repCount)} hint={session.targetReps && session.targetSets ? `of ${session.targetReps * session.targetSets} planned` : undefined} />
        <StatCard label="Average form" value={`${Math.round(session.averageFormScore)}%`} />
        <StatCard label="Best rep" value={`${Math.round(best)}%`} />
        <StatCard label="Duration" value={formatDuration(session.durationSeconds)} />
      </div>

      {sets.map((set) => (
        <section key={set} className="card mt-6">
          <h2 className="font-semibold text-ink-900">Set {set}</h2>
          <table className="mt-2 w-full text-left text-sm">
            <thead className="text-xs text-ink-500">
              <tr><th scope="col" className="py-2 pr-4 font-medium">Rep</th><th scope="col" className="py-2 pr-4 font-medium">Form</th><th scope="col" className="py-2 font-medium">Feedback</th></tr>
            </thead>
            <tbody className="divide-y divide-ink-900/5">
              {session.reps.filter((rep) => rep.setNumber === set).map((rep) => (
                <tr key={rep.repNumber}>
                  <td className="py-2 pr-4">{rep.repNumber}</td>
                  <td className="py-2 pr-4 font-semibold text-ink-900">{Math.round(rep.formScore)}%</td>
                  <td className="py-2 text-ink-700">{rep.violations.length ? rep.violations.join(' ') : 'No corrections'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  )
}
