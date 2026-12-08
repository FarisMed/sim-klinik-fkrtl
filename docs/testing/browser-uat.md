# Phase 2A.1 browser UAT

The Chromium suite runs locally and in the `browser-uat` GitHub Actions job. It serves the built Next.js application and the NestJS API against PostgreSQL 16. Tests sign in through the browser with seven synthetic roles. Coverage includes session restoration and logout, module navigation, all six Phase 2A viewport widths, mobile patient search and form controls, and the Copilot modal's placement, keyboard behavior and focus restoration. Axe scans the overview and open dialog at mobile and desktop widths.

Browser UAT caught a registration render loop that kept the queue loading and a 4.41:1 contrast ratio on the active navigation subtitle. The queue test waits for a seeded row, and the Axe scans cover the active navigation state.

## Run locally

Use Node.js 22 and Docker Compose. From the repository root in PowerShell:

```powershell
$env:UAT_DATABASE_URL = 'postgresql://simklinik_uat:simklinik_uat_only@127.0.0.1:55432/simklinik_browser_uat?schema=public'
$env:NEXT_PUBLIC_API_URL = 'http://127.0.0.1:4400/api/v1'
docker compose -p simklinik-browser-uat -f docker-compose.browser-uat.yml up -d --wait
npm.cmd ci --prefix apps/api
npm.cmd ci --prefix apps/web
npm.cmd run prisma:generate --prefix apps/api
npm.cmd run build --prefix apps/api
npm.cmd run build --prefix apps/web
npm.cmd --prefix apps/web exec -- playwright install chromium
npm.cmd run test:browser --prefix apps/web
docker compose -p simklinik-browser-uat -f docker-compose.browser-uat.yml down
```

On Bash, export the same two variables and use `npm` in place of `npm.cmd`. Linux runners without Chromium system libraries can install them with `npx playwright install --with-deps chromium` from `apps/web`. Run from a shell where `DATABASE_URL` is unset. Keep ports 3300, 4400 and 55432 free. Rebuild the web app with the UAT API URL after changing public environment values.

The Compose project publishes PostgreSQL only on loopback and keeps its data in memory. The API bootstrap checks the exact test URL and the database identity, version and provisioning marker before applying migrations. It validates the resulting schema and seeds a dedicated fixture set. The browser fixture aborts requests outside the two UAT origins. Use only synthetic data in this environment. Traces and screenshots can contain synthetic account and session data. CI retains failure artifacts for seven days.

To run one area, append `-- --grep Copilot` to the npm test command. To investigate a failure, use the Playwright trace from `apps/web/test-results` or open the HTML report from `apps/web/playwright-report` in CI artifacts.

This baseline covers the current UI behavior. Phase 2B owns the role permission matrix, authorization-denial coverage, and unauthorized data-fetch review. Keep the Phase 2A manual review for visual clipping, native controls, keyboard traversal and assistive technology. Automated Axe scans cover a subset of WCAG criteria.
