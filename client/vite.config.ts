import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Component tests opt into a browser-like DOM with "@vitest-environment jsdom".
    environment: 'node',
    // Tests must not depend on a developer's client/.env.
    env: { VITE_API_URL: '', VITE_DEMO_MODE: '' },
  },
})
