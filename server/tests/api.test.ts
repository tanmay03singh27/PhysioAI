import { randomUUID } from 'crypto'
import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { env } from '../src/config/env'
import { addDays, calculateStreak, dayKey } from '../src/utils/days'
import { app, as, buildReps, createUser, db, insertSession, randomIp, sessionPayload } from './helpers'

const plan = { bodyArea: 'Shoulder', difficulty: 'Beginner', durationMinutes: 15, goal: 'Mobility' }

describe('auth', () => {
  const register = (body: object) => request(app).post('/api/auth/register').set('X-Forwarded-For', randomIp()).send(body)
  const login = (email: string, password: string) => request(app).post('/api/auth/login').set('X-Forwarded-For', randomIp()).send({ email, password })
  const valid = () => ({ name: 'Ana', email: `${randomUUID()}@example.com`, password: 'long enough', age: 40 })

  it('registers, logs in and returns the current user, never the password hash', async () => {
    const body = valid()
    const registered = await register(body)
    expect(registered.status).toBe(201)
    const loggedIn = await login(body.email, body.password)
    expect(loggedIn.body.user).toEqual({ id: registered.body.user.id, name: 'Ana', email: body.email, age: 40, notes: null })
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${loggedIn.body.token}`)
    expect(me.body.user.email).toBe(body.email)
    const { rows } = await db().query('SELECT password_hash FROM users WHERE id = $1', [registered.body.user.id])
    expect(rows[0].password_hash).toMatch(/^\$2/)
  })

  it.each([
    ['a short password', { password: 'short' }],
    ['a password bcrypt would cut off', { password: 'x'.repeat(73) }],
    ['a bad email', { email: 'nope' }],
    ['no name', { name: '  ' }],
  ])('rejects %s', async (_name, change) => {
    expect((await register({ ...valid(), ...change })).status).toBe(400)
  })

  it('gives the same answer for a wrong password and an unknown address', async () => {
    const body = valid()
    await register(body)
    const [wrong, unknown] = [await login(body.email, 'wrong password'), await login('ghost@example.com', 'wrong password')]
    expect([wrong.status, unknown.status]).toEqual([401, 401])
    expect(wrong.body).toEqual(unknown.body)
  })

  it('lets only one of two simultaneous sign-ups win', async () => {
    const body = valid()
    const statuses = (await Promise.all([register(body), register(body)])).map((r) => r.status).sort()
    expect(statuses).toEqual([201, 409])
  })

  it.each(['/api/sessions', '/api/plans', '/api/progress', '/api/auth/me'])('requires a valid token for %s', async (url) => {
    expect((await request(app).get(url)).status).toBe(401)
    expect((await request(app).get(url).set('Authorization', 'Bearer forged')).status).toBe(401)
  })
})

describe('sessions', () => {
  it('stores sets and reps and returns them in order', async () => {
    const user = await createUser()
    const payload = sessionPayload({ side: 'right' })
    payload.reps[13].violations = ['Extend your knee further.']
    payload.reps[13].formScore = 71
    expect((await as(user).post('/api/sessions', payload)).status).toBe(201)

    const { body } = await as(user).get(`/api/sessions/${payload.id}`)
    expect(body).toMatchObject({ exerciseName: 'Knee Extension', side: 'right', targetReps: 12, targetSets: 3, repCount: 36, durationSeconds: 300 })
    expect(body.reps).toEqual(payload.reps)
    expect(body.averageFormScore).toBeCloseTo((35 * 90 + 71) / 36, 1)
  })

  it('accepts a session that was ended early', async () => {
    const reps = buildReps(2, 12).slice(0, 15)
    expect((await as(await createUser()).post('/api/sessions', sessionPayload({ reps }))).status).toBe(201)
  })

  it('stores a retried session only once', async () => {
    const user = await createUser()
    const payload = sessionPayload()
    expect((await as(user).post('/api/sessions', payload)).status).toBe(201)
    expect((await as(user).post('/api/sessions', payload)).status).toBe(200)
    const { body } = await as(user).get('/api/sessions')
    expect(body.sessions).toHaveLength(1)
    expect(body.sessions[0].repCount).toBe(36)
  })

  it.each([
    ['no reps', { reps: [] }],
    ['a skipped rep', { reps: buildReps(1, 12).filter((r) => r.repNumber !== 3) }],
    ['a new set before the last one was finished', { reps: [...buildReps(1, 5), { setNumber: 2, repNumber: 1, formScore: 90, violations: [] }] }],
    ['too many sets', { reps: buildReps(4, 12) }],
    ['targets that differ from the catalogue', { targetReps: 5, reps: buildReps(3, 5) }],
    ['the wrong number of sets', { targetSets: 9 }],
    ['an unknown exercise', { exerciseId: 'backflip' }],
    ['an impossible score', { reps: [{ setNumber: 1, repNumber: 1, formScore: 101, violations: [] }] }],
  ])('rejects %s and stores nothing', async (_name, change) => {
    const user = await createUser()
    expect((await as(user).post('/api/sessions', sessionPayload(change))).status).toBe(400)
    expect((await as(user).get('/api/sessions')).body.sessions).toEqual([])
  })

  it('does not accept a completion time in the future', async () => {
    const user = await createUser()
    const payload = sessionPayload({ completedAt: '2999-01-01T00:00:00Z' })
    await as(user).post('/api/sessions', payload)
    const { body } = await as(user).get(`/api/sessions/${payload.id}`)
    expect(new Date(body.completedAt).getFullYear()).toBeLessThan(2999)
  })

  it('pages through history, newest first', async () => {
    const user = await createUser()
    for (let day = 1; day <= 5; day += 1) await insertSession(user, `2026-01-0${day}T10:00:00Z`)
    const first = (await as(user).get('/api/sessions?limit=3')).body
    const second = (await as(user).get('/api/sessions?limit=3&offset=3')).body
    expect([first.hasMore, second.hasMore]).toEqual([true, false])
    const dates = [...first.sessions, ...second.sessions].map((s: { completedAt: string }) => s.completedAt.slice(0, 10))
    expect(dates).toEqual(['2026-01-05', '2026-01-04', '2026-01-03', '2026-01-02', '2026-01-01'])
    expect((await as(user).get('/api/sessions?limit=9999')).status).toBe(400)
  })
})

describe('plans', () => {
  it('creates, lists, opens, renames and deletes', async () => {
    const user = as(await createUser())
    const { id, exerciseIds } = (await user.post('/api/plans', plan)).body.plan
    expect(exerciseIds.sort()).toEqual(['arm-curl', 'shoulder-raise'])
    expect((await user.get('/api/plans')).body.map((p: { id: string }) => p.id)).toEqual([id])
    const renamed = await user.put(`/api/plans/${id}`, { name: 'Morning' })
    expect(renamed.body.plan).toMatchObject({ name: 'Morning', goal: 'Mobility', exerciseIds })
    expect((await user.get(`/api/plans/${id}`)).body.plan.name).toBe('Morning')
    expect((await user.delete(`/api/plans/${id}`)).status).toBe(200)
    expect((await user.get(`/api/plans/${id}`)).status).toBe(404)
    expect((await user.delete(`/api/plans/${id}`)).status).toBe(404)
  })

  it('refuses plans without real exercises', async () => {
    const user = as(await createUser())
    expect((await user.post('/api/plans', { ...plan, bodyArea: 'Ankle' })).status).toBe(400)
    expect((await user.post('/api/plans', { ...plan, exerciseIds: ['backflip'] })).status).toBe(400)
  })
})

describe('one user cannot reach another user\'s data', () => {
  it('hides sessions, plans and progress', async () => {
    const [ana, ben] = [await createUser(), await createUser()]
    const payload = sessionPayload()
    await as(ana).post('/api/sessions', payload)
    const planId = (await as(ana).post('/api/plans', plan)).body.plan.id

    expect((await as(ben).get(`/api/sessions/${payload.id}`)).status).toBe(404)
    expect((await as(ben).get('/api/sessions')).body.sessions).toEqual([])
    expect((await as(ben).get(`/api/plans/${planId}`)).status).toBe(404)
    expect((await as(ben).get('/api/plans')).body).toEqual([])
    expect((await as(ben).put(`/api/plans/${planId}`, { name: 'Mine now' })).status).toBe(404)
    expect((await as(ben).delete(`/api/plans/${planId}`)).status).toBe(404)
    expect((await as(ben).get('/api/progress')).body).toMatchObject({ totalSessions: 0, recommended: [] })
    expect((await as(ben).post('/api/sessions', payload)).status).toBe(409)

    expect((await as(ana).get(`/api/plans/${planId}`)).body.plan.name).toBe('Beginner Shoulder plan')
    expect((await as(ana).get('/api/sessions')).body.sessions).toHaveLength(1)
  })
})

describe('progress', () => {
  it('adds up sessions and recommends the latest plan', async () => {
    const user = await createUser()
    await insertSession(user, new Date().toISOString(), { reps: 3, score: 80 })
    await insertSession(user, new Date().toISOString(), { reps: 5, score: 91 })
    const before = (await as(user).get('/api/progress?tz=UTC')).body
    expect(before).toMatchObject({ totalSessions: 2, totalExerciseMinutes: 4, averageFormScore: 86, currentStreakDays: 1, recommended: ['knee-extension'] })
    expect(before.weeklyProgress).toHaveLength(7)
    expect(before.weeklyProgress[6]).toMatchObject({ reps: 8, formScore: 86 })
    expect(before.weeklyProgress[0].formScore).toBeNull()
    await as(user).post('/api/plans', plan)
    expect((await as(user).get('/api/progress')).body.recommended.sort()).toEqual(['arm-curl', 'shoulder-raise'])
  })

  it('rejects an unknown timezone', async () => {
    expect((await as(await createUser()).get('/api/progress?tz=Mars/Base')).status).toBe(400)
  })
})

describe('calendar days', () => {
  it('uses the given timezone, including the old name browsers report for India', () => {
    const lateSaturdayUtc = new Date('2026-06-06T20:30:00Z')
    expect(dayKey(lateSaturdayUtc, 'UTC')).toBe('2026-06-06')
    expect(dayKey(lateSaturdayUtc, 'Asia/Kolkata')).toBe('2026-06-07')
    expect(dayKey(lateSaturdayUtc, 'Asia/Calcutta')).toBe('2026-06-07')
  })
  it('steps over months and daylight saving changes', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
  })
  it('breaks the streak only after a full missed day', () => {
    const days = new Set(['2026-06-05', '2026-06-06'])
    expect(calculateStreak(days, '2026-06-06')).toBe(2)
    expect(calculateStreak(days, '2026-06-07')).toBe(2)
    expect(calculateStreak(days, '2026-06-08')).toBe(0)
  })
})

describe('chat with an AI provider', () => {
  afterEach(() => {
    env.aiApiKey = ''
    vi.unstubAllGlobals()
  })
  const stubProvider = (implementation: () => Promise<Response>) => {
    env.aiApiKey = 'test-key'
    const provider = vi.fn((_url: string, _init: RequestInit) => implementation())
    vi.stubGlobal('fetch', provider)
    return provider
  }
  const reply = (content: string) => async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }))

  it('sends the configured model, the catalogue and recent history', async () => {
    const provider = stubProvider(reply('Keep it slow.'))
    const history = Array.from({ length: 14 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: `turn ${i}` }))
    const { body } = await as(await createUser()).post('/api/chat', { message: 'And how slowly?', history })
    expect(body.reply).toBe('Keep it slow.')
    const sent = JSON.parse(provider.mock.calls[0][1].body as string)
    expect(sent.model).toBe(env.aiModel)
    expect(sent.messages).toHaveLength(12) // system + last 10 + question
    expect(sent.messages[0].content).toContain('Knee Extension')
    expect(sent.messages[1].content).toBe('turn 4')
    expect(sent.messages[11]).toEqual({ role: 'user', content: 'And how slowly?' })
  })

  it('never asks the model about red flags', async () => {
    const provider = stubProvider(reply('Walk it off.'))
    const { body } = await as(await createUser()).post('/api/chat', { message: 'severe pain in my hip' })
    expect(body.reply).toMatch(/seek medical care/)
    expect(provider).not.toHaveBeenCalled()
  })

  it('reports a timeout and a provider error without leaking details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = as(await createUser())
    stubProvider(async () => { throw new DOMException('timed out', 'TimeoutError') })
    expect((await user.post('/api/chat', { message: 'hello' })).status).toBe(504)
    stubProvider(async () => new Response('secret detail', { status: 401 }))
    const failed = await user.post('/api/chat', { message: 'hello' })
    expect(failed.status).toBe(502)
    expect(JSON.stringify(failed.body)).not.toContain('secret detail')
  })
})
