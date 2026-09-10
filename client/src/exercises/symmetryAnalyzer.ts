import { POSE_LANDMARKS, type PoseLandmarks } from '../types/pose'
import { calculateAngle } from './poseUtils'

export interface SymmetryResult {
  leftKneeAngle?: number
  rightKneeAngle?: number
  kneeDifference?: number
  leftRightMovement?: 'left' | 'right' | 'similar'
}

/** Reports observable left/right differences without assigning clinical meaning. */
export function analyzeSymmetry(landmarks: PoseLandmarks): SymmetryResult {
  const left = angle(landmarks, POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.LEFT_KNEE, POSE_LANDMARKS.LEFT_ANKLE)
  const right = angle(landmarks, POSE_LANDMARKS.RIGHT_HIP, POSE_LANDMARKS.RIGHT_KNEE, POSE_LANDMARKS.RIGHT_ANKLE)
  const difference = left !== undefined && right !== undefined ? Math.abs(left - right) : undefined
  return {
    leftKneeAngle: left,
    rightKneeAngle: right,
    kneeDifference: difference,
    leftRightMovement: left === undefined || right === undefined ? undefined : difference! < 5 ? 'similar' : left < right ? 'left' : 'right',
  }
}

function angle(landmarks: PoseLandmarks, a: number, b: number, c: number) {
  const first = landmarks[a]
  const middle = landmarks[b]
  const last = landmarks[c]
  return first && middle && last ? calculateAngle(first, middle, last) : undefined
}