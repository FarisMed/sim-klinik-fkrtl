# Phase 2 — AI-Ready Intelligent Healthcare Workspace

Status: design approved by owner, 2026-12-07; implementation staged, not approved for merge or deployment.

## Official visual reference

The owner-approved login page is the official visual baseline for subsequent modernization. See [FarisMed Design System](farismed-design-system.md). This visual reference does not supersede the scope, authorization, safety, or acceptance requirements below.

## Scope
Faris Intelligence: navy/medical teal enterprise workspace, responsive navigation, central operational area and collapsible contextual Copilot. Existing Next.js/NestJS/Prisma/PostgreSQL runtime remains authoritative. No backend, database, API, RBAC or integration changes in Phase 2A.

| Stage | Scope |
|---|---|
| 2A | Responsive shell, header, module navigation, contextual inactive Copilot |
| 2B | Reconcile runtime role permissions; role-specific KPI and shortcuts |
| 2C | API-backed charts, task center, deterministic alerts, integration status |
| 2D | Capability registry and privacy/audit design for future AI gateway |
| 2E | Regression, security, accessibility, responsive UAT |

## Safety and acceptance
- Preserve existing module bindings and API authorization; UI visibility is not authorization. No new permissions. Reconcile backend RBAC before 2B.
- Copilot is explicitly inactive, no prompt input, model calls, telemetry, patient context or external transmission. Future AI requires separate approval, authorized API access, minimization, audit and human verification. No autonomous clinical signing, prescribing or claims.
- No synthetic KPI in operational dashboard; unavailable is not zero. The prototype is preserved on the [archive branch](https://github.com/FarisMed/sim-klinik-fkrtl/tree/archive/prototype-ui).
- Responsive desktop/tablet/mobile, keyboard-accessible controls, clear active module and visible focus. No fake task or integration status.
- Existing CI/security gates unchanged; build and regression tests must pass, manual responsive UAT before merge. No deployment or merge without owner approval.

## Dependency
PR #15 CI #28 and repository policy passed at design implementation start; main commit b52e1e939d9e has no visible CI. Phase 2A may proceed independently but merge is blocked pending verified main CI and branch protection.

## Phase 2A hardening
Native modal dialog with close-event focus restoration and Escape dismissal; fixed right drawer on desktop, bottom drawer on mobile; no grid resizing. Scoped horizontal scroll containment and readable module labels. Source contract tests run in web CI; browser UAT remains required (320, 375, 768, 1024, 1440, 1920px, keyboard Tab/Shift+Tab/Escape, focus return, table/form scroll, all existing roles, synthetic data only). Check dropdowns and popovers for clipping from overflow containment. No claim of WCAG conformance from source tests.

Phase 2A.1 adds the [automated browser UAT suite](../testing/browser-uat.md).

## Phase 2B priority backlog (P1, existing)
- SEC-UI-01: reconcile sidebar, shortcuts and route guards with actual backend permissions; deny unknown roles; verify role matrix and negative API tests. No permission expansion.
- SEC-UI-02: fetch only authorized datasets; verify server enforcement and 401/403 behavior; no unnecessary requests or data exposure.
- SEC-UI-03: explicit loading/error/stale/unavailable states, clear unauthorized data, prevent outdated responses after session/role changes; test partial failure and retry.
These are not resolved by Phase 2A. No API, backend, RBAC or database changes authorized in this hardening.
Phase 2A.2 records the observed sidebar, shortcut and API guard behavior in the [Phase 2A UAT report](../testing/phase-2a-uat-report.md). Phase 2B owns role-aware request routing and cache invalidation design.
