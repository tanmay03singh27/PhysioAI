import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiErrorMessage } from '../services/api'
import { deletePlan, renamePlan, type PlanDetails } from '../services/plans'

interface Props {
  plan: PlanDetails
  onChanged: (plan: PlanDetails) => void
  onDeleted: (id: string) => void
}

/** One row of the saved plans list: open, rename, delete. */
export default function SavedPlan({ plan, onChanged, onDeleted }: Props) {
  const [name, setName] = useState<string | null>(null) // null = not renaming
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (cause) {
      setError(getApiErrorMessage(cause, fallback))
      setBusy(false)
    }
  }

  const rename = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name?.trim()
    if (!trimmed) return
    void run(async () => {
      onChanged(await renamePlan(plan.id, trimmed))
      setName(null)
      setBusy(false)
    }, 'The plan could not be renamed.')
  }

  const remove = () => {
    if (!window.confirm(`Delete the plan "${plan.name}"?`)) return
    void run(async () => {
      await deletePlan(plan.id)
      onDeleted(plan.id)
    }, 'The plan could not be deleted.')
  }

  return (
    <li className="card">
      {name === null ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-ink-900">{plan.name}</p>
            <p className="text-sm text-ink-500">{plan.bodyArea} · {plan.difficulty} · {plan.exerciseIds.length} {plan.exerciseIds.length === 1 ? 'exercise' : 'exercises'} · saved {new Date(plan.createdAt).toLocaleDateString()}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/plan/${plan.id}`} className="btn-primary px-4" aria-label={`Open ${plan.name}`}>Open</Link>
            <button type="button" onClick={() => setName(plan.name)} disabled={busy} className="btn-secondary px-4" aria-label={`Rename ${plan.name}`}>Rename</button>
            <button type="button" onClick={remove} disabled={busy} className="btn-secondary px-4 text-red-700" aria-label={`Delete ${plan.name}`}>Delete</button>
          </div>
        </div>
      ) : (
        <form onSubmit={rename} className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1 text-sm font-medium text-ink-700">
            Plan name
            <input autoFocus required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="field" />
          </label>
          <button type="submit" disabled={busy || !name.trim()} className="btn-primary px-4">Save</button>
          <button type="button" onClick={() => setName(null)} disabled={busy} className="btn-secondary px-4">Cancel</button>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </li>
  )
}
