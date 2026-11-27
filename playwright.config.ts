import { defineConfig } from '@playwright/test';

const PORT = 4189;

// Runs against the production build (`npm run e2e` builds first). Uses the
// installed Chrome so no browser download is needed.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  globalTimeout: 300_000,
  expect: { timeout: 30_000 },
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1440, height: 1100 },
    channel: 'chrome',
    headless: true,
  },
  projects: [{ name: 'chrome' }],
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    timeout: 30_000,
    reuseExistingServer: false,
  },
});
