import dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(__dirname, '../../../.env') })
dotenv.config() // also allow a server/.env override

export const env = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'dev_insecure_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  aiApiKey: process.env.AI_API_KEY || '',
}

if (env.nodeEnv !== 'development' && env.jwtSecret === 'dev_insecure_secret_change_me') {
  // Fail closed rather than silently issuing tokens with a known secret.
  throw new Error('JWT_SECRET must be set via environment variables outside development.')
}
