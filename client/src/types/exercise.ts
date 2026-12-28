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

export type BodySide = 'left' | 'right'

/**
 * One value measured from the landmarks on every frame. Landmarks are written
 * for the left side; `exerciseForSide` mirrors them when the user picks right.
 *
 * - joint: interior angle at the middle point, in degrees
 * - fromVertical: how far the line from -> to leans away from straight down, in degrees
 * - lineTilt: angle between a line and a reference line (horizontal if omitted), in degrees
 * - distanceRatio: distance from a point to the middle of a line, divided by the
 *   length of that line (unitless, so it does not depend on camera distance)
 */
export type AngleDefinition = { id: string; label: string } & (
  | { kind: 'joint'; points: [LandmarkKey, LandmarkKey, LandmarkKey] }
  | { kind: 'fromVertical'; from: LandmarkKey; to: LandmarkKey }
  | { kind: 'lineTilt'; line: [LandmarkKey, LandmarkKey]; reference?: [LandmarkKey, LandmarkKey] }
  | { kind: 'distanceRatio'; from: LandmarkKey; line: [LandmarkKey, LandmarkKey] }
)

export interface AngleThreshold {
  angleId: string
  min?: number
  max?: number
}

interface BaseRule {
  id: string
  description: string
  message: string
  weight: number
}

/** Judged once per rep, on the highest or lowest value the angle reached during that rep. */
export interface RangeRule extends BaseRule {
  kind: 'range'
  angleId: string
  extreme: 'max' | 'min'
  isViolated: (extremeValue: number) => boolean
}

/**
 * Judged on every frame while the rep is in progress, never at rest.
 * `baseline` holds the measurements from the start position, so a rule can ask
 * "how far has this moved?" instead of relying on an absolute value.
 */
export interface PostureRule extends BaseRule {
  kind: 'posture'
  isViolated: (angles: Record<string, number>, baseline: Record<string, number>) => boolean
}

export type FormRule = RangeRule | PostureRule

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
  /** Primary angle that earns the full range-of-motion score. Stricter than endThreshold, which only decides whether a rep counts. */
  targetAngle: number
  minMovementDelta: number
  formRules: FormRule[]
  targetReps: number
  targetSets: number
  restSeconds: number
  estimatedDurationMin: number
  /**
   * What the left/right choice means: the limb being exercised, the side of the
   * body facing the camera, or nothing (the exercise needs both sides).
   */
  sideChoice: 'limb' | 'camera' | 'none'
  imageEmoji: string
}

export interface RepEvent {
  setNumber: number
  /** Restarts at 1 in every set. */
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
