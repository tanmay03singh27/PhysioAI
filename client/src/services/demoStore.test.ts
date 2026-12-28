// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import * as demo from './demoStore'
import { calculateStreak } from '../utils/days'
import { addPending, listPending, removePending } from './pendingSessions'

const session = (id: string, completedAt: Date) => ({
  id, exerciseId: 'squat', side: 'left' as const, targetReps: 10, targetSets: 3, durationSeconds: 90, completedAt: completedAt.toISOString(),
  reps: [{ setNumber: 1, repNumber: 1, formScore: 80, violations: [] }, { setNumber: 1, repNumber: 2, formScore: 90, violations: ['x'] }],
})

beforeEach(() => localStorage.clear())

describe('demo sessions', () => {
  const now = new Date(2026, 5, 7, 12)

  it('are stored, listed newest first and shown on the dashboard', () => {
    demo.saveSession(session('old', new Date(2026, 5, 6, 23, 30)))
    demo.saveSession(session('new', new Date(2026, 5, 7, 0, 30)))
    expect(demo.listSessions(0, 1)).toMatchObject({ sessions: [{ id: 'new', exerciseName: 'Squat / Sit-to-Stand', repCount: 2 }], hasMore: true })
    expect(demo.getSession('old')?.reps).toHaveLength(2)
    const progress = demo.getProgress(now)
    expect(progress).toMatchObject({ totalSessions: 2, averageFormScore: 85, currentStreakDays: 2, recommended: ['squat'] })
    expect(progress.weeklyProgress.map((d) => d.reps)).toEqual([0, 0, 0, 0, 0, 2, 2])
    expect(progress.weeklyProgress[0].formScore).toBeNull()
  })

  it('are not duplicated by a retry', () => {
    demo.saveSession(session('same', now))
    demo.saveSession(session('same', now))
    expect(demo.getProgress(now).totalSessions).toBe(1)
  })

  it('sample data is labelled and can be removed without touching real sessions', () => {
    demo.saveSession(session('real', now))
    demo.addSampleData(now)
    const { sessions } = demo.listSessions(0, 50)
    expect(sessions.filter((s) => s.id !== 'real').every((s) => s.isSample)).toBe(true)
    expect(sessions.length).toBeGreaterThan(1)
    demo.removeSampleData()
    expect(demo.listSessions(0, 50).sessions.map((s) => s.id)).toEqual(['real'])
  })
})

it('demo plans can be created, renamed, opened and deleted', () => {
  const plan = demo.createPlan({ bodyArea: 'Knee', difficulty: 'Beginner', durationMinutes: 10, goal: 'Strength', exerciseIds: ['squat'] })
  demo.renamePlan(plan.id, 'Mornings')
  expect(demo.getPlan(plan.id)?.name).toBe('Mornings')
  demo.deletePlan(plan.id)
  expect(demo.listPlans()).toEqual([])
})

it('broken stored data is treated as empty', () => {
  localStorage.setItem('physio_demo_sessions', '{oops')
  expect(demo.getProgress().totalSessions).toBe(0)
})

it('unsaved sessions are kept per user', () => {
  addPending('ana', session('a', new Date()))
  addPending('ana', session('a', new Date()))
  expect([listPending('ana').length, listPending('ben').length]).toEqual([1, 0])
  removePending('ana', 'a')
  expect(listPending('ana')).toEqual([])
})

it('the streak waits for today to end, but a missed day breaks it', () => {
  expect(calculateStreak(new Set(['2026-03-01', '2026-02-28']), '2026-03-02')).toBe(2)
  expect(calculateStreak(new Set(['2026-03-01', '2026-02-28']), '2026-03-03')).toBe(0)
})
