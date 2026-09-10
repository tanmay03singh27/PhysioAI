import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env'
import authRoutes from './routes/auth.routes'
import exercisesRoutes from './routes/exercises.routes'
import sessionsRoutes from './routes/sessions.routes'
import dashboardRoutes from './routes/dashboard.routes'
import plansRoutes from './routes/plans.routes'
import progressRoutes from './routes/progress.routes'
import chatRoutes from './routes/chat.routes'
import { errorHandler, notFoundHandler } from './middleware/errorHandler'
import { isDbConfigured } from './config/db'

export function createApp() {
  const app = express()

  app.use(helmet())
  app.use(cors({ origin: env.clientOrigin, credentials: true }))
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', databaseConfigured: isDbConfigured(), aiEnabled: Boolean(env.aiApiKey) })
  })

  app.use('/api/auth', authRoutes)
  app.use('/api/exercises', exercisesRoutes)
  app.use('/api/sessions', sessionsRoutes)
  app.use('/api/dashboard', dashboardRoutes)
  app.use('/api/plans', plansRoutes)
  app.use('/api/progress', progressRoutes)
  app.use('/api/chat', chatRoutes)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
