import { defineConfig, devices } from '@playwright/test';
import { webOrigin } from './test/browser/environment.mjs';
export default defineConfig({
  testDir: './test/clinical-context',
  workers: 1,
  forbidOnly: true,
  timeout: 20000,
  expect: { timeout: 5000 },
  reporter: [['list'], ['json', { outputFile: 'test-results/ctx-browser.json' }]],
  use: { baseURL: webOrigin, serviceWorkers:'block', trace:'off', video:'off', screenshot:'off' },
  projects: [{name:'chromium',use:{...devices['Desktop Chrome']}}],
  webServer: {command:'node test/browser/web.mjs start',url:webOrigin,timeout:60000,reuseExistingServer:false},
});
