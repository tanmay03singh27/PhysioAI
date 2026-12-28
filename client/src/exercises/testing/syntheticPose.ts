import { ExerciseEngine, type EngineFrameResult } from '../exerciseEngine'
import type { PoseLandmarks } from '../../types/pose'

/**
 * Builds MediaPipe-shaped landmarks from known joint angles, so tests can say
 * "a knee bent to exactly 90 degrees" and check what the engine measures.
 *
 * Points are laid out in pixels and then normalized the way MediaPipe does it
 * (x / width, y / height), which reproduces the aspect-ratio distortion of a
 * real camera frame.
 */
export const FRAME = { width: 1280, height: 720 }
export const ASPECT = FRAME.width / FRAME.height

export type Side = 'left' | 'right'
type Point = { x: number; y: number }

const INDEX = {
  nose: 0,
  ear: { left: 7, right: 8 },
  shoulder: { left: 11, right: 12 },
  elbow: { left: 13, right: 14 },
  wrist: { left: 15, right: 16 },
  hip: { left: 23, right: 24 },
  knee: { left: 25, right: 26 },
  ankle: { left: 27, right: 28 },
}

/** Moves `length` pixels from `from`. 0 = straight down, 90 = towards +x, 180 = straight up. */
function offset(from: Point, degrees: number, length: number): Point {
  const radians = (degrees * Math.PI) / 180
  return { x: from.x + Math.sin(radians) * length, y: from.y + Math.cos(radians) * length }
}

function toLandmarks(points: Record<number, Point>, frame = FRAME): PoseLandmarks {
  return Array.from({ length: 33 }, (_, index) => {
    const point = points[index]
    return point
      ? { x: point.x / frame.width, y: point.y / frame.height, z: 0, visibility: 0.95 }
      : { x: 0.5, y: 0.5, z: 0, visibility: 0 }
  })
}

/** Seated, side view. `knee` is the hip-knee-ankle angle. */
export function kneeExtensionPose(knee: number, side: Side = 'left', frame = FRAME): PoseLandmarks {
  const hip = { x: 480, y: 380 }
  const kneePoint = { x: 640, y: 380 }
  return toLandmarks({
    [INDEX.shoulder[side]]: { x: 480, y: 180 },
    [INDEX.hip[side]]: hip,
    [INDEX.knee[side]]: kneePoint,
    // The hip lies at -90 degrees from the knee; opening the knee swings the ankle up and forward.
    [INDEX.ankle[side]]: offset(kneePoint, knee - 90, 160),
  }, frame)
}

/** Lying on the back, side view. `hip` is shoulder-hip-knee, `knee` is hip-knee-ankle. */
export function legRaisePose(hip: number, knee = 178, side: Side = 'left'): PoseLandmarks {
  const hipPoint = { x: 640, y: 560 }
  const direction = 270 - hip // 90 = leg flat on the floor, 180 = pointing straight up
  const kneePoint = offset(hipPoint, direction, 150)
  return toLandmarks({
    [INDEX.shoulder[side]]: { x: 420, y: 560 },
    [INDEX.hip[side]]: hipPoint,
    [INDEX.knee[side]]: kneePoint,
    [INDEX.ankle[side]]: offset(kneePoint, direction - (180 - knee), 150),
  })
}

/** Side view squat. Both legs are drawn because the far leg is usually still visible. */
export function squatPose(knee: number): PoseLandmarks {
  const ankle = { x: 640, y: 660 }
  const bend = 180 - knee
  const kneePoint = offset(ankle, 180 - bend / 2, 150)
  const hip = offset(kneePoint, 180 + bend / 2, 150)
  const shoulder = offset(hip, 180 - bend / 4, 190)
  const points: Record<number, Point> = {}
  for (const side of ['left', 'right'] as const) {
    points[INDEX.ankle[side]] = ankle
    points[INDEX.knee[side]] = kneePoint
    points[INDEX.hip[side]] = hip
    points[INDEX.shoulder[side]] = shoulder
  }
  return toLandmarks(points)
}

