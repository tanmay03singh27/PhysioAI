import path from 'path'
import { defineConfig } from 'vitest/config'

// Tests use their own database. TEST_DATABASE_URL is never defaulted from
// DATABASE_URL, because the suite deletes rows.
const testDatabaseUrl = process.env.TEST_DATABASE_URL || ''

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: [path.resolve(__dirname, 'tests/globalSetup.ts')],
    // Files share one database, so they run one after another.
    fileParallelism: false,
    testTimeout: 20_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      JWT_SECRET: 'test-only-secret-test-only-secret-1234',
      TRUST_PROXY_HOPS: '1',
      AI_API_KEY: '',
      BCRYPT_ROUNDS: '4',
    },
  },
})
