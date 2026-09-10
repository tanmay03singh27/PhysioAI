import { useEffect, useState } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { getExerciseById as getLocalExerciseById } from '../exercises'
import { getExerciseById as fetchRemoteExercise } from '../services/exercises'
import type { ExerciseDefinition } from '../types/exercise'

export default function ExerciseDetail() {
  const { id } = useParams()
  const [exercise, setExercise] = useState<ExerciseDefinition | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    const localExercise = getLocalExerciseById(id)
    fetchRemoteExercise(id)
      .then((remote) => {
        if (remote) setExercise(remote)
        else setExercise(localExercise ?? null)
      })
      .catch(() => setExercise(localExercise ?? null))
      .finally(() => setLoading(false))
  }, [id])

  if (!id) return <Navigate to="/exercises" replace />
  if (!loading && !exercise) return <Navigate to="/exercises" replace />
  if (!exercise) {
    return <div className="mx-auto max-w-7xl px-6 py-16 text-center text-ink-500">Loading exercise…</div>
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="mb-6 flex items-center gap-2 text-sm">
        <span className="badge">{exercise.bodyArea}</span>
        <span className="badge bg-ink-900/5 text-ink-700">{exercise.difficulty}</span>
      </div>
      <div className="flex items-start gap-6">
        <div className="flex h-24 w-24 flex-shrink-0 items-center justify-center rounded-xl bg-brand-50 text-5xl">
          {exercise.imageEmoji}
        </div>
        <div>
          <h1 className="text-3xl font-extrabold text-ink-900">{exercise.name}</h1>
          <p className="mt-1 text-ink-500">{exercise.description}</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div className="card">
          <h3 className="font-semibold text-ink-900">Instructions</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-500">
            {exercise.instructions.map((i) => <li key={i}>{i}</li>)}
          </ol>
        </div>
        <div className="card">
          <h3 className="font-semibold text-ink-900">Benefits</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-500">
            {exercise.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      </div>

      <div className="card mt-6 border-brand-200 bg-brand-50">
        <h3 className="font-semibold text-brand-900">Camera positioning</h3>
        <p className="mt-1 text-sm text-brand-800">{exercise.cameraPositioning}</p>
      </div>

      <div className="mt-6 flex items-center justify-between rounded-xl bg-ink-900/5 px-4 py-3 text-sm text-ink-700">
        <span>{exercise.targetSets} sets × {exercise.targetReps} reps</span>
        <span>~{exercise.estimatedDurationMin} minutes</span>
      </div>

      <Link to={`/exercise/${exercise.id}/live`} className="btn-primary mt-8 w-full py-3 text-base">
        Begin Session
      </Link>

      <p className="mt-4 text-center text-xs text-ink-500">
        Stop immediately if you feel pain. This is exercise guidance, not medical advice.
      </p>
    </div>
  )
}
