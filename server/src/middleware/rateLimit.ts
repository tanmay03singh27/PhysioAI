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

// Counts live in this process's memory. Running several API instances would need
// a shared store such as Redis.
export function rateLimit({ windowMs, max, message }: RateLimitOptions): RequestHandler {
  const buckets = new Map<string, Bucket>()

  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown'
    const now = Date.now()
    // Forget expired clients, so the map cannot grow forever.
    if (buckets.size > 1000) {
      for (const [ip, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(ip)
    }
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
