import { defineConfig, devices } from '@playwright/test'

// A dedicated port, so the tests never attach to a dev server that is already running.
const url = 'http://localhost:5180'

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  use: { baseURL: url },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -- --port 5180 --strictPort',
    url,
    reuseExistingServer: false,
  },
})
