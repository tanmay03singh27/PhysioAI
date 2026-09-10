import type { AngleThreshold } from '../types/exercise'
import type { AnalysisPhase } from '../types/exerciseAnalysis'

export interface PhaseDetectorConfig {
  startThreshold: AngleThreshold
  endThreshold: AngleThreshold
  velocityEpsilon?: number
  holdMs?: number
}

export interface PhaseState {
  phase: AnalysisPhase
  velocity: number
  progress: number
  durationMs: number
}

/** Temporal phase detector. Thresholds describe configured exercise mechanics, not clinical targets. */
export class MovementPhaseDetector {
  private previous: { angle: number; timestampMs: number } | null = null
  private phase: AnalysisPhase = 'unknown'
  private phaseStartedAt = 0
  private endCandidateAt = 0

  constructor(private config: PhaseDetectorConfig) {}

  update(angle: number, timestampMs: number): PhaseState {
    const elapsed = this.previous ? Math.max(timestampMs - this.previous.timestampMs, 1) : 1
    const velocity = this.previous ? (angle - this.previous.angle) / elapsed * 1000 : 0
    const start = within(angle, this.config.startThreshold)
    const end = within(angle, this.config.endThreshold)
    const epsilon = this.config.velocityEpsilon ?? 5
    const holdMs = this.config.holdMs ?? 180
    let next = this.phase

    if (start && Math.abs(velocity) <= epsilon) {
      this.endCandidateAt = 0
      next = 'standing'
    } else if (end && Math.abs(velocity) <= epsilon) {
      if (!this.endCandidateAt) this.endCandidateAt = timestampMs
      if (timestampMs - this.endCandidateAt >= holdMs) next = 'bottom'
    }
    else if (velocity < -epsilon) next = 'descending'
    else if (velocity > epsilon) next = 'ascending'
    else if (this.phase === 'unknown') next = 'ready'

    if (next !== this.phase) {
      this.phase = next
      this.phaseStartedAt = timestampMs
    }
    this.previous = { angle, timestampMs }
    return {
      phase: this.phase,
      velocity,
      progress: progressBetween(angle, this.config.startThreshold, this.config.endThreshold),
      durationMs: timestampMs - this.phaseStartedAt,
    }
  }

  reset() {
    this.previous = null
    this.phase = 'unknown'
    this.phaseStartedAt = 0
    this.endCandidateAt = 0
  }
}

function within(value: number, threshold: AngleThreshold) {
  return (threshold.min === undefined || value >= threshold.min) && (threshold.max === undefined || value <= threshold.max)
}

function progressBetween(value: number, start: AngleThreshold, end: AngleThreshold) {
  const startValue = start.max ?? start.min ?? value
  const endValue = end.min ?? end.max ?? value
  const range = Math.abs(startValue - endValue)
  if (range === 0) return 0
  return Math.max(0, Math.min(100, Math.round(Math.abs(value - startValue) / range * 100)))
}