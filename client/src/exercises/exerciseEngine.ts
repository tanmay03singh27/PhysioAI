import type { ExerciseDefinition, MovementAnalysis, RepEvent, SessionFeedback, MovementPhase } from '../types/exercise'
import type { ExerciseAnalysisFrame, MovementQuality } from '../types/exerciseAnalysis'
import type { PoseLandmarks } from '../types/pose'
import { computeAngles, isPoseUsable, poseConfidence, EmaSmoother } from './poseUtils'
import { RepCounter } from './repCounter'
import { scoreRep } from './formScore'
import { LandmarkProcessor } from './landmarkProcessor'
import { FeedbackEngine } from './feedbackEngine'
import { ExerciseAnalyzer, observationToAnalysis } from './exerciseAnalyzer'

export interface EngineFrameResult {
  poseUsable: boolean
  stabilizedLandmarks: PoseLandmarks | null
  angles: Record<string, number>
  phase: MovementPhase
  reps: number
  repJustCompleted: RepEvent | null
  feedback: SessionFeedback | null
  tracking: 'stable' | 'adjust' | 'lost'
  trackingMessage: string
  confidence: number
  analyses: MovementAnalysis[]
  inferenceMs: number
  analysis: ExerciseAnalysisFrame | null
  movementQuality: MovementQuality | null
}

/**
 * Stateful per-session engine. Instantiate once per exercise session, then
 * call `processFrame` on every pose-detection tick (throttled via rAF).
 */
export class ExerciseEngine {
  private repCounter: RepCounter
  private smoother = new EmaSmoother(0.4)
  private landmarkProcessor = new LandmarkProcessor()
  private feedbackEngine = new FeedbackEngine()
  private analyzer: ExerciseAnalyzer
  private samplesInCurrentRep: number[] = []
  private lastAngles: Record<string, number> = {}
  private lastFeedbackAt = 0
  private repEvents: RepEvent[] = []
  private side: 'left' | 'right' = 'left'

  constructor(private exercise: ExerciseDefinition) {
    this.analyzer = new ExerciseAnalyzer(exercise)
    this.repCounter = new RepCounter({
      startThreshold: exercise.startThreshold,
      endThreshold: exercise.endThreshold,
      minMovementDelta: exercise.minMovementDelta,
    })
  }

  get allReps() {
    return this.repEvents
  }

  reset() {
    this.repCounter.reset()
    this.smoother.reset()
    this.samplesInCurrentRep = []
    this.repEvents = []
    this.landmarkProcessor.reset()
    this.feedbackEngine.reset()
    this.analyzer.reset()
  }

  processFrame(landmarks: PoseLandmarks | null, timestampMs: number): EngineFrameResult {
    const startedAt = performance.now()
    const stabilized = this.landmarkProcessor.process(landmarks)
    const confidence = poseConfidence(stabilized, this.exercise.requiredLandmarks)
    const poseUsable = isPoseUsable(stabilized, this.exercise.requiredLandmarks)

    if (!poseUsable || !stabilized) {
      const tracking = !stabilized ? 'lost' : 'adjust'
      return {
        poseUsable: false,
        stabilizedLandmarks: stabilized,
        angles: {},
        phase: this.repCounter.currentPhase,
        reps: this.repCounter.reps,
        repJustCompleted: null,
        feedback: null,
        tracking,
        trackingMessage: tracking === 'lost' ? 'Tracking lost. Keep your body in view.' : 'Adjust your position so the required joints are visible.',
        confidence,
        analyses: [],
        inferenceMs: performance.now() - startedAt,
        analysis: null,
        movementQuality: null,
      }
    }

    const rawAngles = computeAngles(stabilized, this.exercise.angles)
    this.lastAngles = rawAngles

    const primaryRaw = rawAngles[this.exercise.primaryAngleId]
    const smoothed = primaryRaw !== undefined ? this.smoother.next(primaryRaw) : undefined

    let repJustCompleted: RepEvent | null = null
    let phase = this.repCounter.currentPhase

    if (smoothed !== undefined) {
      this.samplesInCurrentRep.push(smoothed)
      const { repCompleted, phase: newPhase } = this.repCounter.update(smoothed)
      phase = newPhase

      if (repCompleted) {
        const breakdown = scoreRep(this.exercise, this.samplesInCurrentRep, rawAngles, this.side)
        const event: RepEvent = {
          repNumber: this.repCounter.reps,
          formScore: breakdown.total,
          timestampMs,
          violations: breakdown.violations,
        }
        this.repEvents.push(event)
        repJustCompleted = event
        this.samplesInCurrentRep = []
      }
    }

    const analysis = this.analyzer.processFrame(stabilized, rawAngles, confidence, timestampMs, this.repCounter.reps, repJustCompleted !== null)
    if (repJustCompleted && analysis.repJustCompleted) repJustCompleted.analysis = analysis.repJustCompleted
    const analyses = [
      ...this.buildAnalyses(rawAngles, confidence),
      ...analysis.observations.map(observationToAnalysis),
    ]
    const feedback = this.feedbackEngine.next(analyses, timestampMs)

    return {
      poseUsable: true,
      stabilizedLandmarks: stabilized,
      angles: rawAngles,
      phase,
      reps: this.repCounter.reps,
      repJustCompleted,
      feedback,
      tracking: 'stable',
      trackingMessage: 'Tracking stable',
      confidence,
      analyses,
      inferenceMs: performance.now() - startedAt,
      analysis,
      movementQuality: analysis.quality,
    }
  }

  private buildAnalyses(angles: Record<string, number>, confidence: number): MovementAnalysis[] {
    return this.exercise.formRules
      .filter((rule) => rule.check(angles, this.side))
      .map((rule) => ({
        status: 'needs_correction',
        issue: rule.id,
        affectedBodyPart: this.exercise.bodyArea,
        measurement: { angle: angles[this.exercise.primaryAngleId] },
        confidence,
        explanation: `${rule.description}. Current ${this.exercise.angles.find((angle) => angle.id === this.exercise.primaryAngleId)?.label.toLowerCase() ?? 'measurement'} is ${Math.round(angles[this.exercise.primaryAngleId] ?? 0)} degrees.`,
        correctiveFeedback: rule.message,
        priority: rule.weight >= 0.25 ? 'high' : 'medium',
      }))
  }
}
