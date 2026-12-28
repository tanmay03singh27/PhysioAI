import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import PendingSessions from '../components/PendingSessions'
import SampleBadge from '../components/SampleBadge'
import StatCard from '../components/StatCard'
import StatusMessage from '../components/StatusMessage'
import { getExerciseById } from '../exercises/library'
import { useAsyncData } from '../hooks/useAsyncData'
import { DEMO_MODE } from '../services/api'
import { addSampleData, hasSampleData, removeSampleData } from '../services/demoStore'
import { fetchProgress, type ProgressSummary } from '../services/progress'
import { useAuth } from '../context/authContextValue'

export default function Dashboard() {
  const { user } = useAuth()
  const load = useCallback(() => fetchProgress(), [])
  const { data, loading, error, reload } = useAsyncData(load, 'Your progress could not be loaded.')
  const [sampleError, setSampleError] = useState<string | null>(null)

  const changeSampleData = (change: () => void) => {
    try {
      setSampleError(null)
      change()
      void reload()
    } catch (cause) {
      setSampleError(cause instanceof Error ? cause.message : 'Sample data could not be changed.')
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold text-ink-900">
        Welcome back{user ? `, ${user.name.split(' ')[0]}` : ''}
      </h1>
      <p className="mt-1 text-ink-500">Your sessions, form scores and streak.</p>

      {user && <PendingSessions userId={user.id} onSaved={reload} />}

      <div className="mt-4 space-y-3">
        {loading && !data && <StatusMessage>Loading your dashboard…</StatusMessage>}
        {error && <StatusMessage tone="error" onRetry={reload}>{error}</StatusMessage>}
        {data?.totalSessions === 0 && <StatusMessage>Start your first exercise session to see your progress here.</StatusMessage>}
        {DEMO_MODE && data && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span className="flex-1">
              <strong>Demo mode.</strong> Sessions are stored only in this browser.
              {hasSampleData() && ' The numbers below include invented sample data.'}
            </span>
            {hasSampleData()
              ? <button type="button" className="btn-secondary" onClick={() => changeSampleData(removeSampleData)}>Remove sample data</button>
              : <button type="button" className="btn-secondary" onClick={() => changeSampleData(addSampleData)}>Load sample data</button>}
          </div>
        )}
        {sampleError && <StatusMessage tone="error">{sampleError}</StatusMessage>}
      </div>

      {data && <Progress data={data} />}
    </div>
  )
}

function Progress({ data }: { data: ProgressSummary }) {
  return (
    <>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Sessions completed" value={String(data.totalSessions)} />
        <StatCard label="Exercise minutes" value={`${data.totalExerciseMinutes}m`} />
        <StatCard label="Average form score" value={data.totalSessions ? `${data.averageFormScore}%` : '—'} />
        <StatCard label="Consistency streak" value={`${data.currentStreakDays} ${data.currentStreakDays === 1 ? 'day' : 'days'}`} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 font-semibold text-ink-900">Form score, last 7 days</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data.weeklyProgress}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="formScore" name="Form score" stroke="#1f7860" strokeWidth={3} dot connectNulls isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h2 className="mb-4 font-semibold text-ink-900">Reps, last 7 days</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.weeklyProgress}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="reps" name="Reps" isAnimationActive={false} fill="#4bb191" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="mb-4 font-semibold text-ink-900">Recent sessions</h2>
          {data.recentSessions.length === 0 ? (
            <div className="rounded-3xl border border-ink-900/10 p-6 text-sm text-ink-500">
              No sessions yet. Complete an exercise to populate this list.
            </div>
          ) : (
            <div className="divide-y divide-ink-900/5">
              {data.recentSessions.map((s) => (
                <Link key={s.id} to={`/history/${s.id}`} className="flex items-center justify-between py-3 text-sm hover:bg-ink-900/5">
                  <div>
                    <p className="flex items-center gap-2 font-medium text-ink-900">{s.exerciseName}{s.isSample && <SampleBadge />}</p>
                    <p className="text-ink-500">{new Date(s.completedAt).toLocaleDateString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-ink-900">{s.durationMinutes} min</p>
                    <p className="text-brand-700">{s.formScore}% form</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <h2 className="mb-4 font-semibold text-ink-900">Recommended for you</h2>
          {data.recommended.length === 0 ? (
            <div className="rounded-3xl border border-ink-900/10 p-6 text-sm text-ink-500">
              Recommendations will appear after you complete your first exercise or create a plan.
            </div>
          ) : (
            <div className="space-y-3">
              {data.recommended.map((id) => {
                const ex = getExerciseById(id)
                if (!ex) return null
                return (
                  <Link key={id} to={`/exercise/${id}`} className="flex items-center gap-3 rounded-lg border border-ink-900/5 p-3 hover:bg-ink-900/5">
                    <span className="text-2xl">{ex.imageEmoji}</span>
                    <div>
                      <p className="text-sm font-medium text-ink-900">{ex.name}</p>
                      <p className="text-xs text-ink-500">{ex.bodyArea}</p>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
