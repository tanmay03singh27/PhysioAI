/**
 * Simple migration runner: applies database/schema.sql then database/seed.sql
 * against DATABASE_URL. Run with: npm run migrate --workspace server
 */
import fs from 'fs'
import path from 'path'
import { Pool } from 'pg'
import dotenv from 'dotenv'

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

async function main() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    console.error('DATABASE_URL is not set. Copy .env.example to .env and configure it first.')
    process.exit(1)
  }
  const pool = new Pool({ connectionString })
  const schema = fs.readFileSync(path.resolve(__dirname, '../../database/schema.sql'), 'utf-8')
  const seed = fs.readFileSync(path.resolve(__dirname, '../../database/seed.sql'), 'utf-8')

  console.log('Applying schema...')
  await pool.query(schema)
  console.log('Applying seed data...')
  await pool.query(seed)
  console.log('Migration complete.')
  await pool.end()
}

main().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
