import type {
  BodySide, ExerciseDefinition, MovementAnalysis, MovementPhase, PostureRule, RepEvent, SessionFeedback,
} from '../types/exercise'
import type { ExerciseAnalysisFrame } from '../types/exerciseAnalysis'
import type { PoseLandmarks } from '../types/pose'
import {
  computeAngles, EmaSmoother, exerciseForSide, isPoseUsable, poseConfidence, toImageProportions,
} from './poseUtils'
import { RepCounter, withinThreshold, type RepRange } from './repCounter'
import { rangeOfMotionScore, scoreRep, type RepMeasurements } from './formScore'
import { LandmarkProcessor } from './landmarkProcessor'
import { FeedbackEngine } from './feedbackEngine'
import { ExerciseAnalyzer, observationToAnalysis } from './exerciseAnalyzer'

export interface EngineFrameResult {
  poseUsable: boolean
  /** Normalized (0-1) landmarks for drawing. */
  stabilizedLandmarks: PoseLandmarks | null
  angles: Record<string, number>
  phase: MovementPhase
  /** Reps in the current set. */
  reps: number
  /** How far the current position is towards the target, 0-100. */
  progress: number
  repJustCompleted: RepEvent | null
  feedback: SessionFeedback | null
  tracking: 'stable' | 'adjust' | 'lost'
  trackingMessage: string
  confidence: number
  /** Problems visible right now. Empty at rest. */
  analyses: MovementAnalysis[]
  inferenceMs: number
  analysis: ExerciseAnalysisFrame | null
}

/** A posture rule must be broken for this many frames in a row before it counts. */
const POSTURE_CONFIRM_FRAMES = 5
/** Losing the body for longer than this mid-rep means we cannot judge that rep. */
const LOST_TRACKING_MS = 1000
/** Share of the required movement after which an unfinished rep deserves a hint. */
const PARTIAL_REP_SHARE = 0.5

/**
 * Stateful per-session engine. Instantiate once per exercise session, then
 * call `processFrame` for every new video frame.
 */
export class ExerciseEngine {
  private exercise: ExerciseDefinition
  private repCounter: RepCounter
  private smoother = new EmaSmoother(0.4)
  private landmarkProcessor = new LandmarkProcessor()
  private feedbackEngine = new FeedbackEngine()
  private analyzer: ExerciseAnalyzer
  private repEvents: RepEvent[] = []
  private setNumber = 1
  private lastUsableAt: number | null = null
  /** Average measurements while resting in the start position. */
  private baseline: Record<string, number> = {}
  private rep: RepMeasurements = emptyRep()
  private postureStreaks = new Map<string, number>()

  constructor(exercise: ExerciseDefinition, side: BodySide = 'left') {
    this.exercise = exerciseForSide(exercise, side)
    this.analyzer = new ExerciseAnalyzer(this.exercise)
    this.repCounter = new RepCounter(this.exercise)
  }

  /** Every completed rep of every set. */
  get allReps(): readonly RepEvent[] {
    return this.repEvents
  }

  get currentSet() {
    return this.setNumber
  }

  /** Moves on to the next set: rep numbers restart, earlier sets are kept. */
  startNextSet() {
    this.setNumber += 1
    this.repCounter.reset()
    this.interrupt()
  }

  /** Call when the user pauses. Drops the rep in progress, because we did not see all of it. */
  interrupt() {
    this.repCounter.abandonRep()
    this.smoother.reset()
    this.landmarkProcessor.reset()
    this.feedbackEngine.reset()
    this.analyzer.reset()
    this.baseline = {}
    this.beginRep()
  }

  /**
   * @param landmarks normalized MediaPipe landmarks, or null when nobody was found
   * @param aspectRatio video width / height, needed to measure true angles
   */
  processFrame(landmarks: PoseLandmarks | null, timestampMs: number, aspectRatio: number): EngineFrameResult {
    const startedAt = performance.now()
    const stabilized = this.landmarkProcessor.process(landmarks, aspectRatio)
    const confidence = poseConfidence(stabilized, this.exercise.requiredLandmarks)

    if (!stabilized || !isPoseUsable(stabilized, this.exercise.requiredLandmarks)) {
      if (this.lastUsableAt !== null && timestampMs - this.lastUsableAt > LOST_TRACKING_MS) {
        this.interrupt()
        this.lastUsableAt = null
      }
      return this.unusableFrame(stabilized, confidence, performance.now() - startedAt)
    }
    this.lastUsableAt = timestampMs

    const proportional = toImageProportions(stabilized, aspectRatio)
    const angles = computeAngles(proportional, this.exercise.angles)
    const raw = angles[this.exercise.primaryAngleId]
    const smoothed = this.smoother.next(raw)

    const previousPhase = this.repCounter.currentPhase
    const { phase, repCompleted, partialRep } = this.repCounter.update(smoothed)
    if (phase === 'moving' && previousPhase !== 'moving') this.beginRep()
    if (phase === 'start') this.updateBaseline(angles, smoothed)

    const inMotion = phase === 'moving' || phase === 'end'
    if (inMotion || repCompleted) this.recordRepFrame(angles, raw, smoothed, timestampMs)
    const brokenRules = inMotion ? this.checkPosture(angles) : []

    const repJustCompleted = repCompleted ? this.completeRep(timestampMs) : null
    const analysis = this.analyzer.processFrame(proportional, angles, confidence, timestampMs, this.repCounter.reps, repCompleted)
    if (repJustCompleted && analysis.repJustCompleted) repJustCompleted.analysis = analysis.repJustCompleted

    const analyses = [
      ...brokenRules.map((rule) => this.describeViolation(rule, confidence)),
      ...analysis.observations.map(observationToAnalysis),
    ]

    return {
      poseUsable: true,
      stabilizedLandmarks: stabilized,
      angles,
      phase,
      reps: this.repCounter.reps,
      progress: rangeOfMotionScore(this.exercise, { max: smoothed, min: smoothed }),
      repJustCompleted,
      feedback: this.chooseFeedback(repJustCompleted, partialRep, analyses, timestampMs),
      tracking: 'stable',
      trackingMessage: 'Tracking stable',
      confidence,
      analyses,
      inferenceMs: performance.now() - startedAt,
      analysis,
    }
  }

