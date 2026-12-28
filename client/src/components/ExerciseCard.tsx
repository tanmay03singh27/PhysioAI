import { Link } from 'react-router-dom'
import type { ExerciseDefinition } from '../types/exercise'

export default function ExerciseCard({ exercise }: { exercise: ExerciseDefinition }) {
  return (
    <div className="card flex flex-col">
      <div className="mb-3 flex h-32 items-center justify-center rounded-lg bg-brand-50 text-5xl" aria-hidden="true">
        {exercise.imageEmoji}
      </div>
      <div className="mb-2 flex items-center gap-2">
        <span className="badge">{exercise.bodyArea}</span>
        <span className="badge bg-ink-900/5 text-ink-700">{exercise.difficulty}</span>
      </div>
      <h2 className="text-lg font-bold text-ink-900">{exercise.name}</h2>
      <p className="mt-1 flex-1 text-sm text-ink-500">{exercise.description}</p>
      <div className="mt-3 flex items-center justify-between text-xs text-ink-500">
        <span>{exercise.estimatedDurationMin} min</span>
        <span>{exercise.targetSets} sets × {exercise.targetReps} reps</span>
      </div>
      <Link to={`/exercise/${exercise.id}`} className="btn-primary mt-4 w-full" aria-label={`View ${exercise.name}`}>
        View exercise
      </Link>
    </div>
  )
}
