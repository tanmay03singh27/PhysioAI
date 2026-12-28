import { Link } from 'react-router-dom'
import { getExerciseById } from '../exercises/library'

export default function PlanExercises({ exerciseIds }: { exerciseIds: string[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {exerciseIds.map((id) => {
        const exercise = getExerciseById(id)
        if (!exercise) return null
        return (
          <li key={id} className="card flex flex-col">
            <span aria-hidden="true" className="text-3xl">{exercise.imageEmoji}</span>
            <h3 className="mt-2 font-semibold text-ink-900">{exercise.name}</h3>
            <p className="mb-3 text-sm text-ink-500">{exercise.targetSets} sets × {exercise.targetReps} reps · {exercise.estimatedDurationMin} min</p>
            <Link to={`/exercise/${id}`} className="btn-secondary mt-auto w-full" aria-label={`Start ${exercise.name}`}>Start</Link>
          </li>
        )
      })}
    </ul>
  )
}
