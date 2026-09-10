import { POSE_LANDMARKS, type LandmarkKey, type PoseLandmarks } from '../types/pose'
import type { AngleDefinition } from '../types/exercise'

/**
 * Calculates the interior angle (in degrees) at point `b`, formed by rays b->a and b->c.
 * Works in normalized 2D image space, which is sufficient for angle-based form analysis.
 */
export function calculateAngle(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
): number {
  const radians =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x)
  let angle = Math.abs((radians * 180.0) / Math.PI)
  if (angle > 180) angle = 360 - angle
  return angle
}

/** Average visibility/confidence for a set of landmarks required by an exercise. */
export function averageVisibility(
  landmarks: PoseLandmarks,
  keys: LandmarkKey[],
): number {
  const values = keys
    .map((k) => landmarks[POSE_LANDMARKS[k]]?.visibility ?? 0)
    .filter((v) => typeof v === 'number')
  if (values.length === 0) return 0
  return values.reduce((s, v) => s + v, 0) / values.length
}

/** True if enough of the required landmarks are visible/confident to trust the pose. */
export function isPoseUsable(
  landmarks: PoseLandmarks | null | undefined,
  requiredKeys: LandmarkKey[],
  minVisibility = 0.5,
): boolean {
  if (!landmarks || landmarks.length === 0) return false
  return requiredKeys.every((k) => {
    const lm = landmarks[POSE_LANDMARKS[k]]
    return lm && (lm.visibility ?? 1) >= minVisibility
  })
}

export function poseConfidence(landmarks: PoseLandmarks | null, requiredKeys: LandmarkKey[]): number {
  if (!landmarks || requiredKeys.length === 0) return 0
  return averageVisibility(landmarks, requiredKeys)
}

/** Computes every angle defined by an exercise for a given side (left/right/bilateral->uses left as default). */
export function computeAngles(
  landmarks: PoseLandmarks,
  angleDefs: AngleDefinition[],
): Record<string, number> {
  const result: Record<string, number> = {}
  for (const def of angleDefs) {
    const [aKey, bKey, cKey] = def.points
    const a = landmarks[POSE_LANDMARKS[aKey]]
    const b = landmarks[POSE_LANDMARKS[bKey]]
    const c = landmarks[POSE_LANDMARKS[cKey]]
    if (a && b && c) {
      result[def.id] = calculateAngle(a, b, c)
    }
  }
  return result
}

/** Simple exponential moving average smoother to reduce landmark/angle jitter frame-to-frame. */
export class EmaSmoother {
  private value: number | null = null
  constructor(private alpha = 0.35) {}
  next(sample: number): number {
    this.value = this.value === null ? sample : this.alpha * sample + (1 - this.alpha) * this.value
    return this.value
  }
  reset() {
    this.value = null
  }
}
