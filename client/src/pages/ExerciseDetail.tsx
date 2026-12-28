import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { getExerciseById as getLocalExerciseById } from '../exercises/library'
import { getExerciseById as fetchRemoteExercise } from '../services/exercises'
import type { ExerciseDefinition } from '../types/exercise'
import NotFound from './NotFound'

export default function ExerciseDetail() {
  const { id = '' } = useParams()
  const local = getLocalExerciseById(id)
  const [remote, setRemote] = useState<ExerciseDefinition | null>(null)

  useEffect(() => {
    let mounted = true
    void fetchRemoteExercise(id).then((exercise) => { if (mounted) setRemote(exercise) })
    return () => { mounted = false }
  }, [id])

  if (!local) return <NotFound message="There is no exercise with that name." />
  const exercise = remote?.id === id ? remote : local

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center gap-2 text-sm">
        <span className="badge">{exercise.bodyArea}</span>
        <span className="badge bg-ink-900/5 text-ink-700">{exercise.difficulty}</span>
      </div>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:gap-6">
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
          <h2 className="font-semibold text-ink-900">Instructions</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-500">
            {exercise.instructions.map((i) => <li key={i}>{i}</li>)}
          </ol>
        </div>
        <div className="card">
          <h2 className="font-semibold text-ink-900">Benefits</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-500">
            {exercise.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      </div>

      <div className="card mt-6 border-brand-200 bg-brand-50">
        <h2 className="font-semibold text-brand-900">Camera positioning</h2>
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
