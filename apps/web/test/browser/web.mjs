import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { apiBase, assertNoEnvFiles, runtimeEnvironment } from './environment.mjs';

const require = createRequire(import.meta.url);
const directory = fileURLToPath(new URL('../../', import.meta.url));
const command = process.argv[2];
if (!['build', 'start'].includes(command)) throw new Error('Expected Next.js build or start.');
assertNoEnvFiles(directory);
const args = command === 'start' ? ['--hostname', '127.0.0.1', '--port', '3300'] : [];
const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), command, ...args], {
  cwd: directory,
  env: {
    ...runtimeEnvironment(), NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1',
    NEXT_PUBLIC_API_URL: apiBase,
  },
  stdio: 'inherit',
});
child.on('exit', (code) => { process.exitCode = code ?? 1; });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
