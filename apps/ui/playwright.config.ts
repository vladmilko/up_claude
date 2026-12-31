import { randomUUID } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';
import { API_URL, API_PORT, UI_PORT, UI_URL } from './e2e/urls';

// Конфиг читают и главный процесс, и воркеры: префикс задаёт первый из них.
process.env.E2E_EMAIL_PREFIX ??= `e2e-${randomUUID()}-`;

// Серверы запускаются из готовой сборки (`npm run build`) на своих портах,
// чтобы не пересекаться с `npm run dev`.
export default defineConfig({
  testDir: './e2e',
  // Забытый test.only не должен пройти в CI незамеченным.
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['./e2e/cleanup-reporter.ts']],
  use: { baseURL: UI_URL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run start:prod',
      cwd: '../backend',
      // Без токена отвечает 401: Playwright считает это готовностью.
      url: `${API_URL}/meetings`,
      env: { PORT: String(API_PORT), JWT_SECRET: 'e2e-test-secret' },
      reuseExistingServer: false,
    },
    {
      command: `npm start -- --port ${UI_PORT}`,
      url: `${UI_URL}/login`,
      env: { BACKEND_URL: API_URL },
      reuseExistingServer: false,
    },
  ],
});
