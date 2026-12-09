import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { requireUatDatabase, runtimeEnvironment } from './environment.mjs';

const require = createRequire(import.meta.url);
const env = { ...runtimeEnvironment(), UAT_DATABASE_URL: requireUatDatabase() };
if (process.env.CI) env.CI = 'true';
if (process.env.UAT_VISUAL_REVIEW === '1') env.UAT_VISUAL_REVIEW = '1';
if (process.env.PLAYWRIGHT_BROWSERS_PATH) env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH;

const runner = spawn(process.execPath, [require.resolve('@playwright/test/cli'), 'test', ...process.argv.slice(2)], {
  env, stdio: 'inherit',
});
runner.on('exit', (code) => { process.exitCode = code ?? 1; });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => runner.kill(signal));
