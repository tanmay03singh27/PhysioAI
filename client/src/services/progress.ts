import api, { DEMO_MODE } from './api'
import * as demo from './demoStore'
import { userTimeZone } from '../utils/days'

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
    isSample?: boolean
  }>
  /** formScore is null on days without a session. */
  weeklyProgress: Array<{ date: string; day: string; formScore: number | null; reps: number }>
  recommended: string[]
}

export async function fetchProgress(): Promise<ProgressSummary> {
  if (DEMO_MODE) return demo.getProgress()
  const { data } = await api.get<ProgressSummary>('/progress', { params: { tz: userTimeZone() } })
  return data
}
