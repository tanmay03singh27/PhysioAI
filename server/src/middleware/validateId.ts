import type { RequestParamHandler } from 'express'
import { z } from 'zod'

const uuid = z.string().uuid()

/** Rejects malformed ids before PostgreSQL throws a cast error (which would be a 500). */
export const validateUuidParam: RequestParamHandler = (_req, res, next, value) => {
  if (!uuid.safeParse(value).success) {
    res.status(400).json({ error: 'That id is not valid.' })
    return
  }
  next()
}