  private beginRep() {
    this.rep = emptyRep()
    this.postureStreaks.clear()
  }

  private updateBaseline(angles: Record<string, number>, smoothed: number) {
    if (!withinThreshold(smoothed, this.exercise.startThreshold)) return
    for (const [id, value] of Object.entries(angles)) {
      const previous = this.baseline[id]
      this.baseline[id] = previous === undefined ? value : previous * 0.9 + value * 0.1
    }
  }

  private recordRepFrame(angles: Record<string, number>, raw: number, smoothed: number, timestampMs: number) {
    this.rep.samples.push({ timestampMs, raw, smoothed })
    for (const [id, value] of Object.entries({ ...angles, [this.exercise.primaryAngleId]: smoothed })) {
      const seen = this.rep.extremes[id]
      this.rep.extremes[id] = seen
        ? { max: Math.max(seen.max, value), min: Math.min(seen.min, value) }
        : { max: value, min: value }
    }
  }

  /** Returns the posture rules broken on this frame and remembers the ones that persist. */
  private checkPosture(angles: Record<string, number>): PostureRule[] {
    const rules = this.exercise.formRules.filter((rule): rule is PostureRule => rule.kind === 'posture')
    return rules.filter((rule) => {
      const broken = rule.isViolated(angles, this.baseline)
      const streak = broken ? (this.postureStreaks.get(rule.id) ?? 0) + 1 : 0
      this.postureStreaks.set(rule.id, streak)
      if (streak >= POSTURE_CONFIRM_FRAMES) (this.rep.postureViolations as Set<string>).add(rule.id)
      return broken
    })
  }

  private completeRep(timestampMs: number): RepEvent {
    const { total, violations } = scoreRep(this.exercise, this.rep)
    const event: RepEvent = {
      setNumber: this.setNumber,
      repNumber: this.repCounter.reps,
      formScore: total,
      timestampMs,
      violations,
    }
    this.repEvents.push(event)
    return event
  }

  private chooseFeedback(
    rep: RepEvent | null,
    partialRep: RepRange | null,
    analyses: MovementAnalysis[],
    timestampMs: number,
  ): SessionFeedback | null {
    if (rep) {
      const correction = rep.violations[0]
      return this.feedbackEngine.announce(correction ?? `Rep ${rep.repNumber}, good form.`, correction ? 'correction' : 'good', timestampMs)
    }
    if (partialRep && partialRep.max - partialRep.min >= this.exercise.minMovementDelta * PARTIAL_REP_SHARE) {
      const rule = this.exercise.formRules.find(
        (candidate) => candidate.kind === 'range' && candidate.angleId === this.exercise.primaryAngleId
          && candidate.isViolated(partialRep[candidate.extreme]),
      )
      if (rule) return this.feedbackEngine.announce(rule.message, 'correction', timestampMs)
    }
    return this.feedbackEngine.next(analyses, timestampMs)
  }

  private describeViolation(rule: PostureRule, confidence: number): MovementAnalysis {
    return {
      status: 'needs_correction',
      issue: rule.id,
      affectedBodyPart: this.exercise.bodyArea,
      measurement: {},
      confidence,
      explanation: rule.description,
      correctiveFeedback: rule.message,
      priority: rule.weight >= 0.25 ? 'high' : 'medium',
    }
  }

  private unusableFrame(stabilized: PoseLandmarks | null, confidence: number, inferenceMs: number): EngineFrameResult {
    return {
      poseUsable: false,
      stabilizedLandmarks: stabilized,
      angles: {},
      phase: this.repCounter.currentPhase,
      reps: this.repCounter.reps,
      progress: 0,
      repJustCompleted: null,
      feedback: null,
      tracking: stabilized ? 'adjust' : 'lost',
      trackingMessage: stabilized
        ? 'Adjust your position so the required joints are visible.'
        : 'Tracking lost. Keep your body in view.',
      confidence,
      analyses: [],
      inferenceMs,
      analysis: null,
    }
  }
}

function emptyRep(): RepMeasurements {
  return { samples: [], extremes: {}, postureViolations: new Set() }
}
