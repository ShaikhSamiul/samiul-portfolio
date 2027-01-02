import { env } from 'node:process'
import { defineConfig } from '@playwright/test'

const address = 'http://127.0.0.1:4173'

/** Opens the finished page in real browsers. `npm run test:browser` builds and serves it first. */
export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  forbidOnly: Boolean(env.CI),
  // GitHub's computers have no graphics card, so 3D is slow there. One bad moment should not fail the whole run.
  retries: env.CI ? 1 : 0,
  // Some checks walk through the whole page. Without a graphics card that takes more than a minute.
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: address, viewport: { width: 1440, height: 900 }, trace: env.CI ? 'on-first-retry' : 'retain-on-failure' },
  projects: [
    { name: 'chrome', use: { channel: 'chrome' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    // The engine inside Safari.
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: address,
  },
})
