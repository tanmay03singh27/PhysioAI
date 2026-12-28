import type { AngleThreshold, MovementPhase } from '../types/exercise'

interface RepCounterOptions {
  startThreshold: AngleThreshold
  endThreshold: AngleThreshold
  minMovementDelta: number
  /** consecutive frames a condition must hold before we trust a phase transition (anti-jitter) */
  confirmFrames?: number
}

/** Highest and lowest primary angle seen while leaving, and returning to, the start position. */
export interface RepRange {
  max: number
  min: number
}

export interface RepUpdate {
  phase: MovementPhase
  /** True exactly on the frame a repetition completes. */
  repCompleted: boolean
  /** Set on the frame the user returns to the start without having reached the end position. */
  partialRep: RepRange | null
}

export function withinThreshold(value: number, t: AngleThreshold): boolean {
  if (t.min !== undefined && value < t.min) return false
  if (t.max !== undefined && value > t.max) return false
  return true
}

/**
 * A small state machine that turns a stream of primary-joint-angle samples into
 * discrete, de-duplicated repetitions:
 *
 *   idle -> start -> moving -> end -> start (+1 rep)
 *                       \-> start (partial rep: reported, not counted)
 *
 * A rep is only counted on the return to the start, so half a movement never
 * counts, and every transition must hold for `confirmFrames` frames, so jitter
 * around a threshold never counts either.
 */
export class RepCounter {
  private phase: MovementPhase = 'idle'
  private repCount = 0
  private range: RepRange | null = null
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
    this.abandonRep()
    this.repCount = 0
  }

  /** Forgets the rep in progress (pause, lost tracking) but keeps the count. */
  abandonRep() {
    this.phase = 'idle'
    this.range = null
    this.startStreak = 0
    this.endStreak = 0
  }

  /** Feed one smoothed primary-angle sample. */
  update(angle: number): RepUpdate {
    const atStart = withinThreshold(angle, this.opts.startThreshold)
    const atEnd = withinThreshold(angle, this.opts.endThreshold)
    this.startStreak = atStart ? this.startStreak + 1 : 0
    this.endStreak = atEnd ? this.endStreak + 1 : 0

    const range: RepRange = this.range
      ? { max: Math.max(this.range.max, angle), min: Math.min(this.range.min, angle) }
      : { max: angle, min: angle }
    this.range = range
    const moved = range.max - range.min
    const backAtStart = this.startStreak >= this.confirmFrames

    let repCompleted = false
    let partialRep: RepRange | null = null

    switch (this.phase) {
      case 'idle':
      case 'rest':
        if (backAtStart) this.beginAtStart(angle)
        break

      case 'start':
        // 30% of the required movement is enough to say the user has set off.
        if (!atStart && moved >= this.opts.minMovementDelta * 0.3) this.phase = 'moving'
        break

      case 'moving':
        if (this.endStreak >= this.confirmFrames) {
          this.phase = 'end'
        } else if (backAtStart) {
          partialRep = range
          this.beginAtStart(angle)
        }
        break

      case 'end':
        if (backAtStart) {
          if (moved >= this.opts.minMovementDelta) {
            this.repCount += 1
            repCompleted = true
          }
          this.beginAtStart(angle)
        }
        break
    }

    return { phase: this.phase, repCompleted, partialRep }
  }

  private beginAtStart(angle: number) {
    this.phase = 'start'
    this.range = { max: angle, min: angle }
  }
}
