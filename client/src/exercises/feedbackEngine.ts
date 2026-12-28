import type { MovementAnalysis, SessionFeedback } from '../types/exercise'

const PERSISTENCE_FRAMES = 5
const FEEDBACK_COOLDOWN_MS = 3500

/** Converts measured rule violations into one persistent, prioritized user instruction. */
export class FeedbackEngine {
  private candidates = new Map<string, { analysis: MovementAnalysis; frames: number }>()
  private lastFeedbackAt = -Infinity
  private lastIssue = ''

  next(analyses: MovementAnalysis[], timestampMs: number): SessionFeedback | null {
    const active = new Set(analyses.map((analysis) => analysis.issue))
    for (const issue of this.candidates.keys()) {
      if (!active.has(issue)) this.candidates.delete(issue)
    }

    for (const analysis of analyses) {
      const candidate = this.candidates.get(analysis.issue)
      this.candidates.set(analysis.issue, { analysis, frames: (candidate?.frames ?? 0) + 1 })
    }

    if (timestampMs - this.lastFeedbackAt < FEEDBACK_COOLDOWN_MS) return null
    const confirmed = [...this.candidates.values()]
      .filter(({ frames }) => frames >= PERSISTENCE_FRAMES)
      .sort((a, b) => score(b.analysis) - score(a.analysis))[0]
    if (!confirmed || (confirmed.analysis.issue === this.lastIssue && timestampMs - this.lastFeedbackAt < FEEDBACK_COOLDOWN_MS * 2)) return null

    this.lastFeedbackAt = timestampMs
    this.lastIssue = confirmed.analysis.issue
    return {
      message: confirmed.analysis.correctiveFeedback,
      tone: 'correction',
      timestampMs,
      analysis: confirmed.analysis,
    }
  }

  /** Says something about a finished attempt straight away, and starts the cooldown for live corrections. */
  announce(message: string, tone: SessionFeedback['tone'], timestampMs: number): SessionFeedback {
    this.lastFeedbackAt = timestampMs
    this.lastIssue = ''
    return { message, tone, timestampMs }
  }

  reset() {
    this.candidates.clear()
    this.lastFeedbackAt = -Infinity
    this.lastIssue = ''
  }
}

function score(analysis: MovementAnalysis) {
  const priority = { high: 3, medium: 2, low: 1 }
  return priority[analysis.priority] * analysis.confidence
}
