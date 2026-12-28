import { describe, expect, it } from 'vitest'
import { ExerciseEngine } from './exerciseEngine'
import { EXERCISES, getExerciseById } from './library'
import {
  addJitter, armCurlPose, createNoise, createPlayer, kneeExtensionPose, legRaisePose, neckPose, repPath,
  shoulderRaisePose, squatPose,
} from './testing/syntheticPose'
import type { PoseLandmarks } from '../types/pose'

interface Case {
  pose: (primaryAngle: number) => PoseLandmarks
  start: number
  /** A full rep. */
  full: number
  /** Far enough to count, short of the target. */
  short: number
  /** Clearly unfinished: must not count. */
  partial: number
  shortMessage: string
}

const CASES: Record<string, Case> = {
  'knee-extension': { pose: (a) => kneeExtensionPose(a), start: 85, full: 174, short: 151, partial: 135, shortMessage: 'Extend your knee further.' },
  'leg-raise': { pose: (a) => legRaisePose(a), start: 176, full: 118, short: 136, partial: 144, shortMessage: 'Raise your leg a little higher.' },
  squat: { pose: squatPose, start: 174, full: 92, short: 122, partial: 138, shortMessage: 'Try to squat a little deeper.' },
  'shoulder-raise': { pose: (a) => shoulderRaisePose(a), start: 8, full: 94, short: 72, partial: 55, shortMessage: 'Raise your arm slightly higher.' },
  'arm-curl': { pose: (a) => armCurlPose(a), start: 170, full: 45, short: 79, partial: 100, shortMessage: 'Curl your hand closer to your shoulder.' },
  'neck-posture': { pose: (a) => neckPose(a), start: 0, full: 28, short: 17, partial: 13, shortMessage: 'Tilt a little further if it is comfortable.' },
}

function setup(id: string) {
  const engine = new ExerciseEngine(getExerciseById(id)!)
  return { engine, play: createPlayer(engine).play, ...CASES[id] }
}

it('covers every exercise in the library', () => {
  expect(Object.keys(CASES).sort()).toEqual(EXERCISES.map((e) => e.id).sort())
})

describe.each(Object.keys(CASES))('%s', (id) => {
  it('counts five perfect reps and scores them highly', () => {
    const { engine, play, pose, start, full } = setup(id)
    for (let i = 0; i < 5; i += 1) play(repPath(start, full).map(pose))
    expect(engine.allReps.map((rep) => rep.repNumber)).toEqual([1, 2, 3, 4, 5])
    for (const rep of engine.allReps) {
      expect(rep.violations).toEqual([])
      expect(rep.formScore).toBeGreaterThanOrEqual(95)
    }
  })

  it('counts a slightly short rep, with a correction and a lower score', () => {
    const { engine, play, pose, start, short, shortMessage } = setup(id)
    play(repPath(start, short).map(pose))
    expect(engine.allReps).toHaveLength(1)
    expect(engine.allReps[0].violations).toEqual([shortMessage])
    expect(engine.allReps[0].formScore).toBeLessThan(92)
  })

  it('does not count a partial rep, but says what was missing', () => {
    const { engine, play, pose, start, partial, shortMessage } = setup(id)
    const results = play(repPath(start, partial).map(pose))
    expect(engine.allReps).toHaveLength(0)
    expect(results.flatMap((r) => r.feedback?.message ?? [])).toEqual([shortMessage])
  })

  it('counts the full rep that follows a partial one', () => {
    const { engine, play, pose, start, partial, full } = setup(id)
    play([...repPath(start, partial), ...repPath(start, full)].map(pose))
    expect(engine.allReps).toHaveLength(1)
    expect(engine.allReps[0].violations).toEqual([])
  })

  it('counts nothing and says nothing while the user jitters at rest', () => {
    const { engine, play, pose, start } = setup(id)
    const noise = createNoise(7)
    const results = play(Array.from({ length: 300 }, () => addJitter(pose(start), noise, 3)))
    expect(engine.allReps).toHaveLength(0)
    expect(results.every((r) => r.feedback === null)).toBe(true)
  })

  it('counts correctly with jittery landmarks', () => {
    const { engine, play, pose, start, full } = setup(id)
    const noise = createNoise(11)
    for (let i = 0; i < 5; i += 1) play(repPath(start, full).map((a) => addJitter(pose(a), noise, 3)))
    expect(engine.allReps).toHaveLength(5)
  })

  it('survives a short tracking dropout during a rep', () => {
    const { engine, play, pose, start, full } = setup(id)
    const frames: (PoseLandmarks | null)[] = repPath(start, full).map(pose)
    frames.fill(null, 54, 64) // about a third of a second, while holding
    play(frames)
    expect(engine.allReps).toHaveLength(1)
  })

  it('drops a rep when tracking is lost for longer, and counts the next one', () => {
    const { engine, play, pose, start, full } = setup(id)
    const frames = repPath(start, full).map(pose)
    const lost = play([...frames.slice(0, 55), ...Array(45).fill(null)])
    expect(lost[lost.length - 1]).toMatchObject({ tracking: 'lost', poseUsable: false, reps: 0 })
    play(frames.slice(55)) // the way back must not complete the lost rep
    expect(engine.allReps).toHaveLength(0)
    play(frames)
    expect(engine.allReps).toHaveLength(1)
  })
})

describe('sets and interruptions', () => {
  it('restarts rep numbers in each set and keeps earlier sets', () => {
    const { engine, play, pose, start, full } = setup('squat')
    const rep = repPath(start, full).map(pose)
    play([...rep, ...rep])
    engine.startNextSet()
    play(rep)
    expect(engine.allReps.map((r) => [r.setNumber, r.repNumber])).toEqual([[1, 1], [1, 2], [2, 1]])
  })

  it('does not finish a rep that was interrupted by a pause', () => {
    const { engine, play, pose, start, full } = setup('squat')
    const rep = repPath(start, full).map(pose)
    play(rep.slice(0, 55))
    engine.interrupt()
    play(rep.slice(55))
    expect(engine.allReps).toHaveLength(0)
  })
})

describe('feedback while moving', () => {
  it('warns about posture during the rep, once, not on every frame', () => {
    const { play, start, full } = setup('leg-raise')
    const results = play(repPath(start, full).map((a) => legRaisePose(a, a < 165 ? 125 : 178)))
    const live = results.filter((r) => r.feedback && !r.repJustCompleted)
    expect(live.map((r) => r.feedback!.message)).toEqual(['Keep your leg straighter as you raise it.'])
  })

  it('ignores a posture slip shorter than five frames', () => {
    const { engine, play, start, full } = setup('leg-raise')
    play(repPath(start, full).map((a, i) => legRaisePose(a, i === 50 || i === 51 ? 120 : 178)))
    expect(engine.allReps[0].violations).toEqual([])
  })

  it('flags a squat that goes too low', () => {
    const { engine, play, pose, start } = setup('squat')
    play(repPath(start, 45, { move: 50, hold: 20 }).map(pose))
    expect(engine.allReps[0].violations).toEqual(['Avoid dropping too low — stay in control.'])
  })
})
