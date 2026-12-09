# Phase 2A browser UAT

The Chromium suite runs locally and in the `browser-uat` GitHub Actions job. It serves the built Next.js application and the NestJS API against PostgreSQL 16. Tests sign in through the browser with seven synthetic roles. Coverage includes session restoration and logout, module navigation, all six Phase 2A viewport widths, mobile patient search and form controls, and the Copilot modal's placement, keyboard behavior and focus restoration. Axe scans the overview and open dialog at mobile and desktop widths.

Browser UAT caught a registration render loop that kept the queue loading and a 4.41:1 contrast ratio on the active navigation subtitle. The queue test waits for a seeded row, and the Axe scans cover the active navigation state.

## Run locally

Use Node.js 22 and Docker Compose. From the repository root in PowerShell:

```powershell
$env:UAT_DATABASE_URL = 'postgresql://simklinik_uat:simklinik_uat_only@127.0.0.1:55432/simklinik_browser_uat?schema=public'
docker compose -p simklinik-browser-uat -f docker-compose.browser-uat.yml up -d --wait
npm.cmd ci --prefix apps/api
npm.cmd ci --prefix apps/web
npm.cmd run prisma:generate --prefix apps/api
npm.cmd run build --prefix apps/api
node apps/web/test/browser/web.mjs build
npm.cmd --prefix apps/web exec -- playwright install chromium
node --test apps/api/test/browser/safety.test.mjs
npm.cmd run test:browser --prefix apps/web
docker compose -p simklinik-browser-uat -f docker-compose.browser-uat.yml down
```

On Bash, export `UAT_DATABASE_URL` and use `npm` in place of `npm.cmd`. Linux runners without Chromium system libraries can install them with `npx playwright install --with-deps chromium` from `apps/web`. Use a clean checkout and a shell where `DATABASE_URL` is unset. Keep ports 3300, 4400 and 55432 free. The build and start wrapper injects the local API address and disables telemetry. The runners reject applicable dotenv files by filename without reading them.

The Compose project publishes PostgreSQL on loopback and keeps its data in memory. Bootstrap requires the exact URL and checks database identity, PostgreSQL 16 and the provisioning marker. Read-only catalog inspection verifies a fresh database before migration. An existing database must have the complete checked-in migration history, match the Prisma schema and contain only the pristine fixture set. Every application table is checked. Authentication activity creates audit and session rows outside that pristine set, so start a fresh disposable Compose instance for each run. Bootstrap leaves rejected databases intact. Reserve the database for the harness and keep concurrent writers out of provisioning.

The test runner passes Playwright a filtered environment and the exact synthetic database URL. The browser permits HTTP(S) only to the two UAT origins and blocks WebSockets and service workers. The backend restricts ordinary Node TCP/HTTP connections to PostgreSQL on loopback. Native Prisma and arbitrary native processes are beyond that Node control. Linux CI disconnects the disposable PostgreSQL container from its Docker network, checks that its namespace has only loopback and runs the web build, bootstrap, API, web server, Chromium and test processes in that namespace. Installation happens before entering the network boundary. The Windows local command provides the Node and browser controls.

To run one area, append `-- --grep Copilot` to the npm test command. CI uploads only `apps/web/test-results/uat-summary.json` for seven days. The summary contains checked-in test titles and lines, status and duration, or a fixed stage name on bootstrap failure. Traces, HTML, console dumps, screenshots and browser storage are excluded from CI uploads. Locally, Playwright can write failure context to its ignored results directory. Set `UAT_VISUAL_REVIEW=1` for local synthetic screenshots. Inspect local artifacts before sharing and use GitHub's repository access controls for CI summaries.

See the [Phase 2A UAT report](phase-2a-uat-report.md) for observed results and outstanding acceptance.
