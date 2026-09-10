import api, { DEMO_MODE } from './api'

export interface ProgressSummary {
  totalSessions: number
  totalExerciseMinutes: number
  averageFormScore: number
  currentStreakDays: number
  recentSessions: Array<{
    id: string
    exerciseName: string
    formScore: number
    durationMinutes: number
    completedAt: string
  }>
  weeklyProgress: Array<{ day: string; formScore: number; reps: number }>
  recommended: string[]
}

const emptyProgress: ProgressSummary = {
  totalSessions: 0,
  totalExerciseMinutes: 0,
  averageFormScore: 0,
  currentStreakDays: 0,
  recentSessions: [],
  weeklyProgress: Array.from({ length: 7 }, (_, index) => ({
    day: new Date(Date.now() - (6 - index) * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { weekday: 'short' }),
    formScore: 0,
    reps: 0,
  })),
  recommended: [],
}

export async function fetchProgress(): Promise<ProgressSummary> {
  if (DEMO_MODE) {
    return emptyProgress
  }
  if (import.meta.env.DEV) console.debug('[Dashboard] GET /api/progress')
  try {
    const { data } = await api.get<ProgressSummary>('/progress')
    if (import.meta.env.DEV) console.debug('[Dashboard] GET /api/progress response', data)
    return data
  } catch (error) {
    console.error('[Dashboard] GET /api/progress failed.', error)
    throw error
  }
}
