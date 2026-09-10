import { NextFunction, Request, Response } from 'express'
import { verifyToken } from '../utils/jwt'

export interface AuthedRequest extends Request {
  userId?: string
  userEmail?: string
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    console.warn('[Auth] Rejected unauthenticated request.', { method: req.method, path: req.path })
    return res.status(401).json({ error: 'Authentication required.' })
  }
  const token = header.slice('Bearer '.length)
  try {
    const payload = verifyToken(token)
    req.userId = payload.userId
    req.userEmail = payload.email
    next()
  } catch {
    console.warn('[Auth] Rejected invalid or expired token.', { method: req.method, path: req.path })
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' })
  }
}
