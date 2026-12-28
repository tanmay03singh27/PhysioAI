import type { ExerciseDefinition } from '../types/exercise'

export interface FormScoreBreakdown {
  total: number // 0-100
  rangeOfMotion: number // 0-100
  jointAlignment: number // 0-100
  movementControl: number // 0-100
  stability: number // 0-100
  violations: string[]
}

/** One frame of the movement: the primary angle before and after smoothing. */
export interface RepSample {
  timestampMs: number
  raw: number
  smoothed: number
}

export interface RepMeasurements {
  /** Frames between leaving the start position and returning to it. */
  samples: RepSample[]
  /** Highest and lowest value of every measurement during the rep. */
  extremes: Record<string, { max: number; min: number }>
  /** Ids of posture rules that stayed broken long enough to be trusted. */
  postureViolations: ReadonlySet<string>
}

const WEIGHTS = {
  rangeOfMotion: 0.4,
  jointAlignment: 0.3,
  movementControl: 0.2,
  stability: 0.1,
}

const clampScore = (value: number) => Math.round(Math.max(0, Math.min(100, value)))

/** The primary angle runs either up (knee extension) or down (squat) towards its target. */
function movesUp(exercise: ExerciseDefinition): boolean {
  return exercise.targetAngle > startEdge(exercise)
}

/** Edge of the start zone that the movement leaves through. */
function startEdge({ startThreshold, targetAngle }: ExerciseDefinition): number {
  const { min, max } = startThreshold
  if (max !== undefined && targetAngle > max) return max
  return min ?? max ?? 0
}

/** Percentage of the way from the edge of the start zone to the target angle. */
export function rangeOfMotionScore(exercise: ExerciseDefinition, range: { max: number; min: number }): number {
  const start = startEdge(exercise)
  const reached = movesUp(exercise) ? range.max : range.min
  return clampScore(((reached - start) / (exercise.targetAngle - start)) * 100)
}

/**
 * Stability looks only at shake: how far each raw sample sits from the average
 * of its neighbours. A smooth movement scores 100 at any speed or frame rate.
 */
export function stabilityScore(samples: RepSample[]): number {
  if (samples.length < 3) return 100
  let squared = 0
  for (let i = 1; i < samples.length - 1; i += 1) {
    const residual = samples[i].raw - (samples[i - 1].raw + samples[i + 1].raw) / 2
    squared += residual * residual
  }
  const shakeDegrees = Math.sqrt(squared / (samples.length - 2))
  return clampScore(100 - Math.max(0, shakeDegrees - 0.75) * 20)
}

/** Control penalizes sudden jerks: frames far faster than the typical speed of the same rep. */
export function movementControlScore(samples: RepSample[]): number {
  const speeds = samples.slice(1).map((sample, i) => {
    const seconds = Math.max(sample.timestampMs - samples[i].timestampMs, 1) / 1000
    return Math.abs(sample.smoothed - samples[i].smoothed) / seconds
  })
  // Holding the end position is good, so still frames do not lower the typical speed.
  const moving = speeds.filter((speed) => speed > 10).sort((a, b) => a - b)
  if (moving.length < 3) return 100
  const typical = moving[Math.floor(moving.length / 2)]
  const jerks = moving.filter((speed) => speed > typical * 3.5 && speed > 60).length
  return clampScore(100 - jerks * 12)
}

/**
 * Computes a transparent, explainable form score for a single completed repetition.
 * Weighting: Range of Motion 40%, Joint Alignment 30%, Movement Control 20%, Stability 10%.
 * This is a movement heuristic, not a medical assessment.
 */
export function scoreRep(exercise: ExerciseDefinition, rep: RepMeasurements): FormScoreBreakdown {
  const primary = rep.extremes[exercise.primaryAngleId]
  const broken = exercise.formRules.filter((rule) => {
    if (rule.kind === 'posture') return rep.postureViolations.has(rule.id)
    const extremes = rep.extremes[rule.angleId]
    return extremes !== undefined && rule.isViolated(extremes[rule.extreme])
  })

  const rangeOfMotion = primary ? rangeOfMotionScore(exercise, primary) : 0
  const jointAlignment = clampScore(100 - broken.reduce((sum, rule) => sum + rule.weight * 100, 0))
  const movementControl = movementControlScore(rep.samples)
  const stability = stabilityScore(rep.samples)

  return {
    total: clampScore(
      rangeOfMotion * WEIGHTS.rangeOfMotion +
        jointAlignment * WEIGHTS.jointAlignment +
        movementControl * WEIGHTS.movementControl +
        stability * WEIGHTS.stability,
    ),
    rangeOfMotion,
    jointAlignment,
    movementControl,
    stability,
    violations: broken.map((rule) => rule.message),
  }
}
