import type { ExerciseDefinition } from '../types/exercise'
import type { ExerciseAnalysisFrame, MovementObservation } from '../types/exerciseAnalysis'
import type { PoseLandmarks } from '../types/pose'
import { FeatureExtractor } from './featureExtractor'
import { MovementPhaseDetector } from './movementPhaseDetector'
import { calculateMovementQuality } from './qualityScore'
import { SquatAnalyzer } from './squatAnalyzer'
import { TrajectoryAnalyzer } from './trajectoryAnalyzer'
import { analyzeSymmetry } from './symmetryAnalyzer'

const TRAJECTORY_KEYS = { leftHip: 23, rightHip: 24, leftKnee: 25, rightKnee: 26, leftAnkle: 27, rightAnkle: 28, leftShoulder: 11, rightShoulder: 12, leftElbow: 13, rightElbow: 14 }

/** Composition root for reusable movement analysis and exercise-specific rules. */
export class ExerciseAnalyzer {
  private features = new FeatureExtractor()
  private phases: MovementPhaseDetector
  private trajectories = new TrajectoryAnalyzer()
  private squat: SquatAnalyzer | null

  constructor(private exercise: ExerciseDefinition) {
    this.phases = new MovementPhaseDetector({ startThreshold: exercise.startThreshold, endThreshold: exercise.endThreshold })
    this.squat = exercise.id === 'squat' ? new SquatAnalyzer(exercise) : null
  }

  processFrame(landmarks: PoseLandmarks, angles: Record<string, number>, confidence: number, timestampMs: number, repCount: number, repCompleted: boolean): ExerciseAnalysisFrame {
    const featureSet = this.features.extract(landmarks, this.exercise, angles, timestampMs)
    const symmetry = analyzeSymmetry(landmarks)
    featureSet.symmetry = { kneeDifference: symmetry.kneeDifference ?? 0, leftKneeAngle: symmetry.leftKneeAngle ?? 0, rightKneeAngle: symmetry.rightKneeAngle ?? 0 }
    featureSet.confidence = confidence
    this.trajectories.record(landmarks, timestampMs, TRAJECTORY_KEYS)
    const trajectory = this.trajectories.summarize()
    const phaseState = this.phases.update(angles[this.exercise.primaryAngleId] ?? 0, timestampMs)
    const observations = this.squat?.observe(landmarks, featureSet, phaseState.phase, trajectory) ?? []
    const quality = calculateMovementQuality(featureSet, trajectory, observations)
    const repJustCompleted = repCompleted && this.squat ? this.squat.completeRep(repCount, observations, quality) : null
    if (repJustCompleted) this.squat?.reset()
    return { phase: phaseState.phase, features: featureSet, trajectory, observations, quality, repProgress: phaseState.progress, currentRep: repCount, repJustCompleted }
  }

  reset() {
    this.features.reset()
    this.phases.reset()
    this.trajectories.reset()
    this.squat?.reset()
  }
}

export function observationToAnalysis(observation: MovementObservation) {
  return {
    status: 'needs_correction' as const,
    issue: observation.type,
    affectedBodyPart: observation.affectedBodyPart,
    measurement: { angle: observation.unit === 'degrees' ? observation.value : undefined },
    confidence: observation.confidence,
    explanation: observation.explanation,
    correctiveFeedback: observation.correctiveFeedback,
    priority: observation.severity === 'high' ? 'high' as const : observation.severity === 'moderate' ? 'medium' as const : 'low' as const,
    type: observation.type,
    exercise: observation.exercise,
    phase: observation.phase,
    value: observation.value,
    unit: observation.unit,
    persistence: observation.persistence,
    severity: observation.severity,
  }
}