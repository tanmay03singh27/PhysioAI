import { describe, expect, it } from 'vitest'
import { ExerciseEngine } from './exerciseEngine'
import { getExerciseById } from './library'
import {
  armCurlPose, ASPECT, createPlayer, kneeExtensionPose, legRaisePose, neckPose, repPath,
  shoulderRaisePose, squatPose, type Side,
} from './testing/syntheticPose'
import type { PoseLandmarks } from '../types/pose'

/** One test per engine bug that was reproduced before being fixed. */

function run(id: string, frames: (PoseLandmarks | null)[], side: Side = 'left') {
  const engine = new ExerciseEngine(getExerciseById(id)!, side)
  const results = createPlayer(engine).play(frames)
  return { engine, results, feedback: results.flatMap((r) => (r.feedback ? [r.feedback.message] : [])) }
}

describe('bug 1: depth rules were judged at the start position', () => {
  it.each([
    ['knee-extension', repPath(85, 174).map((a) => kneeExtensionPose(a))],
    ['squat', repPath(174, 90).map(squatPose)],
    ['shoulder-raise', repPath(8, 95).map((a) => shoulderRaisePose(a))],
  ])('scores a perfect %s rep with no violations', (id, frames) => {
    const { engine } = run(id, frames)
    expect(engine.allReps).toHaveLength(1)
    expect(engine.allReps[0].violations).toEqual([])
    expect(engine.allReps[0].formScore).toBeGreaterThanOrEqual(95)
  })

  it.each([
    ['knee-extension', kneeExtensionPose(85)],
    ['squat', squatPose(174)],
    ['shoulder-raise', shoulderRaisePose(8)],
  ])('stays silent while the user rests before a %s', (id, pose) => {
    expect(run(id, Array(150).fill(pose)).feedback).toEqual([])
  })
})

describe('bug 2: angles ignored the video aspect ratio', () => {
  it('reads a true 90 degree knee as 90 degrees at 1280x720', () => {
    // Rotated by 45 degrees, where the x/y distortion is at its worst.
    const c = { x: 640, y: 360 }
    const pose = kneeExtensionPose(90)
    const place = (i: number, x: number, y: number) => { pose[i] = { x: x / 1280, y: y / 720, z: 0, visibility: 0.95 } }
    place(23, c.x - 100, c.y - 100)
    place(25, c.x, c.y)
    place(27, c.x + 100, c.y - 100)
    const result = new ExerciseEngine(getExerciseById('knee-extension')!, 'left').processFrame(pose, 1000, ASPECT)
    expect(result.angles.knee).toBeCloseTo(90, 1)
  })
})

describe('bug 3: neck exercise did not measure head tilt', () => {
  it('counts an upright - tilted - upright rep', () => {
    const { engine } = run('neck-posture', repPath(0, 28).map((a) => neckPose(a)))
    expect(engine.allReps).toHaveLength(1)
    expect(engine.allReps[0].violations).toEqual([])
  })

  it.each([
    ['both shoulders shrugged', { shrug: 0.3 }],
    ['one shoulder hiked up', { shoulderTilt: -14 }],
  ])('flags %s during the tilt', (_name, fault) => {
    const { engine } = run('neck-posture', repPath(0, 32).map((a) => neckPose(a, a > 4 ? fault : {})))
    expect(engine.allReps[0]?.violations).toEqual(['Keep your shoulders relaxed and level.'])
  })
})

describe('bug 4: posture rules measured the wrong joint', () => {
  it('flags a bent knee during a leg raise', () => {
    const { engine } = run('leg-raise', repPath(175, 115).map((a) => legRaisePose(a, a < 165 ? 130 : 178)))
    expect(engine.allReps[0]?.violations).toEqual(['Keep your leg straighter as you raise it.'])
  })

  it('flags a swinging upper arm during a curl', () => {
    const { engine } = run('arm-curl', repPath(170, 45).map((a) => armCurlPose(a, 5 + (170 - a) * 0.4)))
    expect(engine.allReps[0]?.violations).toEqual(['Keep your upper arm stable — avoid swinging.'])
  })
})

describe('bug 5: only the left side was tracked', () => {
  it.each([
    ['knee-extension', repPath(85, 174).map((a) => kneeExtensionPose(a, 'right'))],
    ['leg-raise', repPath(175, 115).map((a) => legRaisePose(a, 178, 'right'))],
    ['shoulder-raise', repPath(8, 95).map((a) => shoulderRaisePose(a, 'right'))],
    ['arm-curl', repPath(170, 45).map((a) => armCurlPose(a, 5, 'right'))],
  ])('counts a right-side %s when the left side is hidden', (id, frames) => {
    expect(run(id, frames, 'right').engine.allReps).toHaveLength(1)
  })
})

describe('found while fixing: tracking froze after the user moved', () => {
  it('follows the user again when they reappear elsewhere in the frame', () => {
    const shift = (pose: PoseLandmarks) => pose.map((l) => ({ ...l, x: l.x + 0.3 }))
    const { results } = run('knee-extension', [
      ...Array(10).fill(kneeExtensionPose(85)),
      ...Array(30).fill(null),
      ...Array(30).fill(shift(kneeExtensionPose(85))),
    ])
    const last = results[results.length - 1].stabilizedLandmarks!
    expect(last[25].x).toBeCloseTo(shift(kneeExtensionPose(85))[25].x, 3)
  })
})
