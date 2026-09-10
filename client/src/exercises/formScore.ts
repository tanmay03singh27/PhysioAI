import type { ExerciseDefinition, AngleThreshold } from '../types/exercise'

export interface FormScoreBreakdown {
  total: number // 0-100
  rangeOfMotion: number // 0-100
  jointAlignment: number // 0-100
  movementControl: number // 0-100
  stability: number // 0-100
  violations: string[]
}

const WEIGHTS = {
  rangeOfMotion: 0.4,
  jointAlignment: 0.3,
  movementControl: 0.2,
  stability: 0.1,
}

function rangeOfMotionScore(peak: number, trough: number, endThreshold: AngleThreshold): number {
  const achieved = Math.abs(peak - trough)
  const target =
    endThreshold.max !== undefined && endThreshold.min !== undefined
      ? Math.abs(endThreshold.max - endThreshold.min) + 20 // small buffer
      : 40
  const ratio = Math.min(achieved / Math.max(target, 1), 1)
  return Math.round(ratio * 100)
}

function stabilityScore(angleSamples: number[]): number {
  if (angleSamples.length < 2) return 100
  const diffs: number[] = []
  for (let i = 1; i < angleSamples.length; i++) {
    diffs.push(Math.abs(angleSamples[i] - angleSamples[i - 1]))
  }
  const avgJitter = diffs.reduce((s, v) => s + v, 0) / diffs.length
  // Lower frame-to-frame jitter (outside the intended movement) implies more stability.
  const score = Math.max(0, 100 - avgJitter * 6)
  return Math.round(Math.min(score, 100))
}

function movementControlScore(angleSamples: number[]): number {
  if (angleSamples.length < 3) return 100
  // Penalize abrupt spikes (very fast, uncontrolled movement) relative to the median step.
  const steps = angleSamples.slice(1).map((v, i) => Math.abs(v - angleSamples[i]))
  const sorted = [...steps].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)] || 1
  const spikes = steps.filter((s) => s > median * 3.5).length
  const score = Math.max(0, 100 - spikes * 12)
  return Math.round(score)
}

/**
 * Computes a transparent, explainable form score for a single completed repetition.
 * Weighting: Range of Motion 40%, Joint Alignment 30%, Movement Control 20%, Stability 10%.
 * This is a movement-quality heuristic, not a medical diagnosis.
 */
export function scoreRep(
  exercise: ExerciseDefinition,
  angleSamplesForPrimaryJoint: number[],
  lastAngles: Record<string, number>,
  side: 'left' | 'right',
): FormScoreBreakdown {
  const peak = Math.max(...angleSamplesForPrimaryJoint)
  const trough = Math.min(...angleSamplesForPrimaryJoint)

  const rangeOfMotion = rangeOfMotionScore(peak, trough, exercise.endThreshold)
  const stability = stabilityScore(angleSamplesForPrimaryJoint)
  const movementControl = movementControlScore(angleSamplesForPrimaryJoint)

  let alignmentPenalty = 0
  const violations: string[] = []
  for (const rule of exercise.formRules) {
    if (rule.check(lastAngles, side)) {
      alignmentPenalty += rule.weight * 100
      violations.push(rule.message)
    }
  }
  const jointAlignment = Math.max(0, Math.round(100 - alignmentPenalty))

  const total = Math.round(
    rangeOfMotion * WEIGHTS.rangeOfMotion +
      jointAlignment * WEIGHTS.jointAlignment +
      movementControl * WEIGHTS.movementControl +
      stability * WEIGHTS.stability,
  )

  return {
    total: Math.max(0, Math.min(100, total)),
    rangeOfMotion,
    jointAlignment,
    movementControl,
    stability,
    violations,
  }
}

export function formScoreLabel(score: number): { label: string; tone: 'excellent' | 'good' | 'needs-improvement' | 'incorrect' } {
  if (score >= 95) return { label: 'Excellent', tone: 'excellent' }
  if (score >= 85) return { label: 'Good', tone: 'good' }
  if (score >= 70) return { label: 'Needs Improvement', tone: 'needs-improvement' }
  return { label: 'Incorrect Form', tone: 'incorrect' }
}
