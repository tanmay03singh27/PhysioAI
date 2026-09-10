import { Response } from 'express'
import { pool, isDbConfigured } from '../config/db'
import type { AuthedRequest } from '../middleware/auth'

function calculateStreak(days: string[]) {
  const uniqueDays = Array.from(new Set(days)).sort((a, b) => b.localeCompare(a))
  let streak = 0
  let current = new Date()
  const today = new Date(current.toISOString().slice(0, 10))

  while (true) {
    const dateKey = current.toISOString().slice(0, 10)
    if (uniqueDays.includes(dateKey)) {
      streak += 1
      current.setDate(current.getDate() - 1)
      continue
    }
    break
  }

  return streak
}

export async function getProgress(req: AuthedRequest, res: Response) {
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database is not configured.' })
  }

  const [totalsResult, datesResult, recentResult, weeklyResult, planResult, historyResult] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS total_sessions,
              COALESCE(SUM(duration_seconds), 0)::int AS total_seconds,
              COALESCE(AVG(average_form_score), 0)::float AS average_form_score
       FROM exercise_sessions WHERE user_id = $1`,
      [req.userId],
    ),
    pool.query(
      `SELECT DISTINCT date_trunc('day', completed_at) AS day
       FROM exercise_sessions WHERE user_id = $1 ORDER BY day DESC`,
      [req.userId],
    ),
    pool.query(
      `SELECT id, exercise_name, average_form_score, duration_seconds, completed_at
       FROM exercise_sessions WHERE user_id = $1 ORDER BY completed_at DESC LIMIT 5`,
      [req.userId],
    ),
    pool.query(
      `SELECT date_trunc('day', s.completed_at) AS day,
              COALESCE(AVG(s.average_form_score), 0)::float AS avg_form_score,
              COUNT(r.*)::int AS reps
       FROM exercise_sessions s
       LEFT JOIN rep_records r ON r.session_id = s.id
       WHERE s.user_id = $1 AND s.completed_at >= now() - INTERVAL '6 days'
       GROUP BY day
       ORDER BY day`,
      [req.userId],
    ),
    pool.query(
      `SELECT exercise_ids
       FROM personalized_plans
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [req.userId],
    ),
    pool.query(
      `SELECT exercise_id, COUNT(*)::int AS completed_count
       FROM exercise_sessions
       WHERE user_id = $1
       GROUP BY exercise_id
       ORDER BY completed_count DESC, MAX(completed_at) DESC
       LIMIT 3`,
      [req.userId],
    ),
  ])

  const totals = totalsResult.rows[0]
  const days = datesResult.rows.map((row) => new Date(row.day).toISOString().slice(0, 10))
  const recent = recentResult.rows
  const weeklyMap = new Map<string, any>()

  weeklyResult.rows.forEach((row) => {
    const day = new Date(row.day).toISOString().slice(0, 10)
    weeklyMap.set(day, row)
  })

  const weeklyProgress = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.now() - (6 - index) * 24 * 60 * 60 * 1000)
    const dayKey = date.toISOString().slice(0, 10)
    const row = weeklyMap.get(dayKey)
    return {
      day: date.toLocaleDateString('en-US', { weekday: 'short' }),
      formScore: row ? Math.round(row.avg_form_score) : 0,
      reps: row ? row.reps : 0,
    }
  })

  let recommended: string[] = []
  if (planResult.rows.length > 0 && Array.isArray(planResult.rows[0].exercise_ids)) {
    recommended = planResult.rows[0].exercise_ids
  } else {
    recommended = historyResult.rows.map((row) => row.exercise_id)
  }

  res.json({
    totalSessions: totals.total_sessions,
    totalExerciseMinutes: Math.floor(totals.total_seconds / 60),
    averageFormScore: Math.round(totals.average_form_score),
    currentStreakDays: calculateStreak(days),
    recentSessions: recent.map((row) => ({
      id: row.id,
      exerciseName: row.exercise_name,
      formScore: Math.round(row.average_form_score),
      durationMinutes: Math.ceil(row.duration_seconds / 60),
      completedAt: row.completed_at,
    })),
    weeklyProgress,
    recommended,
  })
}
