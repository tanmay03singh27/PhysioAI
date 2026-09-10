import type { PoseLandmarks } from '../types/pose'
import type { TrajectoryPoint, TrajectorySummary } from '../types/exerciseAnalysis'

const WINDOW_SIZE = 180

/** Keeps a bounded landmark history for movement smoothness and path inspection. */
export class TrajectoryAnalyzer {
  private history = new Map<string, TrajectoryPoint[]>()

  record(landmarks: PoseLandmarks, timestampMs: number, keys: Record<string, number>) {
    for (const [name, index] of Object.entries(keys)) {
      const landmark = landmarks[index]
      if (!landmark) continue
      const points = this.history.get(name) ?? []
      points.push({ timestampMs, x: landmark.x, y: landmark.y, confidence: landmark.visibility ?? 1 })
      if (points.length > WINDOW_SIZE) points.shift()
      this.history.set(name, points)
    }
  }

  summarize(): Record<string, TrajectorySummary> {
    return Object.fromEntries([...this.history.entries()].map(([name, points]) => [name, summarize(points)]))
  }

  getPoints() {
    return Object.fromEntries(this.history.entries())
  }

  reset() {
    this.history.clear()
  }
}

function summarize(points: TrajectoryPoint[]): TrajectorySummary {
  let pathLength = 0
  let reversalCount = 0
  let previousDirection = 0
  for (let index = 1; index < points.length; index += 1) {
    const dx = points[index].x - points[index - 1].x
    const dy = points[index].y - points[index - 1].y
    pathLength += Math.hypot(dx, dy)
    const direction = Math.sign(dy)
    if (direction !== 0 && previousDirection !== 0 && direction !== previousDirection) reversalCount += 1
    if (direction !== 0) previousDirection = direction
  }
  const durationMs = points.length > 1 ? points[points.length - 1].timestampMs - points[0].timestampMs : 0
  const smoothness = Math.max(0, Math.min(100, 100 - reversalCount * 8))
  return { points: points.length, durationMs, pathLength, smoothness, reversalCount }
}