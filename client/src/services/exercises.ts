import api, { DEMO_MODE } from './api'
import { EXERCISES } from '../exercises'
import type { ExerciseDefinition } from '../types/exercise'

interface RemoteExercise {
  id: string
  name: string
  body_area: string
  difficulty: string
  description?: string
  target_reps: number
  target_sets: number
  estimated_duration_min: number
}

function mapRemoteExercise(exercise: RemoteExercise): Partial<ExerciseDefinition> {
  return {
    id: exercise.id,
    name: exercise.name,
    bodyArea: exercise.body_area as ExerciseDefinition['bodyArea'],
    difficulty: exercise.difficulty as ExerciseDefinition['difficulty'],
    description: exercise.description ?? '',
    targetReps: exercise.target_reps,
    targetSets: exercise.target_sets,
    estimatedDurationMin: exercise.estimated_duration_min,
  }
}

export async function getExercises(): Promise<ExerciseDefinition[]> {
  if (DEMO_MODE) return EXERCISES
  try {
    const { data } = await api.get<RemoteExercise[]>('/exercises')
    return data.map((remote) => {
      const local = EXERCISES.find((exercise) => exercise.id === remote.id)
      return {
        ...local,
        ...mapRemoteExercise(remote),
      } as ExerciseDefinition
    })
  } catch {
    return EXERCISES
  }
}

export async function getExerciseById(id: string): Promise<ExerciseDefinition | null> {
  const localExercise = EXERCISES.find((exercise) => exercise.id === id) ?? null
  if (DEMO_MODE) {
    return localExercise
  }
  try {
    const { data } = await api.get<RemoteExercise>(`/exercises/${id}`)
    return {
      ...localExercise,
      ...mapRemoteExercise(data),
    } as ExerciseDefinition
  } catch {
    return localExercise
  }
}
