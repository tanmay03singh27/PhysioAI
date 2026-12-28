import { randomInt, randomUUID } from 'crypto'
import request from 'supertest'
import { createApp } from '../src/app'
import { pool } from '../src/config/db'

export const app = createApp()

export function db() {
  if (!pool) throw new Error('The test database pool is not configured.')
  return pool
}

/** A different client address per user, so tests do not trip the auth rate limit. */
export function randomIp() {
  return `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`
}

export interface TestUser {
  id: string
  email: string
  token: string
}

export async function createUser(email = `user-${randomUUID()}@example.com`): Promise<TestUser> {
  const response = await request(app)
    .post('/api/auth/register')
    .set('X-Forwarded-For', randomIp())
    .send({ name: 'Test User', email, password: 'correct horse battery', age: 30 })
  if (response.status !== 201) throw new Error(`Register failed: ${response.status} ${response.text}`)
  return { id: response.body.user.id, email, token: response.body.token }
}

/** Shorthand for authenticated requests. */
export function as(user: TestUser) {
  const auth = `Bearer ${user.token}`
  return {
    get: (url: string) => request(app).get(url).set('Authorization', auth),
    post: (url: string, body: object = {}) => request(app).post(url).set('Authorization', auth).send(body),
    put: (url: string, body: object = {}) => request(app).put(url).set('Authorization', auth).send(body),
    delete: (url: string) => request(app).delete(url).set('Authorization', auth),
  }
}

export interface TestRep {
  setNumber: number
  repNumber: number
  formScore: number
  violations: string[]
}

export function buildReps(sets: number, repsPerSet: number, formScore = 90): TestRep[] {
  return Array.from({ length: sets }, (_, set) =>
    Array.from({ length: repsPerSet }, (_, rep) => ({
      setNumber: set + 1, repNumber: rep + 1, formScore, violations: [] as string[],
    })),
  ).flat()
}

export function sessionPayload(overrides: Record<string, unknown> = {}) {
  return {
    id: randomUUID(),
    exerciseId: 'knee-extension',
    side: 'left',
    targetReps: 12,
    targetSets: 3,
    reps: buildReps(3, 12),
    durationSeconds: 300,
    completedAt: new Date().toISOString(),
    ...overrides,
  }
}

/** Inserts a session directly so a test can choose the exact completion time. */
export async function insertSession(user: TestUser, completedAt: string, { reps = 2, score = 90 } = {}) {
  const { rows } = await db().query(
    `INSERT INTO exercise_sessions (user_id, exercise_id, exercise_name, average_form_score, duration_seconds, completed_at)
     VALUES ($1, 'knee-extension', 'Knee Extension', $2, 120, $3) RETURNING id`,
    [user.id, score, completedAt],
  )
  for (let rep = 1; rep <= reps; rep += 1) {
    await db().query('INSERT INTO rep_records (session_id, rep_number, form_score) VALUES ($1, $2, $3)', [rows[0].id, rep, score])
  }
  return rows[0].id as string
}
