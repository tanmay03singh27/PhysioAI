import { describe, expect, it } from 'vitest'
import { movementControlScore, rangeOfMotionScore, stabilityScore, type RepSample } from './formScore'
import { getExerciseById } from './library'
import { calculateAngle, computeAngles, exerciseForSide, toImageProportions } from './poseUtils'
import { RepCounter } from './repCounter'
import { ASPECT, createNoise, neckPose, repPath } from './testing/syntheticPose'

describe('calculateAngle', () => {
  const b = { x: 0, y: 0 }
  it.each([
    [{ x: 1, y: 0 }, { x: 0, y: 1 }, 90],
    [{ x: 1, y: 0 }, { x: -1, y: 0 }, 180],
    [{ x: 1, y: 0 }, { x: 1, y: 1 }, 45],
    [{ x: 0, y: 1 }, { x: 0, y: 2 }, 0],
  ])('measures the angle between %o and %o as %d', (a, c, expected) => {
    expect(calculateAngle(a, b, c)).toBeCloseTo(expected)
  })

  it('never exceeds 180 degrees', () => {
    expect(calculateAngle({ x: -1, y: 0.1 }, b, { x: -1, y: -0.1 })).toBeCloseTo(11.42, 1)
  })
})

describe('toImageProportions', () => {
  it.each([[1280, 720], [720, 1280], [640, 480]])('restores a right angle seen by a %dx%d camera', (width, height) => {
    const corner = { x: width / 2, y: height / 2 }
    const points = [[-100, -100], [0, 0], [100, -100]].map(([dx, dy]) => ({ x: (corner.x + dx) / width, y: (corner.y + dy) / height, z: 0 }))
    const [a, b, c] = toImageProportions(points, width / height)
    expect(calculateAngle(a, b, c)).toBeCloseTo(90)
  })
})

describe('neck measurements', () => {
  const neck = getExerciseById('neck-posture')!
  const measure = (...args: Parameters<typeof neckPose>) => computeAngles(toImageProportions(neckPose(...args), ASPECT), neck.angles)

  it('measures tilt to either side as the same positive angle', () => {
    expect(measure(25).neckTilt).toBeCloseTo(25, 1)
    expect(measure(-25).neckTilt).toBeCloseTo(25, 1)
  })
  it('does not mistake a leaning body or a rotated camera for a head tilt', () => {
    expect(measure(12, { shoulderTilt: 12 }).neckTilt).toBeCloseTo(0, 1)
  })
  it('keeps neck length steady while tilting, and shortens it when shrugging', () => {
    const upright = measure(0).neckLength
    expect(measure(30).neckLength).toBeCloseTo(upright, 5)
    expect(measure(0, { shrug: 0.3 }).neckLength).toBeCloseTo(upright * 0.7, 5)
  })
})

describe('exerciseForSide', () => {
  it('mirrors every landmark of a single-side exercise', () => {
    const right = exerciseForSide(getExerciseById('arm-curl')!, 'right')
    expect(right.requiredLandmarks).toEqual(['RIGHT_SHOULDER', 'RIGHT_ELBOW', 'RIGHT_WRIST'])
    expect(JSON.stringify(right.angles)).not.toContain('LEFT_')
  })
  it('leaves two-sided exercises alone', () => {
    const neck = getExerciseById('neck-posture')!
    expect(exerciseForSide(neck, 'right')).toBe(neck)
  })
})

describe('RepCounter', () => {
  const create = () => new RepCounter({
    startThreshold: { angleId: 'a', max: 100 }, endThreshold: { angleId: 'a', min: 150 }, minMovementDelta: 40,
  })
  const feed = (counter: RepCounter, angles: number[]) => angles.map((angle) => counter.update(angle))

  it('counts exactly once, on the return to the start', () => {
    const results = feed(create(), repPath(80, 165))
    expect(results.filter((r) => r.repCompleted)).toHaveLength(1)
    expect(results.findIndex((r) => r.repCompleted)).toBeGreaterThan(15 + 36 + 12)
  })
  it('does not count noise around the end threshold as several reps', () => {
    const noise = createNoise(3)
    const angles = [...repPath(80, 151).slice(0, 51), ...Array.from({ length: 60 }, () => 150 + noise() * 4), ...repPath(80, 151).slice(-51)]
    expect(feed(create(), angles).filter((r) => r.repCompleted)).toHaveLength(1)
  })
  it('does not count when the user starts in the end position', () => {
    expect(feed(create(), [...Array(20).fill(165), ...Array(20).fill(80)]).some((r) => r.repCompleted)).toBe(false)
  })
  it('ignores a one-frame spike to the end position', () => {
    expect(feed(create(), [...Array(10).fill(80), 160, ...Array(10).fill(80)]).some((r) => r.repCompleted)).toBe(false)
  })
  it('reports how far a partial rep got', () => {
    const partial = feed(create(), repPath(80, 130)).find((r) => r.partialRep)?.partialRep
    expect(partial).toEqual({ max: 130, min: 80 })
  })
})

describe('form score parts', () => {
  const samples = (angles: number[], fps = 30): RepSample[] => angles.map((a, i) => ({ timestampMs: (i * 1000) / fps, raw: a, smoothed: a }))

  it('gives full range at the target, whichever way the angle moves', () => {
    expect(rangeOfMotionScore(getExerciseById('knee-extension')!, { max: 160, min: 90 })).toBe(100)
    expect(rangeOfMotionScore(getExerciseById('squat')!, { max: 175, min: 110 })).toBe(100)
    expect(rangeOfMotionScore(getExerciseById('squat')!, { max: 175, min: 135 })).toBe(50)
  })
  it('does not punish smooth movement at 15, 30 or 60 fps', () => {
    for (const fps of [15, 30, 60]) {
      const path = samples(repPath(85, 170, { move: Math.round(1.2 * fps), hold: 0, rest: 0 }), fps)
      expect(stabilityScore(path)).toBeGreaterThanOrEqual(90)
      expect(movementControlScore(path)).toBe(100)
    }
  })
  it('lowers stability for shaking and control for a jerk', () => {
    const noise = createNoise(5)
    expect(stabilityScore(samples(repPath(85, 170).map((a) => a + noise() * 8)))).toBeLessThan(50)
    const jerky = [...Array.from({ length: 30 }, (_, i) => 90 + i), ...Array.from({ length: 30 }, (_, i) => 160 + i * 0.7)]
    expect(movementControlScore(samples(jerky))).toBeLessThan(100)
  })
})
