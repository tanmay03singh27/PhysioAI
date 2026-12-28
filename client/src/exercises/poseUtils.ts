import { POSE_LANDMARKS, type LandmarkKey, type PoseLandmarks } from '../types/pose'
import type { AngleDefinition, BodySide, ExerciseDefinition } from '../types/exercise'

type Point = { x: number; y: number }

/**
 * MediaPipe normalizes x by the video width and y by the height, so on a 16:9
 * video one unit of x covers more pixels than one unit of y and every angle is
 * distorted. Scaling x by width / height puts both axes in the same unit.
 */
export function toImageProportions(landmarks: PoseLandmarks, aspectRatio: number): PoseLandmarks {
  return landmarks.map((landmark) => ({ ...landmark, x: landmark.x * aspectRatio }))
}

/**
 * Calculates the interior angle (in degrees) at point `b`, formed by rays b->a and b->c.
 * Points must be in image proportions (see `toImageProportions`).
 */
export function calculateAngle(a: Point, b: Point, c: Point): number {
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x)
  let angle = Math.abs((radians * 180.0) / Math.PI)
  if (angle > 180) angle = 360 - angle
  return angle
}

/** Angle between two undirected lines, 0-90 degrees. */
function angleBetweenLines(a: [Point, Point], b: [Point, Point]): number {
  const direction = ([from, to]: [Point, Point]) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI
  const difference = Math.abs(direction(a) - direction(b)) % 180
  return difference > 90 ? 180 - difference : difference
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** Average visibility/confidence for a set of landmarks required by an exercise. */
export function averageVisibility(landmarks: PoseLandmarks, keys: LandmarkKey[]): number {
  if (keys.length === 0) return 0
  return keys.reduce((sum, key) => sum + (landmarks[POSE_LANDMARKS[key]]?.visibility ?? 0), 0) / keys.length
}

/** True if enough of the required landmarks are visible/confident to trust the pose. */
export function isPoseUsable(
  landmarks: PoseLandmarks | null | undefined,
  requiredKeys: LandmarkKey[],
  minVisibility = 0.5,
): boolean {
  if (!landmarks || landmarks.length === 0) return false
  return requiredKeys.every((k) => {
    const lm = landmarks[POSE_LANDMARKS[k]]
    return lm && (lm.visibility ?? 1) >= minVisibility
  })
}

export function poseConfidence(landmarks: PoseLandmarks | null, requiredKeys: LandmarkKey[]): number {
  return landmarks ? averageVisibility(landmarks, requiredKeys) : 0
}

function measure(landmarks: PoseLandmarks, definition: AngleDefinition): number | undefined {
  const at = (key: LandmarkKey): Point | undefined => landmarks[POSE_LANDMARKS[key]]

  switch (definition.kind) {
    case 'joint': {
      const [a, b, c] = definition.points.map(at)
      return a && b && c ? calculateAngle(a, b, c) : undefined
    }
    case 'fromVertical': {
      const from = at(definition.from)
      const to = at(definition.to)
      return from && to ? calculateAngle({ x: from.x, y: from.y + 1 }, from, to) : undefined
    }
    case 'lineTilt': {
      const [a, b] = definition.line.map(at)
      const [c, d] = definition.reference ? definition.reference.map(at) : [{ x: 0, y: 0 }, { x: 1, y: 0 }]
      return a && b && c && d ? angleBetweenLines([a, b], [c, d]) : undefined
    }
    case 'distanceRatio': {
      const from = at(definition.from)
      const [a, b] = definition.line.map(at)
      if (!from || !a || !b) return undefined
      const length = distance(a, b)
      return length > 0 ? distance(from, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) / length : undefined
    }
  }
}

/** Computes every measurement an exercise defines. Expects image proportions. */
export function computeAngles(landmarks: PoseLandmarks, definitions: AngleDefinition[]): Record<string, number> {
  const result: Record<string, number> = {}
  for (const definition of definitions) {
    const value = measure(landmarks, definition)
    if (value !== undefined) result[definition.id] = value
  }
  return result
}

function mirrorKey(key: LandmarkKey): LandmarkKey {
  if (key.startsWith('LEFT_')) return key.replace('LEFT_', 'RIGHT_') as LandmarkKey
  if (key.startsWith('RIGHT_')) return key.replace('RIGHT_', 'LEFT_') as LandmarkKey
  return key
}

function mirrorDefinition(definition: AngleDefinition): AngleDefinition {
  const pair = ([a, b]: [LandmarkKey, LandmarkKey]): [LandmarkKey, LandmarkKey] => [mirrorKey(a), mirrorKey(b)]
  switch (definition.kind) {
    case 'joint': {
      const [a, b, c] = definition.points
      return { ...definition, points: [mirrorKey(a), mirrorKey(b), mirrorKey(c)] }
    }
    case 'fromVertical':
      return { ...definition, from: mirrorKey(definition.from), to: mirrorKey(definition.to) }
    case 'lineTilt':
      return { ...definition, line: pair(definition.line), reference: definition.reference && pair(definition.reference) }
    case 'distanceRatio':
      return { ...definition, from: mirrorKey(definition.from), line: pair(definition.line) }
  }
}

/** The library describes the left side; this returns the same exercise for the chosen side. */
export function exerciseForSide(exercise: ExerciseDefinition, side: BodySide): ExerciseDefinition {
  if (side === 'left' || exercise.sideChoice === 'none') return exercise
  return {
    ...exercise,
    requiredLandmarks: exercise.requiredLandmarks.map(mirrorKey),
    angles: exercise.angles.map(mirrorDefinition),
  }
}

/** Simple exponential moving average smoother to reduce landmark/angle jitter frame-to-frame. */
export class EmaSmoother {
  private value: number | null = null
  constructor(private alpha = 0.35) {}
  next(sample: number): number {
    this.value = this.value === null ? sample : this.alpha * sample + (1 - this.alpha) * this.value
    return this.value
  }
  reset() {
    this.value = null
  }
}
