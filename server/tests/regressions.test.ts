import { randomUUID } from 'crypto'
import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { app, as, createUser, insertSession, randomIp } from './helpers'
import { signToken } from '../src/utils/jwt'

/** One test per server bug that was reproduced before being fixed. */

const plan = { bodyArea: 'Knee', difficulty: 'Beginner', durationMinutes: 10, goal: 'Strength' }

describe('bug 1: any user could change the shared catalogue', () => {
  it('does not let a logged-in user create, edit or delete exercises', async () => {
    const user = await createUser()
    const body = { id: 'fake', name: 'Fake', bodyArea: 'Knee', difficulty: 'Beginner', targetReps: 1, targetSets: 1, estimatedDurationMin: 1 }
    expect((await as(user).post('/api/exercises', body)).status).toBe(404)
    expect((await as(user).put('/api/exercises/squat', { name: 'Hacked' })).status).toBe(404)
    expect((await as(user).delete('/api/exercises/neck-posture')).status).toBe(404)
    const { body: list } = await request(app).get('/api/exercises')
    expect(list).toHaveLength(6)
    expect(list.map((e: { name: string }) => e.name)).not.toContain('Hacked')
  })
})

describe('bug 3: unquoted SQL aliases lost camelCase', () => {
  it('returns createdAt and updatedAt when a plan is created', async () => {
    const response = await as(await createUser()).post('/api/plans', plan)
    expect(response.status).toBe(201)
    expect(response.body.plan.createdAt).toEqual(expect.any(String))
    expect(response.body.plan.updatedAt).toEqual(expect.any(String))
  })

  it('returns camelCase keys for one session', async () => {
    const user = await createUser()
    const id = await insertSession(user, new Date().toISOString())
    const { body } = await as(user).get(`/api/sessions/${id}`)
    expect(body).toMatchObject({ exerciseId: 'knee-extension', exerciseName: 'Knee Extension', durationSeconds: 120 })
    expect(body).not.toHaveProperty('exerciseid')
  })
})

describe('bug 4: day grouping and streak', () => {
  afterEach(() => vi.useRealTimers())

  const at = (iso: string) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(iso))
  }

  it('shows a Sunday 10:00 IST session under Sunday', async () => {
    const user = await createUser()
    at('2026-06-07T12:00:00+05:30') // a Sunday
    await insertSession(user, '2026-06-07T10:00:00+05:30', { reps: 5 })
    const { body } = await as(user).get('/api/progress?tz=Asia/Kolkata').set('Authorization', `Bearer ${freshToken(user)}`)
    const active = body.weeklyProgress.filter((d: { reps: number }) => d.reps > 0)
    expect(active).toEqual([expect.objectContaining({ day: 'Sun', reps: 5 })])
  })

  it('shows a Sunday 02:00 IST session (Saturday in UTC) under Sunday', async () => {
    const user = await createUser()
    at('2026-06-07T12:00:00+05:30')
    await insertSession(user, '2026-06-07T02:00:00+05:30', { reps: 4 })
    const { body } = await as(user).get('/api/progress?tz=Asia/Kolkata').set('Authorization', `Bearer ${freshToken(user)}`)
    const active = body.weeklyProgress.filter((d: { reps: number }) => d.reps > 0)
    expect(active).toEqual([expect.objectContaining({ day: 'Sun', reps: 4 })])
  })

  it('keeps the streak when the user has not exercised yet today', async () => {
    const user = await createUser()
    at('2026-06-07T12:00:00Z')
    await insertSession(user, '2026-06-05T12:00:00Z')
    await insertSession(user, '2026-06-06T12:00:00Z')
    const { body } = await as(user).get('/api/progress?tz=UTC').set('Authorization', `Bearer ${freshToken(user)}`)
    expect(body.currentStreakDays).toBe(2)
  })
})

describe('bug 5: ids and emails', () => {
  it.each(['/api/sessions/not-a-uuid', '/api/plans/not-a-uuid'])('answers GET %s with 400, not 500', async (url) => {
    expect((await as(await createUser()).get(url)).status).toBe(400)
  })

  it('treats the same address in a different case as one account', async () => {
    const id = randomUUID()
    await createUser(`casey-${id}@example.com`)
    const credentials = { name: 'Twin', email: `CASEY-${id}@Example.com`, password: 'correct horse battery', age: 30 }
    const again = await request(app).post('/api/auth/register').set('X-Forwarded-For', randomIp()).send(credentials)
    expect(again.status).toBe(409)
    const login = await request(app).post('/api/auth/login').set('X-Forwarded-For', randomIp()).send(credentials)
    expect(login.status).toBe(200)
  })
})

describe('bug 6: rate limiting behind a proxy', () => {
  it('limits each real client separately', async () => {
    const attempt = (ip: string) =>
      request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email: 'nobody@example.com', password: 'x' })
    const [noisy, quiet] = ['203.0.113.7', '203.0.113.8']
    for (let i = 0; i < 20; i += 1) await attempt(noisy)
    expect((await attempt(noisy)).status).toBe(429)
    expect((await attempt(quiet)).status).toBe(401)
  })

  it('ignores an address the client puts in the header itself', async () => {
    const attempt = (fake: string) =>
      request(app).post('/api/auth/login').set('X-Forwarded-For', `${fake}, 203.0.113.9`).send({ email: 'nobody@example.com', password: 'x' })
    for (let i = 0; i < 20; i += 1) await attempt(`198.51.100.${i}`)
    expect((await attempt('198.51.100.99')).status).toBe(429)
  })
})

describe('bug 7: chatbot safety', () => {
  it.each([
    'I have severe pain in my knee',
    'My foot has gone numb after the leg raise',
    'There is a sudden weakness in my arm, should I continue?',
  ])('tells the user to stop and seek care: "%s"', async (message) => {
    const { body } = await as(await createUser()).post('/api/chat', { message })
    expect(body.reply).toMatch(/stop/i)
    expect(body.reply).toMatch(/seek medical care/i)
  })

  it('answers a catalogue question without an API key', async () => {
    const { body } = await as(await createUser()).post('/api/chat', { message: 'How many reps should I do for squats?' })
    expect(body.reply).toMatch(/3 sets of 10/)
  })
})

/** Signed under the mocked clock, so the token is not "issued in the future". */
function freshToken(user: { id: string; email: string }) {
  return signToken({ userId: user.id, email: user.email })
}
