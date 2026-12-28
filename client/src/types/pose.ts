// Landmark indices follow the MediaPipe Pose (BlazePose) 33-point model.
export const POSE_LANDMARKS = {
  NOSE: 0,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
} as const

export type LandmarkKey = keyof typeof POSE_LANDMARKS

export interface Landmark {
  x: number
  y: number
  z: number
  visibility?: number
}

export type PoseLandmarks = Landmark[]

export interface PoseFrame {
  landmarks: PoseLandmarks
  timestampMs: number
}
