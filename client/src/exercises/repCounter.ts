import type { AngleThreshold, MovementPhase } from '../types/exercise'

interface RepCounterOptions {
  startThreshold: AngleThreshold
  endThreshold: AngleThreshold
  minMovementDelta: number
  /** consecutive frames a condition must hold before we trust a phase transition (anti-jitter) */
  confirmFrames?: number
}

function withinThreshold(value: number, t: AngleThreshold): boolean {
  if (t.min !== undefined && value < t.min) return false
  if (t.max !== undefined && value > t.max) return false
  return true
}

/**
 * A small state machine that turns a stream of primary-joint-angle samples into
 * discrete, de-duplicated repetitions.
 *
 * IDLE -> START -> MOVING -> END -> (back to) START -> ... -> REP COMPLETE on
 * every START->MOVING->END->START cycle. This avoids counting a rep on every
 * frame and avoids counting partial/incomplete movements.
 */
export class RepCounter {
  private phase: MovementPhase = 'idle'
  private repCount = 0
  private peakAngleInRep: number | null = null
  private troughAngleInRep: number | null = null
  private lastAngle: number | null = null
  private startStreak = 0
  private endStreak = 0
  private readonly confirmFrames: number

  constructor(private opts: RepCounterOptions) {
    this.confirmFrames = opts.confirmFrames ?? 3
  }

  get reps() {
    return this.repCount
  }

  get currentPhase() {
    return this.phase
  }

  reset() {
    this.phase = 'idle'
    this.repCount = 0
    this.peakAngleInRep = null
    this.troughAngleInRep = null
    this.lastAngle = null
    this.startStreak = 0
    this.endStreak = 0
  }

  /**
   * Feed one smoothed primary-angle sample. Returns `true` exactly on the
   * frame a repetition completes.
   */
  update(angle: number): { repCompleted: boolean; phase: MovementPhase } {
    const atStart = withinThreshold(angle, this.opts.startThreshold)
    const atEnd = withinThreshold(angle, this.opts.endThreshold)
    let repCompleted = false

    this.startStreak = atStart ? this.startStreak + 1 : 0
    this.endStreak = atEnd ? this.endStreak + 1 : 0

    this.peakAngleInRep =
      this.peakAngleInRep === null ? angle : Math.max(this.peakAngleInRep, angle)
    this.troughAngleInRep =
      this.troughAngleInRep === null ? angle : Math.min(this.troughAngleInRep, angle)

    switch (this.phase) {
      case 'idle':
      case 'rest':
        if (this.startStreak >= this.confirmFrames) {
          this.phase = 'start'
          this.peakAngleInRep = angle
          this.troughAngleInRep = angle
        }
        break

      case 'start':
        // Require real movement away from the start position before we trust "moving".
        // Using a fraction (30%) of the full required delta avoids waiting for the
        // complete range of motion before acknowledging the athlete has begun.
        if (!atStart) {
          const movedEnough =
            this.peakAngleInRep !== null &&
            this.troughAngleInRep !== null &&
            Math.abs(this.peakAngleInRep - this.troughAngleInRep) >= this.opts.minMovementDelta * 0.3
          if (movedEnough) this.phase = 'moving'
        }
        break

      case 'moving':
        // Transition to "end" once the target position is reached and held for
        // `confirmFrames`. Whether the movement counts as a full rep is decided
        // when the athlete returns to the start position (see the 'end' case below) —
        // this prevents counting a rep on the outbound half of the movement alone.
        if (this.endStreak >= this.confirmFrames) {
          this.phase = 'end'
        }
        break

      case 'end':
        if (this.startStreak >= this.confirmFrames) {
          const movedEnough =
            this.peakAngleInRep !== null &&
            this.troughAngleInRep !== null &&
            Math.abs(this.peakAngleInRep - this.troughAngleInRep) >= this.opts.minMovementDelta
          if (movedEnough) {
            this.repCount += 1
            repCompleted = true
          }
          this.phase = 'start'
          this.peakAngleInRep = angle
          this.troughAngleInRep = angle
        }
        break
    }

    this.lastAngle = angle
    return { repCompleted, phase: this.phase }
  }
}
