import { defineConfig, devices } from '@playwright/test'

// E2E runs against a served build. Locally:
//   backend:  DB_* env + NODE_ENV=test PORT=5096 node server.js
//   frontend: npm run build -- --mode e2e && npx vite preview --port 5099
//             (preview proxies /api to 127.0.0.1:5096, see vite.config.js)
//   then:     E2E_BASE_URL=http://127.0.0.1:5099 npm run test:e2e
// Live (signed-out, read-only only): npm run test:e2e:live
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  outputDir: process.env.E2E_SCREENSHOT_DIR
    ? `${process.env.E2E_SCREENSHOT_DIR}/artifacts`
    : './test-results',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5099',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    },
    {
      name: 'chromium-mobile',
      use: { ...devices['Pixel 7'] }
    }
  ]
})
