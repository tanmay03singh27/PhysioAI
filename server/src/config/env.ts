import dotenv from 'dotenv'
import path from 'path'

// src/config (dev, via tsx) and dist/config (production) are equally deep, so
// this finds the repository's root .env in both. Real environment variables win.
dotenv.config({ path: path.resolve(__dirname, '../../../.env') })
dotenv.config() // also allow a server/.env override

const PLACEHOLDER_SECRETS = ['dev_insecure_secret_change_me', 'replace_this_with_a_long_random_secret']

function integer(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return value && Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback
}

const nodeEnv = process.env.NODE_ENV || 'development'

export const env = {
  port: integer(process.env.PORT, 4000),
  nodeEnv,
  /** Comma-separated list of origins allowed to call the API from a browser. */
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((origin) => origin.trim().replace(/\/$/, '')),
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || PLACEHOLDER_SECRETS[0],
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  bcryptRounds: integer(process.env.BCRYPT_ROUNDS, 12),
  /**
   * How many proxies of the hosting provider sit in front of this server. It is
   * a number, never "trust everything": otherwise clients could invent an
   * address in X-Forwarded-For and dodge the rate limiter.
   */
  trustProxyHops: integer(process.env.TRUST_PROXY_HOPS, nodeEnv === 'production' ? 1 : 0),
  aiApiKey: process.env.AI_API_KEY || '',
  aiModel: process.env.AI_MODEL || 'gpt-6-luna',
  aiTimeoutMs: integer(process.env.AI_TIMEOUT_MS, 15_000),
}

if (env.nodeEnv !== 'development' && (PLACEHOLDER_SECRETS.includes(env.jwtSecret) || env.jwtSecret.length < 32)) {
  // Fail closed rather than silently issuing tokens with a known or guessable secret.
  throw new Error('JWT_SECRET must be set to a random value of at least 32 characters outside development.')
}