/** Side view arm raise. `shoulder` is hip-shoulder-elbow. */
export function shoulderRaisePose(shoulder: number, side: Side = 'left'): PoseLandmarks {
  const shoulderPoint = { x: 640, y: 260 }
  const elbow = offset(shoulderPoint, shoulder, 120)
  return toLandmarks({
    [INDEX.shoulder[side]]: shoulderPoint,
    [INDEX.hip[side]]: { x: 640, y: 480 },
    [INDEX.elbow[side]]: elbow,
    [INDEX.wrist[side]]: offset(elbow, shoulder, 110),
  })
}

/** Side view curl. `upperArm` is how far the upper arm leans away from hanging straight down. */
export function armCurlPose(elbow: number, upperArm = 5, side: Side = 'left'): PoseLandmarks {
  const shoulder = { x: 640, y: 240 }
  const elbowPoint = offset(shoulder, upperArm, 130)
  return toLandmarks({
    [INDEX.shoulder[side]]: shoulder,
    [INDEX.elbow[side]]: elbowPoint,
    [INDEX.wrist[side]]: offset(elbowPoint, upperArm + (180 - elbow), 120),
    [INDEX.hip[side]]: { x: 640, y: 460 },
  })
}

/**
 * Front view. The head rotates by `tilt` about the base of the neck.
 * `shrug` (0-1) shortens the neck; `shoulderTilt` raises one shoulder.
 */
export function neckPose(tilt: number, { shrug = 0, shoulderTilt = 0 } = {}): PoseLandmarks {
  const base = { x: 640, y: 480 }
  const nose = offset(base, 180 - tilt, 170 * (1 - shrug))
  const halfWidth = 130
  const earRadians = (tilt * Math.PI) / 180
  const shoulderRadians = (shoulderTilt * Math.PI) / 180
  const across = (centre: Point, radians: number, distance: number) => ({
    x: centre.x + Math.cos(radians) * distance,
    y: centre.y + Math.sin(radians) * distance,
  })
  return toLandmarks({
    [INDEX.nose]: nose,
    [INDEX.ear.left]: across(nose, earRadians, 55),
    [INDEX.ear.right]: across(nose, earRadians, -55),
    [INDEX.shoulder.left]: across(base, shoulderRadians, halfWidth),
    [INDEX.shoulder.right]: across(base, shoulderRadians, -halfWidth),
  })
}

/** Frame-by-frame values for one smooth rep: rest, move out, hold, return, rest. */
export function repPath(from: number, to: number, { move = 36, hold = 12, rest = 15 } = {}): number[] {
  const ease = (step: number) => (1 - Math.cos((Math.PI * step) / move)) / 2
  const out = Array.from({ length: move }, (_, i) => from + (to - from) * ease(i + 1))
  return [
    ...Array<number>(rest).fill(from),
    ...out,
    ...Array<number>(hold).fill(to),
    ...[...out].reverse(),
    ...Array<number>(rest).fill(from),
  ]
}

/** Feeds poses to an engine at 30 fps on a shared clock. */
export function createPlayer(engine: ExerciseEngine) {
  let now = 10_000
  return {
    play(frames: (PoseLandmarks | null)[]): EngineFrameResult[] {
      return frames.map((frame) => {
        now += 1000 / 30
        return engine.processFrame(frame, now, ASPECT)
      })
    },
  }
}

/** Small deterministic pseudo-random noise in [-1, 1], so jitter tests never flake. */
export function createNoise(seed = 1) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return (state / 2147483647) * 2 - 1
  }
}

export function addJitter(landmarks: PoseLandmarks, noise: () => number, pixels: number): PoseLandmarks {
  return landmarks.map((landmark) => ({
    ...landmark,
    x: landmark.x + (noise() * pixels) / FRAME.width,
    y: landmark.y + (noise() * pixels) / FRAME.height,
  }))
}
