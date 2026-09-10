import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { createPlan } from '../services/plans'
import { EXERCISES, getExerciseById } from '../exercises'
import type { BodyArea, Difficulty, ExerciseDefinition } from '../types/exercise'

const AREAS: BodyArea[] = ['Neck', 'Shoulder', 'Back', 'Hip', 'Knee', 'Ankle', 'General Mobility']
const DIFFICULTIES: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced']
const GOALS = ['Pain relief', 'Mobility', 'Strength', 'Post-injury recovery']

export default function Plan() {
  const [area, setArea] = useState<BodyArea>('Knee')
  const [difficulty, setDifficulty] = useState<Difficulty>('Beginner')
  const [duration, setDuration] = useState(15)
  const [goal, setGoal] = useState(GOALS[0])
  const [plan, setPlan] = useState<Awaited<ReturnType<typeof createPlan>>['plan'] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const bodyExerciseIds = useMemo(
    () => EXERCISES.filter((e) => e.bodyArea === area && (difficulty === 'Beginner' ? true : e.difficulty === difficulty)).slice(0, 3).map((ex) => ex.id),
    [area, difficulty],
  )

  const planExercises = plan ? plan.exerciseIds.map((id) => getExerciseById(id)).filter((ex): ex is ExerciseDefinition => Boolean(ex)) : []

  const handleGenerate = async () => {
    setError(null)
    setLoading(true)
    try {
      const response = await createPlan({
        bodyArea: area,
        difficulty,
        durationMinutes: duration,
        goal,
        exerciseIds: bodyExerciseIds,
      })
      setPlan(response.plan)
    } catch {
      setError('Unable to create your plan right now. Please try again later.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-extrabold text-ink-900">Your Physio Plan</h1>
      <p className="mt-1 text-ink-500">Tell us your goals and we'll build a simple, structured session that is saved to your account.</p>

      <div className="card mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <label className="text-sm font-medium text-ink-700">Target body area</label>
          <select value={area} onChange={(e) => setArea(e.target.value as BodyArea)} className="mt-1 w-full rounded-xl border border-ink-900/10 px-3 py-2 text-sm">
            {AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label className="text-sm font-medium text-ink-700">Difficulty</label>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} className="mt-1 w-full rounded-xl border border-ink-900/10 px-3 py-2 text-sm">
            {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label className="text-sm font-medium text-ink-700">Session duration (minutes)</label>
          <input type="range" min={5} max={30} step={5} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="mt-3 w-full" />
          <p className="text-xs text-ink-500">{duration} minutes</p>
        </div>
        <div>
          <label className="text-sm font-medium text-ink-700">Goal</label>
          <select value={goal} onChange={(e) => setGoal(e.target.value)} className="mt-1 w-full rounded-xl border border-ink-900/10 px-3 py-2 text-sm">
            {GOALS.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
      </div>

      <button onClick={handleGenerate} disabled={loading} className="btn-primary mt-6">
        {loading ? 'Generating plan…' : 'Generate my plan'}
      </button>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {plan && (
        <div className="mt-8">
          <div className="mb-6 rounded-3xl border border-brand-200 bg-brand-50 p-6">
            <h2 className="text-xl font-bold text-brand-900">{plan.name}</h2>
            <p className="mt-2 text-sm text-brand-800">{plan.description}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {planExercises.length > 0 ? (
              planExercises.map((ex) => (
                <div key={ex.id} className="card">
                  <div className="mb-2 text-3xl">{ex.imageEmoji}</div>
                  <h3 className="font-semibold text-ink-900">{ex.name}</h3>
                  <p className="text-xs text-ink-500">{ex.targetSets} sets × {ex.targetReps} reps</p>
                  <Link to={`/exercise/${ex.id}`} className="btn-secondary mt-3 w-full text-xs">Start</Link>
                </div>
              ))
            ) : (
              <div className="card col-span-3 text-sm text-ink-500">No exercises were available for this plan. You can still resume by selecting exercises from the library.</div>
            )}
          </div>

          <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-900">
            This plan is created for your account and saved on the server. It is exercise guidance, not a medical diagnosis.
          </p>
        </div>
      )}
    </div>
  )
}
