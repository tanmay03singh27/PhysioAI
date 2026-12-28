import { Response } from 'express'
import { getPool } from '../config/db'
import type { AuthedRequest } from '../middleware/auth'
import { addDays, calculateStreak, dayKey, isValidTimeZone, weekdayLabel } from '../utils/days'

const DAYS_SHOWN = 7

export async function getProgress(req: AuthedRequest, res: Response) {
  const timeZone = typeof req.query.tz === 'string' && req.query.tz ? req.query.tz : 'UTC'
  if (!isValidTimeZone(timeZone)) return res.status(400).json({ error: 'Unknown timezone.' })
  const db = getPool()

  const [sessionsResult, planResult, favouritesResult] = await Promise.all([
    // Raw timestamps, grouped into days below. Grouping with date_trunc would use
    // the database's timezone, which has nothing to do with where the user is.
    db.query(
      `SELECT s.id, s.exercise_name, s.average_form_score::float AS form_score, s.duration_seconds, s.completed_at,
              (SELECT COUNT(*)::int FROM rep_records r WHERE r.session_id = s.id) AS reps
       FROM exercise_sessions s WHERE s.user_id = $1 ORDER BY s.completed_at DESC`,
      [req.userId],
    ),
    db.query('SELECT exercise_ids FROM personalized_plans WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1', [req.userId]),
    db.query(
      `SELECT exercise_id FROM exercise_sessions WHERE user_id = $1
       GROUP BY exercise_id ORDER BY COUNT(*) DESC, MAX(completed_at) DESC LIMIT 3`,
      [req.userId],
    ),
  ])

  const sessions = sessionsResult.rows
  const byDay = new Map<string, { scores: number[]; reps: number }>()
  for (const session of sessions) {
    const key = dayKey(session.completed_at, timeZone)
    const day = byDay.get(key) ?? { scores: [], reps: 0 }
    day.scores.push(session.form_score)
    day.reps += session.reps
    byDay.set(key, day)
  }

  const today = dayKey(new Date(), timeZone)
  const weeklyProgress = Array.from({ length: DAYS_SHOWN }, (_, index) => {
    const key = addDays(today, index - DAYS_SHOWN + 1)
    const day = byDay.get(key)
    // null, not 0: a rest day is a gap in the chart, not a score of zero.
    return { date: key, day: weekdayLabel(key), formScore: day ? Math.round(mean(day.scores)) : null, reps: day?.reps ?? 0 }
  })

  const planned: string[] = planResult.rows[0]?.exercise_ids ?? []
  res.json({
    totalSessions: sessions.length,
    totalExerciseMinutes: Math.floor(sessions.reduce((sum, s) => sum + s.duration_seconds, 0) / 60),
    averageFormScore: Math.round(mean(sessions.map((s) => s.form_score))),
    currentStreakDays: calculateStreak(new Set(byDay.keys()), today),
    recentSessions: sessions.slice(0, 5).map((s) => ({
      id: s.id,
      exerciseName: s.exercise_name,
      formScore: Math.round(s.form_score),
      durationMinutes: Math.ceil(s.duration_seconds / 60),
      completedAt: s.completed_at,
    })),
    weeklyProgress,
    recommended: planned.length ? planned : favouritesResult.rows.map((row) => row.exercise_id),
  })
}

function mean(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
}
