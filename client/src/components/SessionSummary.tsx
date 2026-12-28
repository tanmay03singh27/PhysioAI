import { useNavigate } from 'react-router-dom'
import type { SaveStatus } from '../hooks/useSessionSave'

interface Props {
  reps: number
  sets: number
  averageFormScore: number | null
  durationSeconds: number
  status: SaveStatus
  error: string | null
  onRetry: () => void
}

export default function SessionSummary({ reps, sets, averageFormScore, durationSeconds, status, error, onRetry }: Props) {
  const navigate = useNavigate()
  return (
    <div className="mx-auto max-w-lg text-center">
      <h1 className="text-2xl font-extrabold text-ink-900">{reps > 0 ? 'Session complete 🎉' : 'Session ended'}</h1>
      <div className="card mt-6 grid grid-cols-3 gap-3">
        <Figure value={String(reps)} label={`Reps in ${sets} ${sets === 1 ? 'set' : 'sets'}`} />
        <Figure value={averageFormScore === null ? '—' : `${averageFormScore}%`} label="Avg. form score" />
        <Figure value={`${Math.floor(durationSeconds / 60)}m ${durationSeconds % 60}s`} label="Duration" />
      </div>

      <div role="status" className="mt-4 text-sm text-ink-700">
        {reps === 0 && 'No complete reps were counted, so there is nothing to save.'}
        {status === 'saving' && 'Saving session…'}
        {status === 'saved' && 'Session saved.'}
      </div>
      {status === 'failed' && (
        <div role="alert" className="mt-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          <p className="mt-1">Your results are kept on this device. You can retry now, or later from the dashboard.</p>
          <button type="button" onClick={onRetry} className="btn-primary mt-3">Retry</button>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => navigate('/dashboard')} disabled={status === 'saving'} className="btn-primary flex-1">View Dashboard</button>
        <button type="button" onClick={() => navigate('/exercises')} className="btn-secondary flex-1">More Exercises</button>
      </div>
    </div>
  )
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="text-2xl font-extrabold text-ink-900">{value}</p>
      <p className="text-xs text-ink-500">{label}</p>
    </div>
  )
}
