import { Request, Response } from 'express'
import { z } from 'zod'
import { pool, isDbConfigured } from '../config/db'
import { hashPassword, verifyPassword } from '../utils/hash'
import { signToken } from '../utils/jwt'
import type { AuthedRequest } from '../middleware/auth'

const registerSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('A valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  age: z.number().int().positive('Age must be a positive number').max(120),
  notes: z.string().max(500).optional(),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

export async function register(req: Request, res: Response) {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid input.' })
  }
  const { name, email, password, age, notes } = parsed.data

  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database is not configured. Set DATABASE_URL to enable accounts.' })
  }

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email])
  if (existing.rows.length > 0) {
    return res.status(409).json({ error: 'An account with that email already exists.' })
  }

  const passwordHash = await hashPassword(password)
  const result = await pool.query(
    'INSERT INTO users (name, email, password_hash, age, notes) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, age, notes',
    [name, email, passwordHash, age, notes || null],
  )
  const user = result.rows[0]
  const token = signToken({ userId: user.id, email: user.email })
  res.status(201).json({ token, user })
}

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Email and password are required.' })
  }
  const { email, password } = parsed.data

  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database is not configured.' })
  }

  const result = await pool.query('SELECT id, name, email, age, notes, password_hash FROM users WHERE email = $1', [email])
  const row = result.rows[0]
  if (!row) return res.status(401).json({ error: 'Invalid email or password.' })

  const valid = await verifyPassword(password, row.password_hash)
  if (!valid) return res.status(401).json({ error: 'Invalid email or password.' })

  const token = signToken({ userId: row.id, email: row.email })
  res.json({ token, user: { id: row.id, name: row.name, email: row.email, age: row.age, notes: row.notes } })
}

export async function me(req: AuthedRequest, res: Response) {
  if (!req.userId || !req.userEmail) {
    return res.status(401).json({ error: 'Authentication required.' })
  }
  if (!isDbConfigured() || !pool) {
    return res.status(503).json({ error: 'Database is not configured.' })
  }

  const result = await pool.query('SELECT id, name, email, age, notes FROM users WHERE id = $1', [req.userId])
  const row = result.rows[0]
  if (!row) return res.status(404).json({ error: 'User not found.' })
  res.json({ user: row })
}

export async function logout(_req: Request, res: Response) {
  res.json({ ok: true })
}
