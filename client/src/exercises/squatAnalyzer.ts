import type { ExerciseDefinition } from '../types/exercise'
import type { AnalysisPhase, MovementFeatures, MovementObservation, RepAnalysis, TrajectorySummary } from '../types/exerciseAnalysis'
import type { PoseLandmarks } from '../types/pose'
import { analyzeSymmetry } from './symmetryAnalyzer'

export interface SquatAnalysisConfig {
  /** Optional engineering observation thresholds. Leave unset until criteria are verified. */
  asymmetryDegrees?: number
  trunkChangeDegrees?: number
  maxVelocityDegreesPerSecond?: number
}

export class SquatAnalyzer {
  private frames: { timestampMs: number; features: MovementFeatures; trajectories: Record<string, TrajectorySummary> }[] = []

  constructor(private exercise: ExerciseDefinition, private config: SquatAnalysisConfig = {}) {}

  observe(landmarks: PoseLandmarks, features: MovementFeatures, phase: AnalysisPhase, trajectories: Record<string, TrajectorySummary>): MovementObservation[] {
    this.frames.push({ timestampMs: features.timestampMs, features, trajectories })
    if (this.frames.length > 180) this.frames.shift()
    const observations: MovementObservation[] = []
    const symmetry = analyzeSymmetry(landmarks)
    if (this.config.asymmetryDegrees !== undefined && symmetry.kneeDifference !== undefined && symmetry.kneeDifference >= this.config.asymmetryDegrees) {
      observations.push(this.observation('movement_asymmetry', phase, 'knee', 'left_right_angle_difference', symmetry.kneeDifference, 'degrees', 0.9, 'The observed knee movement differs between sides.', 'Try to keep both sides moving more evenly.', 'moderate'))
    }
    if (this.config.trunkChangeDegrees !== undefined) {
      const trunkAngles = this.frames.map((frame) => frame.features.orientations.trunk).filter((value) => value !== undefined)
      const range = trunkAngles.length ? Math.max(...trunkAngles) - Math.min(...trunkAngles) : 0
      if (range >= this.config.trunkChangeDegrees) {
        observations.push(this.observation('trunk_angle_change', phase, 'trunk', 'trunk_angle_range', range, 'degrees', 0.85, 'The observed trunk angle changed significantly during the movement.', 'Keep your trunk movement controlled.', 'moderate'))
      }
    }
    if (this.config.maxVelocityDegreesPerSecond !== undefined) {
      const velocity = Math.abs(features.angleVelocity[this.exercise.primaryAngleId] ?? 0)
      if (velocity >= this.config.maxVelocityDegreesPerSecond) {
        observations.push(this.observation('unusually_fast', phase, this.exercise.bodyArea.toLowerCase(), 'primary_angle_velocity', velocity, 'degrees/second', features.confidence, 'The observed joint angle changed unusually quickly.', 'Try moving more slowly and smoothly.', 'low'))
      }
    }
    if (features.confidence < 0.5) {
      observations.push(this.observation('tracking_confidence_drop', phase, 'tracking', 'landmark_confidence', features.confidence, 'ratio', features.confidence, 'Tracking confidence is low for the required landmarks.', 'Adjust your position so both knees and ankles remain visible.', 'high'))
    }
    return observations
  }

  completeRep(rep: number, observations: MovementObservation[], quality: RepAnalysis['quality']): RepAnalysis {
    const first = this.frames[0]
    const last = this.frames[this.frames.length - 1]
    const kneeAngles = this.frames.map((frame) => frame.features.angles.knee).filter((value) => value !== undefined)
    const trunkAngles = this.frames.map((frame) => frame.features.orientations.trunk)
    const confidences = this.frames.map((frame) => frame.features.confidence)
    const leftRightDifference = last?.features.symmetry.kneeDifference
    return {
      rep,
      durationMs: first && last ? last.timestampMs - first.timestampMs : 0,
      phaseData: { frames: this.frames.length },
      maxObservedKneeAngle: kneeAngles.length ? Math.max(...kneeAngles) : undefined,
      minObservedKneeAngle: kneeAngles.length ? Math.min(...kneeAngles) : undefined,
      trunkAngleRange: trunkAngles.length ? Math.max(...trunkAngles) - Math.min(...trunkAngles) : undefined,
      leftRightDifference,
      trackingConfidence: confidences.length ? confidences.reduce((sum, value) => sum + value, 0) / confidences.length : 0,
      observations,
      quality,
    }
  }

  reset() {
    this.frames = []
  }

  private observation(type: string, phase: AnalysisPhase, affectedBodyPart: string, measurement: string, value: number, unit: string, confidence: number, explanation: string, correctiveFeedback: string, severity: MovementObservation['severity']): MovementObservation {
    return { type, exercise: this.exercise.id, phase, affectedBodyPart, measurement, value, unit, confidence, persistence: Math.min(1, this.frames.length / 30), severity, explanation, correctiveFeedback }
  }
}