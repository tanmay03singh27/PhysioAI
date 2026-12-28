import { NextFunction, Request, RequestHandler, Response } from 'express'

export function asyncHandler(handler: RequestHandler): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next)
  }
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` })
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  const status = err.status || 500
  if (status >= 500) console.error('[error]', err)
  const message = status === 500 ? 'Something went wrong on our end. Please try again shortly.' : err.message
  res.status(status).json({ error: message })
}
