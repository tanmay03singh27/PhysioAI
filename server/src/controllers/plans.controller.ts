import { Response } from 'express'
import { z } from 'zod'
import type { AuthedRequest } from '../middleware/auth'
import { pool, isDbConfigured } from '../config/db'

const planSchema = z.object({
  bodyArea: z.string().min(1),
  difficulty: z.string().min(1),
  durationMinutes: z.number().int().positive(),
  goal: z.string().min(1),
  exerciseIds: z.array(z.string()).optional(),
  name: z.string().min(1).optional(),
  description: z.string().optional(),
})

const updatePlanSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  exerciseIds: z.array(z.string()).optional(),
})

export async function createPlan(req: AuthedRequest, res: Response) {
  const parsed = planSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid plan request.' })
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database not configured — the frontend can still generate a plan from its local catalog.' })
  }

  const { bodyArea, difficulty, durationMinutes, goal, exerciseIds, name, description } = parsed.data
  const planName = name || `${difficulty} ${bodyArea} plan`
  const planDescription = description || `A ${durationMinutes}-minute plan for ${goal.toLowerCase()} focused on ${bodyArea.toLowerCase()}.`

  const result = await pool.query(
    `SELECT id FROM exercises WHERE body_area = $1 AND difficulty = $2 ORDER BY name LIMIT 3`,
    [bodyArea, difficulty],
  )
  const selectedExerciseIds = exerciseIds?.length ? exerciseIds : result.rows.map((row) => row.id)

  const insertResult = await pool.query(
    `INSERT INTO personalized_plans (user_id, name, description, body_area, difficulty, duration_minutes, goal, exercise_ids)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, created_at AS createdAt, updated_at AS updatedAt`,
    [req.userId, planName, planDescription, bodyArea, difficulty, durationMinutes, goal, selectedExerciseIds],
  )

  res.status(201).json({
    plan: {
      id: insertResult.rows[0].id,
      name: planName,
      description: planDescription,
      bodyArea,
      difficulty,
      durationMinutes,
      goal,
      exerciseIds: selectedExerciseIds,
      createdAt: insertResult.rows[0].createdAt,
      updatedAt: insertResult.rows[0].updatedAt,
    },
    disclaimer: 'This plan is exercise guidance, not a medical diagnosis.',
  })
}

export async function listPlans(req: AuthedRequest, res: Response) {
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database not configured.' })
  }

  const result = await pool.query(
    `SELECT id, name, description, body_area AS "bodyArea", difficulty, duration_minutes AS "durationMinutes",
            goal, exercise_ids AS "exerciseIds", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM personalized_plans WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [req.userId],
  )
  res.json(result.rows)
}

export async function getPlan(req: AuthedRequest, res: Response) {
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database not configured.' })
  }
  const { id } = req.params
  const result = await pool.query(
    `SELECT id, name, description, body_area AS "bodyArea", difficulty, duration_minutes AS "durationMinutes",
            goal, exercise_ids AS "exerciseIds", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM personalized_plans WHERE id = $1 AND user_id = $2`,
    [id, req.userId],
  )
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Plan not found.' })
  }
  res.json({ plan: result.rows[0] })
}

export async function updatePlan(req: AuthedRequest, res: Response) {
  const parsed = updatePlanSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid plan update payload.' })
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database not configured.' })
  }
  const { id } = req.params
  const fields = parsed.data
  if (Object.keys(fields).length === 0) return res.status(400).json({ error: 'No update fields provided.' })

  const updates = []
  const values: unknown[] = [id, req.userId]
  let index = 3

  if (fields.name) {
    updates.push(`name = $${index}`)
    values.push(fields.name)
    index += 1
  }
  if (fields.description) {
    updates.push(`description = $${index}`)
    values.push(fields.description)
    index += 1
  }
  if (fields.exerciseIds) {
    updates.push(`exercise_ids = $${index}`)
    values.push(fields.exerciseIds)
    index += 1
  }

  if (updates.length > 0) {
    await pool.query(
      `UPDATE personalized_plans SET ${updates.join(', ')}, updated_at = now() WHERE id = $1 AND user_id = $2`,
      values,
    )
  }

  res.json({ ok: true })
}

export async function deletePlan(req: AuthedRequest, res: Response) {
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database not configured.' })
  }
  const { id } = req.params
  await pool.query('DELETE FROM personalized_plans WHERE id = $1 AND user_id = $2', [id, req.userId])
  res.json({ ok: true })
}
