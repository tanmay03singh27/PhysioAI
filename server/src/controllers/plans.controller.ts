import { Response } from 'express'
import { z } from 'zod'
import { getPool } from '../config/db'
import type { AuthedRequest } from '../middleware/auth'

const name = z.string().trim().min(1).max(100)
const description = z.string().trim().max(500)
const exerciseIds = z.array(z.string().max(100)).min(1).max(20)

const planSchema = z.object({
  bodyArea: z.string().min(1).max(50),
  difficulty: z.string().min(1).max(50),
  durationMinutes: z.number().int().positive().max(240),
  goal: z.string().min(1).max(100),
  exerciseIds: exerciseIds.optional(),
  name: name.optional(),
  description: description.optional(),
})

const updatePlanSchema = z.object({
  name: name.optional(),
  description: description.optional(),
  exerciseIds: exerciseIds.optional(),
})

const PLAN_COLUMNS = `
  id, name, description, body_area AS "bodyArea", difficulty, duration_minutes AS "durationMinutes",
  goal, exercise_ids AS "exerciseIds", created_at AS "createdAt", updated_at AS "updatedAt"`

async function allExercisesExist(ids: string[]): Promise<boolean> {
  const { rows } = await getPool().query('SELECT COUNT(*)::int AS found FROM exercises WHERE id = ANY($1)', [ids])
  return rows[0].found === new Set(ids).size
}

export async function createPlan(req: AuthedRequest, res: Response) {
  const parsed = planSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid plan request.' })
  const plan = parsed.data
  const db = getPool()

  let selected = plan.exerciseIds
  if (!selected) {
    const { rows } = await db.query(
      'SELECT id FROM exercises WHERE body_area = $1 AND difficulty = $2 ORDER BY name LIMIT 3',
      [plan.bodyArea, plan.difficulty],
    )
    selected = rows.map((row) => row.id as string)
  }
  if (selected.length === 0 || !(await allExercisesExist(selected))) {
    return res.status(400).json({ error: 'The catalogue has no matching exercises for this plan.' })
  }

  const { rows: [created] } = await db.query(
    `INSERT INTO personalized_plans (user_id, name, description, body_area, difficulty, duration_minutes, goal, exercise_ids)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${PLAN_COLUMNS}`,
    [
      req.userId,
      plan.name ?? `${plan.difficulty} ${plan.bodyArea} plan`,
      plan.description ?? `A plan of up to ${plan.durationMinutes} minutes for ${plan.goal.toLowerCase()}, focused on the ${plan.bodyArea.toLowerCase()}.`,
      plan.bodyArea, plan.difficulty, plan.durationMinutes, plan.goal, selected,
    ],
  )
  res.status(201).json({ plan: created })
}

export async function listPlans(req: AuthedRequest, res: Response) {
  const { rows } = await getPool().query(
    `SELECT ${PLAN_COLUMNS} FROM personalized_plans WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
    [req.userId],
  )
  res.json(rows)
}

export async function getPlan(req: AuthedRequest, res: Response) {
  const { rows: [plan] } = await getPool().query(
    `SELECT ${PLAN_COLUMNS} FROM personalized_plans WHERE id = $1 AND user_id = $2`,
    [req.params.id, req.userId],
  )
  if (!plan) return res.status(404).json({ error: 'Plan not found.' })
  res.json({ plan })
}

export async function updatePlan(req: AuthedRequest, res: Response) {
  const parsed = updatePlanSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid plan update payload.' })
  const changes = parsed.data
  if (Object.keys(changes).length === 0) return res.status(400).json({ error: 'No update fields provided.' })
  if (changes.exerciseIds && !(await allExercisesExist(changes.exerciseIds))) {
    return res.status(400).json({ error: 'Unknown exercise.' })
  }

  // COALESCE keeps the stored value for every field that was not sent.
  const { rows: [plan] } = await getPool().query(
    `UPDATE personalized_plans
     SET name = COALESCE($3, name), description = COALESCE($4, description),
         exercise_ids = COALESCE($5, exercise_ids), updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING ${PLAN_COLUMNS}`,
    [req.params.id, req.userId, changes.name ?? null, changes.description ?? null, changes.exerciseIds ?? null],
  )
  if (!plan) return res.status(404).json({ error: 'Plan not found.' })
  res.json({ plan })
}

export async function deletePlan(req: AuthedRequest, res: Response) {
  const { rowCount } = await getPool().query('DELETE FROM personalized_plans WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
  if (!rowCount) return res.status(404).json({ error: 'Plan not found.' })
  res.json({ ok: true })
}
