import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

// Runs against the production build (`vite preview`), so tests see the same chunks, lazy loading
// and minified code that ship. Build first: `pnpm build && pnpm test:e2e`.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // Without a GPU, the ring's first draw can take several seconds on a busy CI runner, and the
  // ring keeps moving after that, so everything else on the page is slower there too.
  timeout: process.env.CI ? 60_000 : 30_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
