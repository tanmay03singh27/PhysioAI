import { POSE_LANDMARKS, type PoseLandmarks } from '../types/pose'
import type { MovementFeatures } from '../types/exerciseAnalysis'
import { calculateAngle, poseConfidence } from './poseUtils'
import type { ExerciseDefinition } from '../types/exercise'

/** Extracts normalized, body-relative observables from one stabilized pose. */
export class FeatureExtractor {
  private previous: { timestampMs: number; angles: Record<string, number> } | null = null

  extract(landmarks: PoseLandmarks, exercise: ExerciseDefinition, angles: Record<string, number>, timestampMs: number): MovementFeatures {
    const angleVelocity: Record<string, number> = {}
    const angleChange: Record<string, number> = {}
    const elapsed = this.previous ? Math.max(timestampMs - this.previous.timestampMs, 1) : 1
    for (const [id, value] of Object.entries(angles)) {
      const previous = this.previous?.angles[id]
      angleChange[id] = previous === undefined ? 0 : value - previous
      angleVelocity[id] = previous === undefined ? 0 : (value - previous) / elapsed * 1000
    }

    const shoulderWidth = distance(landmarks[POSE_LANDMARKS.LEFT_SHOULDER], landmarks[POSE_LANDMARKS.RIGHT_SHOULDER]) || 1
    const hipWidth = distance(landmarks[POSE_LANDMARKS.LEFT_HIP], landmarks[POSE_LANDMARKS.RIGHT_HIP]) || 1
    const shoulder = landmarks[POSE_LANDMARKS.LEFT_SHOULDER]
    const hip = landmarks[POSE_LANDMARKS.LEFT_HIP]
    const knee = landmarks[POSE_LANDMARKS.LEFT_KNEE]
    const trunkAngle = shoulder && hip && knee ? calculateAngle(shoulder, hip, knee) : 0
    const features: MovementFeatures = {
      timestampMs,
      angles,
      angleVelocity,
      angleChange,
      distances: {
        shoulderWidth,
        hipWidth,
        hipToKnee: distance(landmarks[POSE_LANDMARKS.LEFT_HIP], landmarks[POSE_LANDMARKS.LEFT_KNEE]) / shoulderWidth,
      },
      orientations: { trunk: trunkAngle },
      symmetry: {},
      confidence: poseConfidence(landmarks, exercise.requiredLandmarks),
    }
    this.previous = { timestampMs, angles: { ...angles } }
    return features
  }

  reset() {
    this.previous = null
  }
}

function distance(a: { x: number; y: number } | undefined, b: { x: number; y: number } | undefined) {
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}
