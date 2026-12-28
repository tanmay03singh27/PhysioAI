import { Request, Response } from 'express'
import { z } from 'zod'
import { getPool } from '../config/db'
import { hashPassword, verifyPassword } from '../utils/hash'
import { signToken } from '../utils/jwt'
import type { AuthedRequest } from '../middleware/auth'

/** Addresses are stored and compared in lower case, so Jo@x.com and jo@x.com are one account. */
const email = z.string().trim().toLowerCase().email('A valid email is required').max(254)

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email,
  // bcrypt only reads the first 72 bytes, so anything longer would be silently ignored.
  password: z.string().min(8, 'Password must be at least 8 characters')
    .refine((value) => Buffer.byteLength(value) <= 72, 'Password must be at most 72 bytes'),
  age: z.number().int().positive('Age must be a positive number').max(120),
  notes: z.string().max(500).optional(),
})

const loginSchema = z.object({ email, password: z.string().min(1) })

const USER_COLUMNS = 'id, name, email, age, notes'
const UNIQUE_VIOLATION = '23505'

export async function register(req: Request, res: Response) {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' })
  }
  const { name, email, password, age, notes } = parsed.data
  const db = getPool()
  const passwordHash = await hashPassword(password)

  try {
    // The unique index on lower(email) decides, so two simultaneous sign-ups cannot both win.
    const { rows: [user] } = await db.query(
      `INSERT INTO users (name, email, password_hash, age, notes) VALUES ($1, $2, $3, $4, $5) RETURNING ${USER_COLUMNS}`,
      [name, email, passwordHash, age, notes || null],
    )
    res.status(201).json({ token: signToken({ userId: user.id, email: user.email }), user })
  } catch (error) {
    if ((error as { code?: string }).code !== UNIQUE_VIOLATION) throw error
    res.status(409).json({ error: 'An account with that email already exists.' })
  }
}

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Email and password are required.' })
  }
  const { email, password } = parsed.data

  const { rows: [row] } = await getPool().query(
    `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE lower(email) = $1`,
    [email],
  )
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    return res.status(401).json({ error: 'Invalid email or password.' })
  }
  const { password_hash: _hash, ...user } = row
  res.json({ token: signToken({ userId: user.id, email: user.email }), user })
}

export async function me(req: AuthedRequest, res: Response) {
  const { rows: [user] } = await getPool().query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [req.userId])
  // A valid token for a deleted account is no longer a valid login.
  if (!user) return res.status(401).json({ error: 'This account no longer exists.' })
  res.json({ user })
}

export async function logout(_req: Request, res: Response) {
  res.json({ ok: true })
}
