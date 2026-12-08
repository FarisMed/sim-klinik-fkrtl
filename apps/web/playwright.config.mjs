import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { apiBase, webOrigin } from './test/browser/environment.mjs';

export default defineConfig({
  testDir: './test/browser',
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: webOrigin,
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node test/browser/start.mjs',
      cwd: fileURLToPath(new URL('../api/', import.meta.url)),
      url: `${apiBase}/core/health`,
      timeout: 120_000,
    },
    {
      command: 'npm start -- --hostname 127.0.0.1 --port 3300',
      url: webOrigin,
      timeout: 60_000,
    },
  ],
});
