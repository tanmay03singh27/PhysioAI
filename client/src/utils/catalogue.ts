import type { BodyArea, Difficulty, ExerciseDefinition } from '../types/exercise'

const DIFFICULTY_ORDER: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced']

/** Body areas that have at least one exercise, so filters never lead to an empty page. */
export function availableAreas(exercises: ExerciseDefinition[]): BodyArea[] {
  return [...new Set(exercises.map((exercise) => exercise.bodyArea))].sort()
}

export function availableDifficulties(exercises: ExerciseDefinition[], area: BodyArea): Difficulty[] {
  const present = new Set(exercises.filter((e) => e.bodyArea === area).map((e) => e.difficulty))
  return DIFFICULTY_ORDER.filter((difficulty) => present.has(difficulty))
}

/** Fills the available time with matching exercises. Always returns at least one if any match. */
export function choosePlanExercises(
  exercises: ExerciseDefinition[], area: BodyArea, difficulty: Difficulty, minutes: number,
): ExerciseDefinition[] {
  const chosen: ExerciseDefinition[] = []
  let total = 0
  for (const exercise of exercises) {
    if (exercise.bodyArea !== area || exercise.difficulty !== difficulty) continue
    if (chosen.length > 0 && total + exercise.estimatedDurationMin > minutes) continue
    chosen.push(exercise)
    total += exercise.estimatedDurationMin
  }
  return chosen
}

export function totalMinutes(exercises: ExerciseDefinition[]): number {
  return exercises.reduce((sum, exercise) => sum + exercise.estimatedDurationMin, 0)
}
