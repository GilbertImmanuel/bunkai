import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/preview',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4175',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'bun run preview:local',
    url: 'http://localhost:4175',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'preview',
      use: {
        channel: 'chrome',
        viewport: { width: 1280, height: 900 },
      },
    },
  ],
})
