import { Request, Response } from 'express'
import { z } from 'zod'
import { pool, isDbConfigured } from '../config/db'

const exerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  bodyArea: z.string().min(1),
  difficulty: z.string().min(1),
  description: z.string().optional(),
  targetReps: z.number().int().nonnegative(),
  targetSets: z.number().int().nonnegative(),
  estimatedDurationMin: z.number().int().nonnegative(),
})

export async function listExercises(req: Request, res: Response) {
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database is not configured. The frontend exercise library works from its bundled catalog regardless.' })
  }
  const result = await pool.query('SELECT id, name, body_area, difficulty, target_reps, target_sets, estimated_duration_min FROM exercises ORDER BY name')
  res.json(result.rows)
}

export async function getExercise(req: Request, res: Response) {
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database is not configured.' })
  }
  const { id } = req.params
  const result = await pool.query('SELECT id, name, body_area, difficulty, description, target_reps, target_sets, estimated_duration_min FROM exercises WHERE id = $1', [id])
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Exercise not found.' })
  }
  res.json(result.rows[0])
}

export async function createExercise(req: Request, res: Response) {
  const parsed = exerciseSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid exercise payload.' })
  }
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database is not configured.' })
  }
  const { id, name, bodyArea, difficulty, description, targetReps, targetSets, estimatedDurationMin } = parsed.data
  const existing = await pool.query('SELECT id FROM exercises WHERE id = $1', [id])
  if (existing.rows.length > 0) {
    return res.status(409).json({ error: 'Exercise already exists.' })
  }
  await pool.query(
    'INSERT INTO exercises (id, name, body_area, difficulty, description, target_reps, target_sets, estimated_duration_min) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
    [id, name, bodyArea, difficulty, description || '', targetReps, targetSets, estimatedDurationMin],
  )
  res.status(201).json({ ok: true })
}

export async function updateExercise(req: Request, res: Response) {
  const parsed = exerciseSchema.partial().safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid exercise payload.' })
  }
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database is not configured.' })
  }
  const { id } = req.params
  const fields = parsed.data
  if (Object.keys(fields).length === 0) {
    return res.status(400).json({ error: 'No update fields provided.' })
  }
  const assignments = Object.entries(fields)
    .map(([key], index) => {
      const column = key === 'bodyArea' ? 'body_area' : key === 'targetReps' ? 'target_reps' : key === 'targetSets' ? 'target_sets' : key === 'estimatedDurationMin' ? 'estimated_duration_min' : key
      return `${column} = $${index + 2}`
    })
    .join(', ')
  const values = Object.values(fields)
  await pool.query(`UPDATE exercises SET ${assignments} WHERE id = $1`, [id, ...values])
  res.json({ ok: true })
}

export async function deleteExercise(req: Request, res: Response) {
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database is not configured.' })
  }
  const { id } = req.params
  await pool.query('DELETE FROM exercises WHERE id = $1', [id])
  res.json({ ok: true })
}
