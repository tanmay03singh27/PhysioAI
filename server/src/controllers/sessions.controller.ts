import { Response } from 'express'
import { z } from 'zod'
import { getPool } from '../config/db'
import type { AuthedRequest } from '../middleware/auth'
import { findRepSequenceError } from '../utils/repSequence'

const repSchema = z.object({
  setNumber: z.number().int().positive(),
  repNumber: z.number().int().positive(),
  formScore: z.number().min(0).max(100),
  violations: z.array(z.string().max(200)).max(20).default([]),
})

const sessionSchema = z.object({
  /** Chosen by the client, so sending the same session again after a timeout cannot store it twice. */
  id: z.string().uuid(),
  exerciseId: z.string().max(100),
  side: z.enum(['left', 'right']).nullable().default(null),
  targetReps: z.number().int().positive(),
  targetSets: z.number().int().positive(),
  reps: z.array(repSchema).min(1, 'A session needs at least one completed rep.').max(1000),
  durationSeconds: z.number().int().nonnegative().max(4 * 60 * 60),
  completedAt: z.string().datetime({ offset: true }),
})

const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
})

export async function createSession(req: AuthedRequest, res: Response) {
  const parsed = sessionSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid session payload.', details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) })
  }
  const session = parsed.data

  const client = await getPool().connect()
  try {
    // The catalogue, not the client, decides an exercise's name and targets.
    const { rows: [exercise] } = await client.query(
      'SELECT name, target_reps, target_sets FROM exercises WHERE id = $1',
      [session.exerciseId],
    )
    if (!exercise) return res.status(400).json({ error: 'Unknown exercise.' })
    if (exercise.target_reps !== session.targetReps || exercise.target_sets !== session.targetSets) {
      return res.status(400).json({ error: 'Exercise target does not match the catalogue.' })
    }
    const sequenceError = findRepSequenceError(session.reps, session.targetReps, session.targetSets)
    if (sequenceError) return res.status(400).json({ error: sequenceError })

    const averageFormScore = session.reps.reduce((sum, rep) => sum + rep.formScore, 0) / session.reps.length

    await client.query('BEGIN')
    const inserted = await client.query(
      `INSERT INTO exercise_sessions
         (id, user_id, exercise_id, exercise_name, side, target_reps, target_sets, average_form_score, duration_seconds, completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, LEAST($10::timestamptz, now()))
       ON CONFLICT (id) DO NOTHING`,
      [
        session.id, req.userId, session.exerciseId, exercise.name, session.side, session.targetReps,
        session.targetSets, averageFormScore, session.durationSeconds, session.completedAt,
      ],
    )
    if (inserted.rowCount === 0) {
      await client.query('ROLLBACK')
      const { rows: [existing] } = await client.query('SELECT user_id FROM exercise_sessions WHERE id = $1', [session.id])
      return existing?.user_id === req.userId
        ? res.status(200).json({ ok: true, sessionId: session.id })
        : res.status(409).json({ error: 'That session id is already in use.' })
    }
    await client.query(
      `INSERT INTO rep_records (session_id, set_number, rep_number, form_score, violations)
       SELECT $1, "setNumber", "repNumber", "formScore", violations
       FROM jsonb_to_recordset($2::jsonb)
         AS rep("setNumber" int, "repNumber" int, "formScore" numeric, violations jsonb)`,
      [session.id, JSON.stringify(session.reps)],
    )
    await client.query('COMMIT')
    res.status(201).json({ ok: true, sessionId: session.id })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

// Aliases need double quotes: PostgreSQL lower-cases unquoted names.
const SESSION_COLUMNS = `
  s.id, s.exercise_id AS "exerciseId", s.exercise_name AS "exerciseName", s.side,
  s.target_reps AS "targetReps", s.target_sets AS "targetSets",
  s.average_form_score::float AS "averageFormScore",
  s.duration_seconds AS "durationSeconds", s.completed_at AS "completedAt"`

export async function listSessions(req: AuthedRequest, res: Response) {
  const parsed = listSchema.safeParse(req.query)
  if (!parsed.success) return res.status(400).json({ error: 'limit must be 1-50 and offset must be 0 or more.' })
  const { limit, offset } = parsed.data

  // One extra row tells us whether there is another page.
  const { rows } = await getPool().query(
    `SELECT ${SESSION_COLUMNS}, (SELECT COUNT(*)::int FROM rep_records r WHERE r.session_id = s.id) AS "repCount"
     FROM exercise_sessions s
     WHERE s.user_id = $1
     ORDER BY s.completed_at DESC, s.id
     LIMIT $2 OFFSET $3`,
    [req.userId, limit + 1, offset],
  )
  res.json({ sessions: rows.slice(0, limit), hasMore: rows.length > limit })
}

export async function getSession(req: AuthedRequest, res: Response) {
  const { id } = req.params
  const { rows: [session] } = await getPool().query(
    `SELECT ${SESSION_COLUMNS} FROM exercise_sessions s WHERE s.id = $1 AND s.user_id = $2`,
    [id, req.userId],
  )
  // Someone else's session looks exactly like one that does not exist.
  if (!session) return res.status(404).json({ error: 'Session not found.' })

  const { rows: reps } = await getPool().query(
    `SELECT set_number AS "setNumber", rep_number AS "repNumber", form_score::float AS "formScore", violations
     FROM rep_records WHERE session_id = $1 ORDER BY set_number, rep_number`,
    [id],
  )
  res.json({ ...session, repCount: reps.length, reps })
}
