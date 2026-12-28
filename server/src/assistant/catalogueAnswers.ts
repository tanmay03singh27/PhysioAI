/** Answers common questions from the exercise catalogue, for when no AI model is configured. */

export interface CatalogueExercise {
  id: string
  name: string
  bodyArea: string
  difficulty: string
  description: string
  instructions: string[]
  cameraPositioning: string
  targetReps: number
  targetSets: number
  estimatedDurationMin: number
}

/** Words people use for each exercise. Checked in order. */
const EXERCISE_WORDS: Record<string, RegExp> = {
  'knee-extension': /\bknee (extension|straighten)/,
  'leg-raise': /\bleg[- ]?(raise|lift)/,
  squat: /\bsquat|\bsit[- ]to[- ]stand/,
  'shoulder-raise': /\b(shoulder|arm)[- ]?(raise|lift)/,
  'arm-curl': /\bcurl|\bbicep/,
  'neck-posture': /\bneck|\bposture|\bhead tilt/,
}

const NOT_MEDICAL_ADVICE = 'This is general exercise guidance, not medical advice. Stop if anything hurts.'

function findExercise(text: string, exercises: CatalogueExercise[]) {
  return exercises.find((exercise) => EXERCISE_WORDS[exercise.id]?.test(text) || text.includes(exercise.name.toLowerCase()))
}

const dose = (exercise: CatalogueExercise) => `${exercise.targetSets} sets of ${exercise.targetReps} reps, about ${exercise.estimatedDurationMin} minutes`

/**
 * @param previousQuestions the user's earlier questions, newest last, so that
 *   "how many reps?" after "how do I squat?" is still about squats
 */
export function answerFromCatalogue(message: string, exercises: CatalogueExercise[], previousQuestions: string[] = []): string {
  const text = message.toLowerCase()
  const asksReps = /\b(how many|reps?|repetitions?|sets?|how long|how often)\b/.test(text)
  const asksCamera = /\b(camera|webcam|film|angle|stand back|distance|tracking)\b/.test(text)
  const asksHow = /\b(how (do|to|should|can)|instructions?|steps?|perform|form|technique)\b/.test(text)

  let exercise = findExercise(text, exercises)
  const area = exercises.find((candidate) => new RegExp(`\\b${candidate.bodyArea.toLowerCase()}`).test(text))?.bodyArea
  if (!exercise && !area && (asksReps || asksCamera || asksHow)) {
    for (const question of [...previousQuestions].reverse()) {
      exercise = findExercise(question.toLowerCase(), exercises)
      if (exercise) break
    }
  }

  if (exercise) {
    if (asksCamera) return `${exercise.name}: ${exercise.cameraPositioning}`
    if (asksReps) return `${exercise.name}: the app suggests ${dose(exercise)}. ${NOT_MEDICAL_ADVICE}`
    const steps = exercise.instructions.map((step, index) => `${index + 1}. ${step}`).join('\n')
    return `${exercise.name} (${dose(exercise)})\n${steps}\n${NOT_MEDICAL_ADVICE}`
  }

  if (area) {
    const matches = exercises.filter((candidate) => candidate.bodyArea === area)
    const list = matches.map((match) => `• ${match.name} (${match.difficulty}): ${match.description}`).join('\n')
    return `For the ${area.toLowerCase()}, the library has:\n${list}\n${NOT_MEDICAL_ADVICE}`
  }

  if (/\b(score|scoring|points)\b/.test(text)) {
    return 'The form score combines range of motion (40%), joint alignment (30%), movement control (20%) and stability (10%). It is a movement heuristic, not a medical measurement.'
  }
  if (/\b(privacy|private|video|record|upload)/.test(text)) {
    return 'Pose detection runs in your browser. Video is never uploaded; only results such as reps and scores are saved.'
  }
  if (asksCamera) {
    return `Camera position depends on the exercise:\n${exercises.map((e) => `• ${e.name}: ${e.cameraPositioning}`).join('\n')}`
  }

  return `I can answer questions about the exercises in this app: ${exercises.map((e) => e.name).join(', ')}. ` +
    'Try "How do I do a squat?", "How many reps of arm curl?" or "Where do I put the camera for leg raise?". ' +
    'For symptoms or an injury, please ask a physiotherapist or doctor.'
}
