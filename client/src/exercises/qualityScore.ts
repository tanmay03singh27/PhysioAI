import type { MovementFeatures, MovementObservation, MovementQuality, TrajectorySummary } from '../types/exerciseAnalysis'

export function calculateMovementQuality(
  features: MovementFeatures,
  trajectories: Record<string, TrajectorySummary>,
  observations: MovementObservation[],
): MovementQuality {
  const tracking = Math.round(features.confidence * 100)
  const smoothnessValues = Object.values(trajectories).map((trajectory) => trajectory.smoothness)
  const smoothness = smoothnessValues.length ? Math.round(smoothnessValues.reduce((sum, value) => sum + value, 0) / smoothnessValues.length) : 100
  const penalty = observations.reduce((sum, observation) => sum + (observation.severity === 'high' ? 15 : observation.severity === 'moderate' ? 8 : 3), 0)
  const completeness = Math.max(0, 100 - penalty)
  const symmetryObservation = observations.find((observation) => observation.type === 'movement_asymmetry')
  const symmetry = symmetryObservation ? Math.max(0, 100 - Math.round(symmetryObservation.value)) : 100
  const consistency = Math.max(0, Math.round((tracking + smoothness) / 2) - penalty)
  const score = Math.round(tracking * 0.25 + completeness * 0.2 + consistency * 0.2 + symmetry * 0.2 + smoothness * 0.15)
  return { score, tracking, completeness, consistency, symmetry, smoothness }
}