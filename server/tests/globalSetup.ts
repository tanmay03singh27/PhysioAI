import fs from 'fs'
import path from 'path'
import { Pool } from 'pg'

/** Resets the test database and applies the real schema and seed files. */
export default async function setup() {
  const connectionString = process.env.TEST_DATABASE_URL
  if (!connectionString) {
    throw new Error('Set TEST_DATABASE_URL to a disposable PostgreSQL database whose name contains "test".')
  }
  const name = new URL(connectionString).pathname.slice(1)
  if (!name.includes('test')) {
    throw new Error(`Refusing to reset "${name}": the test database name must contain "test".`)
  }

  const pool = new Pool({ connectionString, max: 1 })
  const sql = (file: string) => fs.readFileSync(path.resolve(__dirname, '../../database', file), 'utf-8')
  try {
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
    await pool.query(sql('schema.sql'))
    await pool.query(sql('seed.sql'))
    // Applying both twice proves the migration is safe to re-run on every deploy.
    await pool.query(sql('schema.sql'))
    await pool.query(sql('seed.sql'))
  } finally {
    await pool.end()
  }
}
