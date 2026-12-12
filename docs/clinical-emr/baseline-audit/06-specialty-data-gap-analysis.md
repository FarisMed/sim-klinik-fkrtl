# EMR-01 — Specialty Data Gap Analysis

Version 1.0 | 2026-12-12 | Audited commit: 181605e926a6a92d0ba3cc789d8ba1d409e5a3ae

Status: Baseline audit documentation; read-only evidence, no implementation changes.

## Reuse first
General workspace already has SOAP, TTV, diagnosis, procedure, prescription and addendum. No separate general patient master. Obgyn branch feat/obgyn-clinic-workflow at 3beb0a0028d2814b1f00fe88903f0b4bc231c489 contains same named CLN models and obstetric migration, service/panel/fields. No pregnancy episode, pediatric or fetal biometry model identified there; full code diff not completed, no merge recommended without reconciliation.

| Gap | Candidate design | Priority / dependency |
|---|---|---|
| Pregnancy episode/dating | Patient→episode→many ANC encounters; same-patient check; dating version/provenance | P0 ANC |
| Obstetric history | Prior pregnancy/outcomes linked to patient, not duplicate current encounter | P1 |
| Fetus & USG | Episode→fetus, report→measurements per fetus; retain text report | P0 for structured USG |
| Gynecology/KB/PNC/fertility | Conditional extension; pregnancy not mandatory | P1 |
| Child growth | Shared BB/TB, LK, method, timestamp; derived Z-score with standard/version | P0 child growth |
| Development/nutrition/feeding/neonatal | Structured screening and assessments per relevant visit | P1 |
| Immunization | Shared patient domain, dose, date, source | P1 |
| Birth history/mother link | Separate child MRN; verified relationship, per-baby source, minimum maternal data | P1 |
| Shared allergy | structured substance/reaction/status; legacy text retained | P0 safety |
| Consent/problem list/medication | versioned consent; longitudinal active status distinct from history | P1 |
| Lab/document | orders/results/reports and authorized attachment metadata | P1 |
| Rawat inap/VK | admission/CPPT multi-author and delivery/partograph | DEFER |

Candidate entity boundaries not final; EMR-02 must specify cardinality, keys, source-of-truth, constraints, lifecycle, migration/backfill and privacy. Clinical algorithms/standards require clinical approval. No data copying mother SOAP to newborn. Reuse existing data without automatic conversion of unverified historical free text to structured truth.
