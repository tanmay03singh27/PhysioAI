import * as jwt from 'jsonwebtoken'
import { env } from '../config/env'

export interface JwtPayload {
  userId: string
  email: string
}

export function signToken(payload: JwtPayload): string {
  const secret = env.jwtSecret as jwt.Secret
  const options: jwt.SignOptions = { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  return jwt.sign(payload, secret, options)
}

export function verifyToken(token: string): JwtPayload {
  const secret = env.jwtSecret as jwt.Secret
  return jwt.verify(token, secret) as JwtPayload
}
