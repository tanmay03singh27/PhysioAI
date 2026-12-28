import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import PlanExercises from '../components/PlanExercises'
import StatusMessage from '../components/StatusMessage'
import { useAsyncData } from '../hooks/useAsyncData'
import { getPlanById } from '../services/plans'
import NotFound from './NotFound'

export default function PlanDetail() {
  const { id = '' } = useParams()
  const load = useCallback(() => getPlanById(id), [id])
  const { data: plan, loading, error, reload } = useAsyncData(load, 'This plan could not be loaded.')

  if (loading || error) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {error ? <StatusMessage tone="error" onRetry={reload}>{error}</StatusMessage> : <StatusMessage>Loading plan…</StatusMessage>}
      </div>
    )
  }
  if (!plan) return <NotFound message="This plan does not exist, or it was deleted." />

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link to="/plan" className="text-sm font-semibold text-brand-700">← All plans</Link>
      <h1 className="mt-3 text-3xl font-extrabold text-ink-900">{plan.name}</h1>
      <p className="mt-1 text-ink-500">{plan.description}</p>
      <div className="mt-6"><PlanExercises exerciseIds={plan.exerciseIds} /></div>
      <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        This plan is general exercise guidance, not a diagnosis or treatment. Stop if anything hurts.
      </p>
    </div>
  )
}
