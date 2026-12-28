/**
 * Applies database/schema.sql, then database/seed.sql. Both are safe to re-run.
 * Development: npm run db:migrate. Production, after a build: npm run db:migrate:prod
 */
import fs from 'fs'
import path from 'path'
import { env } from '../config/env'
import { pool } from '../config/db'

// src/scripts and dist/scripts are equally deep below the repository root.
const databaseDir = path.resolve(__dirname, '../../../database')

async function main() {
  if (!env.databaseUrl || !pool) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env and configure it first.')
  }
  try {
    for (const file of ['schema.sql', 'seed.sql']) {
      console.log(`Applying ${file}...`)
      await pool.query(fs.readFileSync(path.join(databaseDir, file), 'utf-8'))
    }
    console.log('Migration complete.')
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error('Migration failed:', error instanceof Error ? error.message : error)
  process.exit(1)
})
