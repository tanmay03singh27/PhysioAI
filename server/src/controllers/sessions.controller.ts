import { Response } from 'express'
import { z } from 'zod'
import { pool, isDbConfigured } from '../config/db'
import type { AuthedRequest } from '../middleware/auth'

const repSchema = z.object({
  repNumber: z.number().int().positive(),
  formScore: z.number().min(0).max(100),
  timestampMs: z.number().nonnegative(),
  violations: z.array(z.string().max(200)).max(20).optional().default([]),
})

const sessionSchema = z.object({
  exerciseId: z.string(),
  exerciseName: z.string().min(1),
  reps: z.array(repSchema),
  targetReps: z.number().int().positive(),
  averageFormScore: z.number().min(0).max(100),
  bestFormScore: z.number().min(0).max(100),
  durationSeconds: z.number().int().nonnegative().max(4 * 60 * 60),
  completedAt: z.string().datetime({ offset: true }),
})

export async function createSession(req: AuthedRequest, res: Response) {
  const parsed = sessionSchema.safeParse(req.body)
  if (!parsed.success) {
    console.warn('[Sessions] Rejected invalid completion payload.', { userId: req.userId, issues: parsed.error.issues })
    return res.status(400).json({ error: 'Invalid session payload.' })
  }
  const { exerciseId, reps, targetReps, durationSeconds, completedAt } = parsed.data
  console.info('[Sessions] Completion request received.', { userId: req.userId, exerciseId, reps: reps.length, durationSeconds, completedAt })

  if (!isDbConfigured() || !pool) {
    return res.status(201).json({ ok: true, persisted: false })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // The exercise catalogue is the persisted source of a session's target
    // reps; verify the client payload against it instead of trusting it.
    const exerciseResult = await client.query(
      'SELECT name, target_reps FROM exercises WHERE id = $1',
      [exerciseId],
    )
    if (exerciseResult.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'Unknown exercise.' })
    }
    if (exerciseResult.rows[0].target_reps !== targetReps) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'Exercise target does not match the catalogue.' })
    }

    const repNumbers = reps.map((rep) => rep.repNumber)
    const hasUniqueRepNumbers = new Set(repNumbers).size === repNumbers.length
    const hasSequentialRepNumbers = repNumbers.every((repNumber, index) => repNumber === index + 1)
    if (!hasUniqueRepNumbers || !hasSequentialRepNumbers) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'Rep numbers must be unique and sequential.' })
    }

    const calculatedAverageFormScore = reps.length
      ? Math.round(reps.reduce((sum, rep) => sum + rep.formScore, 0) / reps.length)
      : 0
    const calculatedBestFormScore = reps.length ? Math.max(...reps.map((rep) => rep.formScore)) : 0
    const sessionResult = await client.query(
      `INSERT INTO exercise_sessions (user_id, exercise_id, exercise_name, average_form_score, duration_seconds, completed_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [req.userId, exerciseId, exerciseResult.rows[0].name, calculatedAverageFormScore, durationSeconds, completedAt],
    )
    const sessionId = sessionResult.rows[0].id
    console.info('[Sessions] Inserted exercise session.', { sessionId, userId: req.userId })
    for (const rep of reps) {
      await client.query(
        `INSERT INTO rep_records (session_id, rep_number, form_score, violations) VALUES ($1, $2, $3, $4)`,
        [sessionId, rep.repNumber, rep.formScore, JSON.stringify(rep.violations)],
      )
    }
    await client.query('COMMIT')
    console.info('[Sessions] Completion transaction committed.', { sessionId, repRecords: reps.length })
    res.status(201).json({ ok: true, persisted: true, sessionId })
  } catch (err) {
    console.error('[Sessions] Completion transaction failed.', { userId: req.userId, err })
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

export async function listSessions(req: AuthedRequest, res: Response) {
  if (!isDbConfigured() || !pool) return res.json([])
  const result = await pool.query(
    `SELECT id, exercise_name, average_form_score, duration_seconds, completed_at
     FROM exercise_sessions WHERE user_id = $1 ORDER BY completed_at DESC LIMIT 50`,
    [req.userId],
  )
  res.json(result.rows)
}

export async function getSession(req: AuthedRequest, res: Response) {
  if (!isDbConfigured() || !pool) return res.status(503).json({ error: 'Database is not configured.' })
  const { id } = req.params
  const result = await pool.query(
    `SELECT id, exercise_id AS exerciseId, exercise_name AS exerciseName, average_form_score AS averageFormScore, duration_seconds AS durationSeconds, completed_at AS completedAt
     FROM exercise_sessions WHERE id = $1 AND user_id = $2`,
    [id, req.userId],
  )
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Session not found.' })
  }
  res.json(result.rows[0])
}
