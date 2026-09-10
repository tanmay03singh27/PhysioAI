import { RequestHandler } from 'express'

interface RateLimitOptions {
  windowMs: number
  max: number
  message: string
}

interface Bucket {
  count: number
  resetAt: number
}

// This lightweight limiter protects the single-process hackathon server. A
// shared store should replace it before deploying multiple API instances.
export function rateLimit({ windowMs, max, message }: RateLimitOptions): RequestHandler {
  const buckets = new Map<string, Bucket>()

  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown'
    const now = Date.now()
    const current = buckets.get(key)
    const bucket = !current || current.resetAt <= now
      ? { count: 0, resetAt: now + windowMs }
      : current

    bucket.count += 1
    buckets.set(key, bucket)

    if (bucket.count > max) {
      res.setHeader('Retry-After', Math.ceil((bucket.resetAt - now) / 1000))
      return res.status(429).json({ error: message })
    }

    next()
  }
}