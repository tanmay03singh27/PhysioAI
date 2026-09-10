import { createApp } from './app'
import { env } from './config/env'
import { isDbConfigured } from './config/db'

const app = createApp()

app.listen(env.port, () => {
  console.log(`Physio AI API listening on port ${env.port}`)
  if (!isDbConfigured()) {
    console.warn('DATABASE_URL is not set — running without persistence. Set it in .env to enable accounts, sessions, and history.')
  }
})
