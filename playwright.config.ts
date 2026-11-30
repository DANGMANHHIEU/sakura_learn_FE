import { defineConfig, devices } from '@playwright/test';

/**
 * E2E (FE.md §11.4) chạy với Vite dev server (proxy /api → BE THẬT ở :8080, profile dev) — KHÔNG dùng MSW.
 * Cần BE đang chạy: `cd backend && ./gradlew :apps:all-in-one:bootRun --args=--spring.profiles.active=dev`
 * (hoặc `java -jar all-in-one.jar --spring.profiles.active=dev`). Ghi chú: BE dev có rate limit (đăng ký 5/phút/IP) — helper tự chờ theo Retry-After.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'vi-VN',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'pnpm dev --host 127.0.0.1 --port 5173 --strictPort', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 60_000 },
});
