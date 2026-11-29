import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 3,
  use: { baseURL: 'http://127.0.0.1:4179/sidequest/', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone-webkit', use: { ...devices['iPhone 14'] } },
  ],
  webServer: {
    command: 'SIDEQUEST_BASE=/sidequest/ bunx vite build --outDir .playwright-dist && SIDEQUEST_BASE=/sidequest/ bunx vite preview --outDir .playwright-dist --host 127.0.0.1 --port 4179 --strictPort',
    url: 'http://127.0.0.1:4179/sidequest/',
    reuseExistingServer: false,
    timeout: 90_000,
  },
})
