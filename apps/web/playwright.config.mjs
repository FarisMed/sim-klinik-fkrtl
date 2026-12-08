import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { apiBase, webOrigin } from './test/browser/environment.mjs';

export default defineConfig({
  testDir: './test/browser',
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  reporter: process.env.CI ? [['./test/browser/safe-reporter.mjs']] : [['list'], ['./test/browser/safe-reporter.mjs']],
  use: {
    baseURL: webOrigin,
    serviceWorkers: 'block',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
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
      command: 'node test/browser/web.mjs start',
      url: webOrigin,
      timeout: 60_000,
    },
  ],
});
