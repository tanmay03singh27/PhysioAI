import { Request, Response } from 'express'
import { getPool } from '../config/db'

// Read-only on purpose. The catalogue is shared by every user and is changed
// through database/seed.sql, which is reviewed and versioned like code.

const EXERCISE_COLUMNS = 'id, name, body_area, difficulty, description, target_reps, target_sets, estimated_duration_min'

export async function listExercises(_req: Request, res: Response) {
  const { rows } = await getPool().query(`SELECT ${EXERCISE_COLUMNS} FROM exercises ORDER BY name`)
  res.json(rows)
}

export async function getExercise(req: Request, res: Response) {
  const { rows: [exercise] } = await getPool().query(`SELECT ${EXERCISE_COLUMNS} FROM exercises WHERE id = $1`, [req.params.id])
  if (!exercise) return res.status(404).json({ error: 'Exercise not found.' })
  res.json(exercise)
}
