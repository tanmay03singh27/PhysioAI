import { EXERCISES, getExerciseById } from '../exercises/library'
import type { ProgressSummary } from './progress'
import type { PlanDetails, NewPlan } from './plans'
import type { SavedRep, SaveSessionPayload, SessionDetail, SessionSummary } from './sessions'
import { addDays, calculateStreak, dayKey, weekdayLabel } from '../utils/days'
import { readJson, writeJson } from '../utils/storage'

/** Demo mode has no server: sessions and plans live in this browser's localStorage. */
const SESSIONS_KEY = 'physio_demo_sessions'
const PLANS_KEY = 'physio_demo_plans'

const readSessions = () => readJson<SessionDetail[]>(SESSIONS_KEY, [])
const readPlans = () => readJson<PlanDetails[]>(PLANS_KEY, [])

function store(key: string, value: unknown) {
  if (!writeJson(key, value)) throw new Error('This browser did not allow saving. Its storage may be full or blocked.')
}

const byNewest = (a: { completedAt: string }, b: { completedAt: string }) => b.completedAt.localeCompare(a.completedAt)
const mean = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0)

export function saveSession(payload: SaveSessionPayload) {
  const others = readSessions().filter((session) => session.id !== payload.id)
  store(SESSIONS_KEY, [...others, {
    ...payload,
    exerciseName: getExerciseById(payload.exerciseId)?.name ?? payload.exerciseId,
    averageFormScore: mean(payload.reps.map((rep) => rep.formScore)),
    repCount: payload.reps.length,
  }].sort(byNewest))
}

export function listSessions(offset: number, limit: number): { sessions: SessionSummary[]; hasMore: boolean } {
  const all = readSessions()
  return { sessions: all.slice(offset, offset + limit), hasMore: all.length > offset + limit }
}

export function getSession(id: string): SessionDetail | null {
  return readSessions().find((session) => session.id === id) ?? null
}

export function getProgress(now = new Date()): ProgressSummary {
  const sessions = readSessions()
  const today = dayKey(now)
  const dayOf = (session: SessionDetail) => dayKey(new Date(session.completedAt))
  const counts = new Map<string, number>()
  for (const { exerciseId } of sessions) counts.set(exerciseId, (counts.get(exerciseId) ?? 0) + 1)
  const favourites = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id)

  return {
    totalSessions: sessions.length,
    totalExerciseMinutes: Math.floor(sessions.reduce((sum, s) => sum + s.durationSeconds, 0) / 60),
    averageFormScore: Math.round(mean(sessions.map((s) => s.averageFormScore))),
    currentStreakDays: calculateStreak(new Set(sessions.map(dayOf)), today),
    recentSessions: sessions.slice(0, 5).map((s) => ({
      id: s.id,
      exerciseName: s.exerciseName,
      formScore: Math.round(s.averageFormScore),
      durationMinutes: Math.ceil(s.durationSeconds / 60),
      completedAt: s.completedAt,
      isSample: s.isSample,
    })),
    weeklyProgress: Array.from({ length: 7 }, (_, index) => {
      const date = addDays(today, index - 6)
      const matching = sessions.filter((s) => dayOf(s) === date)
      return {
        date,
        day: weekdayLabel(date),
        formScore: matching.length ? Math.round(mean(matching.map((s) => s.averageFormScore))) : null,
        reps: matching.reduce((sum, s) => sum + s.repCount, 0),
      }
    }),
    recommended: readPlans()[0]?.exerciseIds ?? favourites,
  }
}

export function hasSampleData(): boolean {
  return readSessions().some((session) => session.isSample)
}

/** Invented sessions for trying the dashboard. Every one is flagged and shown with a "Sample" badge. */
export function addSampleData(now = new Date()) {
  const plan: [daysAgo: number, exerciseId: string, baseScore: number][] = [
    [6, 'knee-extension', 74], [5, 'shoulder-raise', 78], [3, 'squat', 77],
    [2, 'knee-extension', 84], [1, 'arm-curl', 88], [1, 'neck-posture', 82],
  ]
  const samples = plan.map(([daysAgo, exerciseId, baseScore], index): SessionDetail => {
    const exercise = getExerciseById(exerciseId) ?? EXERCISES[0]
    const correction = exercise.formRules[0]?.message
    const reps = Array.from({ length: exercise.targetSets * exercise.targetReps }, (_, i): SavedRep => {
      const formScore = Math.min(100, baseScore + ((i * 7) % 11))
      return {
        setNumber: Math.floor(i / exercise.targetReps) + 1,
        repNumber: (i % exercise.targetReps) + 1,
        formScore,
        violations: formScore < 80 && correction ? [correction] : [],
      }
    })
    const completedAt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 18, index)
    return {
      id: `sample-${index + 1}`,
      isSample: true,
      exerciseId,
      exerciseName: exercise.name,
      side: exercise.sideChoice === 'none' ? null : 'left',
      targetReps: exercise.targetReps,
      targetSets: exercise.targetSets,
      reps,
      repCount: reps.length,
      averageFormScore: mean(reps.map((rep) => rep.formScore)),
      durationSeconds: exercise.estimatedDurationMin * 60,
      completedAt: completedAt.toISOString(),
    }
  })
  store(SESSIONS_KEY, [...readSessions().filter((s) => !s.isSample), ...samples].sort(byNewest))
}

export function removeSampleData() {
  store(SESSIONS_KEY, readSessions().filter((session) => !session.isSample))
}

export function createPlan(input: NewPlan): PlanDetails {
  const now = new Date().toISOString()
  const plan: PlanDetails = {
    ...input,
    id: crypto.randomUUID(),
    name: input.name ?? `${input.difficulty} ${input.bodyArea} plan`,
    description: `A plan of up to ${input.durationMinutes} minutes for ${input.goal.toLowerCase()}, focused on the ${input.bodyArea.toLowerCase()}.`,
    createdAt: now,
    updatedAt: now,
  }
  store(PLANS_KEY, [plan, ...readPlans()])
  return plan
}

export const listPlans = readPlans

export function getPlan(id: string): PlanDetails | null {
  return readPlans().find((plan) => plan.id === id) ?? null
}

export function renamePlan(id: string, name: string): PlanDetails {
  const plan = getPlan(id)
  if (!plan) throw new Error('Plan not found.')
  const renamed = { ...plan, name, updatedAt: new Date().toISOString() }
  store(PLANS_KEY, readPlans().map((p) => (p.id === id ? renamed : p)))
  return renamed
}

export function deletePlan(id: string) {
  store(PLANS_KEY, readPlans().filter((plan) => plan.id !== id))
}
