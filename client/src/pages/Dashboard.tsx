import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import StatCard from '../components/StatCard'
import { getApiErrorMessage } from '../services/api'
import { fetchProgress, ProgressSummary } from '../services/progress'
import { getExerciseById } from '../exercises'
import { useAuth } from '../context/AuthContext'

const defaultProgress: ProgressSummary = {
  totalSessions: 0,
  totalExerciseMinutes: 0,
  averageFormScore: 0,
  currentStreakDays: 0,
  recentSessions: [],
  weeklyProgress: Array.from({ length: 7 }, (_, index) => ({
    day: new Date(Date.now() - (6 - index) * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { weekday: 'short' }),
    formScore: 0,
    reps: 0,
  })),
  recommended: [],
}

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState<ProgressSummary>(defaultProgress)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const loadProgress = () => {
      setLoading(true)
      setError(null)
      return fetchProgress()
        .then((progress) => setData(progress))
        .catch((error) => {
        setError(getApiErrorMessage(error, 'Your progress could not be loaded. Please try again.'))
      })
        .finally(() => setLoading(false))
    }
    void loadProgress()
    window.addEventListener('physio-session-saved', loadProgress)
    return () => window.removeEventListener('physio-session-saved', loadProgress)
  }, [])

  if (loading) {
    return <div className="mx-auto max-w-7xl px-6 py-16 text-center text-ink-500">Loading your dashboard…</div>
  }

  const isEmpty = data.totalSessions === 0
  const statusMessage = error ?? (isEmpty ? 'Start your first exercise session to see your progress here.' : null)

  return (
    <div className="mx-auto max-w-7xl px-6 py-12">
      <h1 className="text-3xl font-extrabold text-ink-900">
        Welcome back{user ? `, ${user.name.split(' ')[0]}` : ''}
      </h1>
      <p className="mt-1 text-ink-500">Here's how your recovery is progressing.</p>

      {statusMessage && (
        <div className="mt-4 rounded-2xl border border-ink-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          {statusMessage}
        </div>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Sessions completed" value={String(data.totalSessions)} />
        <StatCard label="Exercise minutes" value={`${data.totalExerciseMinutes}m`} />
        <StatCard label="Average form score" value={`${data.averageFormScore}%`} />
        <StatCard label="Consistency streak" value={`${data.currentStreakDays} days`} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-4 font-semibold text-ink-900">Form accuracy over time</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data.weeklyProgress}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="formScore" stroke="#1f7860" strokeWidth={3} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3 className="mb-4 font-semibold text-ink-900">Repetitions per day</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.weeklyProgress}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="reps" fill="#4bb191" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h3 className="mb-4 font-semibold text-ink-900">Recent sessions</h3>
          {data.recentSessions.length === 0 ? (
            <div className="rounded-3xl border border-ink-200 p-6 text-sm text-ink-500">
              No sessions yet. Complete an exercise to populate this list.
            </div>
          ) : (
            <div className="divide-y divide-ink-900/5">
              {data.recentSessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-ink-900">{s.exerciseName}</p>
                    <p className="text-ink-500">{s.completedAt ? new Date(s.completedAt).toLocaleDateString() : 'Recent'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-ink-900">{s.durationMinutes} min</p>
                    <p className="text-brand-700">{s.formScore}% form</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <h3 className="mb-4 font-semibold text-ink-900">Recommended for you</h3>
          {data.recommended.length === 0 ? (
            <div className="rounded-3xl border border-ink-200 p-6 text-sm text-ink-500">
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
    </div>
  )
}
