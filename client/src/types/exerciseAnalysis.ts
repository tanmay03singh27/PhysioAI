import type { MovementPhase } from './exercise'

export type AnalysisPhase = 'ready' | 'start' | 'descending' | 'bottom' | 'ascending' | 'standing' | 'completed' | 'unknown'

export interface MovementFeatures {
  timestampMs: number
  angles: Record<string, number>
  angleVelocity: Record<string, number>
  angleChange: Record<string, number>
  distances: Record<string, number>
  orientations: Record<string, number>
  symmetry: Record<string, number>
  confidence: number
}

export interface TrajectoryPoint {
  timestampMs: number
  x: number
  y: number
  confidence: number
}

export interface TrajectorySummary {
  points: number
  durationMs: number
  pathLength: number
  smoothness: number
  reversalCount: number
}

export interface MovementQuality {
  score: number
  tracking: number
  completeness: number
  consistency: number
  symmetry: number
  smoothness: number
}

export interface RepAnalysis {
  rep: number
  durationMs: number
  phaseData: Record<string, number>
  maxObservedKneeAngle?: number
  minObservedKneeAngle?: number
  trunkAngleRange?: number
  leftRightDifference?: number
  trackingConfidence: number
  observations: MovementObservation[]
  quality: MovementQuality
}

export interface MovementObservation {
  type: string
  exercise: string
  phase: AnalysisPhase
  affectedBodyPart: string
  measurement: string
  value: number
  unit: string
  confidence: number
  persistence: number
  severity: 'low' | 'moderate' | 'high'
  explanation: string
  correctiveFeedback: string
}

export interface ExerciseAnalysisFrame {
  phase: AnalysisPhase
  features: MovementFeatures
  trajectory: Record<string, TrajectorySummary>
  observations: MovementObservation[]
  quality: MovementQuality
  repProgress: number
  currentRep: number
  repJustCompleted: RepAnalysis | null
}

export function mapMovementPhase(phase: MovementPhase): AnalysisPhase {
  if (phase === 'start') return 'start'
  if (phase === 'moving') return 'descending'
  if (phase === 'end') return 'bottom'
  if (phase === 'rest') return 'standing'
  return phase === 'idle' ? 'ready' : 'unknown'
}