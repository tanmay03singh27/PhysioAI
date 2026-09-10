import type { LandmarkKey } from './pose'
import type { RepAnalysis } from './exerciseAnalysis'

export type BodyArea =
  | 'Neck'
  | 'Shoulder'
  | 'Back'
  | 'Hip'
  | 'Knee'
  | 'Ankle'
  | 'General Mobility'

export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced'

export type MovementPhase = 'idle' | 'start' | 'moving' | 'end' | 'rest'

export interface AngleDefinition {
  id: string
  label: string
  points: [LandmarkKey, LandmarkKey, LandmarkKey]
}

export interface AngleThreshold {
  angleId: string
  min?: number
  max?: number
}

export interface FormRule {
  id: string
  description: string
  check: (angles: Record<string, number>, side: 'left' | 'right') => boolean
  message: string
  weight: number
}

export interface ExerciseDefinition {
  id: string
  name: string
  bodyArea: BodyArea
  difficulty: Difficulty
  description: string
  benefits: string[]
  instructions: string[]
  cameraPositioning: string
  requiredLandmarks: LandmarkKey[]
  angles: AngleDefinition[]
  primaryAngleId: string
  startThreshold: AngleThreshold
  endThreshold: AngleThreshold
  minMovementDelta: number
  formRules: FormRule[]
  targetReps: number
  targetSets: number
  estimatedDurationMin: number
  side: 'left' | 'right' | 'bilateral'
  imageEmoji: string
}

export interface RepEvent {
  repNumber: number
  formScore: number
  timestampMs: number
  violations: string[]
  analysis?: RepAnalysis
}

export interface SessionFeedback {
  message: string
  tone: 'good' | 'correction' | 'neutral'
  timestampMs: number
  analysis?: MovementAnalysis
}

export interface MovementAnalysis {
  status: 'needs_correction'
  issue: string
  affectedBodyPart: string
  measurement: { angle?: number }
  confidence: number
  explanation: string
  correctiveFeedback: string
  priority: 'high' | 'medium' | 'low'
  type?: string
  exercise?: string
  phase?: string
  value?: number
  unit?: string
  persistence?: number
  severity?: 'low' | 'moderate' | 'high'
}

export interface ExerciseSessionResult {
  exerciseId: string
  exerciseName: string
  reps: RepEvent[]
  averageFormScore: number
  durationSeconds: number
  completedAt: string
}
