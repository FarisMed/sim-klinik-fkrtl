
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

Prototype UI Archive

- The interactive prototype and its acceptance checklist are preserved on the [archive branch](https://github.com/FarisMed/sim-klinik-fkrtl/tree/archive/prototype-ui).
- Run that snapshot in a separate checkout with synthetic data for design review. The operational Next.js build serves the application through `/dashboard`.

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
