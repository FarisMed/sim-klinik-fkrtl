# Phase 2 — AI-Ready Intelligent Healthcare Workspace

Status: design approved by owner, 2026-12-07; implementation staged, not approved for merge or deployment.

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
- No synthetic KPI in operational dashboard; unavailable is not zero. Existing prototype remains separate.
- Responsive desktop/tablet/mobile, keyboard-accessible controls, clear active module and visible focus. No fake task or integration status.
- Existing CI/security gates unchanged; build and regression tests must pass, manual responsive UAT before merge. No deployment or merge without owner approval.

## Dependency
PR #15 CI #28 and repository policy passed at design implementation start; main commit b52e1e939d9e has no visible CI. Phase 2A may proceed independently but merge is blocked pending verified main CI and branch protection.
