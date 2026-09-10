import type { Landmark, PoseLandmarks } from '../types/pose'

const MIN_VISIBILITY = 0.5
const MAX_JUMP = 0.22
const MAX_GAP_FRAMES = 2

/** Stabilizes normalized MediaPipe landmarks while keeping analysis gated by visibility. */
export class LandmarkProcessor {
  private previous: PoseLandmarks | null = null
  private gapFrames = 0

  process(raw: PoseLandmarks | null): PoseLandmarks | null {
    if (!raw || raw.length === 0) {
      this.gapFrames += 1
      if (this.previous && this.gapFrames <= MAX_GAP_FRAMES) {
        return this.previous.map((landmark) => ({ ...landmark, visibility: 0 }))
      }
      return null
    }

    this.gapFrames = 0
    const next = raw.map((landmark, index) => {
      const previous = this.previous?.[index]
      const visibility = landmark.visibility ?? 1
      if (!previous || visibility < MIN_VISIBILITY) {
        return { ...landmark, visibility }
      }

      const jump = Math.hypot(landmark.x - previous.x, landmark.y - previous.y)
      if (jump > MAX_JUMP) {
        return { ...previous, visibility: Math.min(previous.visibility ?? visibility, visibility) }
      }

      // A responsive EMA: trust confident detections more, while retaining a small amount of history.
      const alpha = 0.45 + Math.min(visibility, 1) * 0.2
      return blendLandmark(previous, landmark, alpha)
    })
    this.previous = next
    return next
  }

  reset() {
    this.previous = null
    this.gapFrames = 0
  }
}

function blendLandmark(previous: Landmark, current: Landmark, alpha: number): Landmark {
  return {
    x: previous.x + (current.x - previous.x) * alpha,
    y: previous.y + (current.y - previous.y) * alpha,
    z: previous.z + (current.z - previous.z) * alpha,
    visibility: current.visibility,
  }
}