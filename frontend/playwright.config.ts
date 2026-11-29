import { defineConfig, devices } from '@playwright/test'

/**
 * Az E2E tesztek a teljes alkalmazást futtatják: PostgreSQL + backend + Vite dev szerver.
 * Az adatbázist a CI egy postgres service konténerrel adja; helyben pl.:
 *   docker run --rm -p 5432:5432 -e POSTGRES_USER=todo -e POSTGRES_PASSWORD=todo -e POSTGRES_DB=todo postgres:17-alpine
 * See https://playwright.dev/docs/test-configuration.
 */
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://todo:todo@localhost:5432/todo'

export default defineConfig({
  testDir: './playwright',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: [
    {
      command: 'yarn --cwd ../backend start',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: !process.env.CI,
      env: {
        DATABASE_URL,
        JWT_SECRET: 'e2e-only-secret-not-for-production-0123456789',
        AUTH_RATE_LIMIT_MAX: '1000',
      },
    },
    {
      command: 'yarn dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
    },
  ],
})
