
SIM Klinik Master Blueprint

Purpose

This document defines the master blueprint for the integrated clinic information system.

System Scope

- Patient registration.
- Medical records.
- Outpatient services.
- Specialist services.
- Obstetrics and Gynecology.
- Pediatrics.
- Pharmacy.
- Billing.
- BPJS workflows.
- SATUSEHAT interoperability.
- Management dashboards.
- Future inpatient services.

Prototype UI Route

- The interactive UI prototype is served separately at `/prototype` within `apps/web`.
- Its patient, prescription, stock, invoice, lab, and reminder data are synthetic; all interactions remain in browser memory and must not call NestJS APIs or external systems.
- Existing login, `/dashboard`, and API-backed modules remain separate and unchanged by the prototype route.
- See the root `TODO.md` for prototype UI acceptance criteria and remaining gates before any future operational API integration.

Architecture Principles

- Modular system architecture.
- Centralized patient identity.
- Integrated clinical workflow.
- Role-based access.
- Audit trail.
- Interoperability.
- Secure data management.
- Scalable infrastructure.

Development Strategy

The system will be developed module by module.

Each module must have:

1. Business requirements.
2. Workflow specification.
3. UI specification.
4. Database specification.
5. API specification.
6. Security specification.
7. Testing specification.
8. Acceptance criteria.

Current Development Phase

Phase 1: System architecture and foundational design.

Architecture Decisions

Architecture decisions must be documented before implementation and must be reviewed whenever a major change is proposed.

Notes

This blueprint is a preliminary document and will be progressively refined.
