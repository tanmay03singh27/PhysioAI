import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SavedPlan from '../components/SavedPlan'
import StatusMessage from '../components/StatusMessage'
import { EXERCISES } from '../exercises/library'
import { useAsyncData } from '../hooks/useAsyncData'
import { DEMO_MODE, getApiErrorMessage } from '../services/api'
import { createPlan, listPlans } from '../services/plans'
import type { BodyArea, Difficulty } from '../types/exercise'
import { availableAreas, availableDifficulties, choosePlanExercises, totalMinutes } from '../utils/catalogue'

// Only a label on the plan. It does not change which exercises are chosen.
const GOALS = ['Mobility', 'Strength', 'General fitness']
const AREAS = availableAreas(EXERCISES)

export default function Plan() {
  const navigate = useNavigate()
  const load = useCallback(() => listPlans(), [])
  const { data: plans, setData: setPlans, loading, error, reload } = useAsyncData(load, 'Your plans could not be loaded.')

  const [area, setArea] = useState<BodyArea>('Knee')
  const [difficulty, setDifficulty] = useState<Difficulty>('Beginner')
  const [minutes, setMinutes] = useState(15)
  const [goal, setGoal] = useState(GOALS[0])
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const difficulties = availableDifficulties(EXERCISES, area)
  const chosen = choosePlanExercises(EXERCISES, area, difficulty, minutes)

  const changeArea = (next: BodyArea) => {
    setArea(next)
    const options = availableDifficulties(EXERCISES, next)
    if (!options.includes(difficulty)) setDifficulty(options[0])
  }

  const create = async () => {
    setCreating(true)
    setCreateError(null)
    try {
      const plan = await createPlan({
        bodyArea: area, difficulty, durationMinutes: minutes, goal, exerciseIds: chosen.map((exercise) => exercise.id),
      })
      navigate(`/plan/${plan.id}`)
    } catch (cause) {
      setCreateError(getApiErrorMessage(cause, 'Your plan could not be created. Please try again.'))
      setCreating(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold text-ink-900">Your plans</h1>
      <p className="mt-1 text-ink-500">Pick a body area and we list matching exercises that fit your time. Plans are saved {DEMO_MODE ? 'in this browser' : 'to your account'}.</p>

      <section aria-labelledby="new-plan" className="card mt-6">
        <h2 id="new-plan" className="text-lg font-bold text-ink-900">New plan</h2>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          <label className="text-sm font-medium text-ink-700">
            Body area
            <select value={area} onChange={(e) => changeArea(e.target.value as BodyArea)} className="field">
              {AREAS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-ink-700">
            Difficulty
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} className="field">
              {difficulties.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-ink-700">
            Time available: {minutes} minutes
            <input type="range" min={5} max={30} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="mt-3 block w-full" />
          </label>
          <label className="text-sm font-medium text-ink-700">
            Goal
            <select value={goal} onChange={(e) => setGoal(e.target.value)} className="field">
              {GOALS.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-4 text-sm text-ink-700" aria-live="polite">
          Includes {chosen.map((exercise) => exercise.name).join(' and ')}, about {totalMinutes(chosen)} minutes.
        </p>
        <button type="button" onClick={create} disabled={creating} className="btn-primary mt-4">{creating ? 'Creating plan…' : 'Create plan'}</button>
        {createError && <p role="alert" className="mt-3 text-sm text-red-600">{createError}</p>}
      </section>

      <section aria-labelledby="saved-plans" className="mt-10">
        <h2 id="saved-plans" className="text-lg font-bold text-ink-900">Saved plans</h2>
        <div className="mt-4 space-y-3">
          {loading && <StatusMessage>Loading your plans…</StatusMessage>}
          {error && <StatusMessage tone="error" onRetry={reload}>{error}</StatusMessage>}
          {plans?.length === 0 && <StatusMessage>No saved plans yet. Create your first one above.</StatusMessage>}
          <ul className="space-y-3">
            {plans?.map((plan) => (
              <SavedPlan
                key={plan.id}
                plan={plan}
                onChanged={(changed) => setPlans(plans.map((p) => (p.id === changed.id ? changed : p)))}
                onDeleted={(id) => setPlans(plans.filter((p) => p.id !== id))}
              />
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
