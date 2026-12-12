# EMR-03.1 — Existing clinical workspace reconciliation
Baseline fe3c6df1a23c2d91298dbd169b5588c0723ee9cd. Status: initial audit + first safety increment, not feature completion.
Reuse clinical-emr-panel, obstetric-fields, encounter-prescription-form, print controls, reg-api, cln-api. Patient profile and relations are references, not permission grants.
| Finding | Priority | Disposition |
|---|---|---|
| CW-01 embedded summary | P1 | Extract ClinicalPatientBanner; initial non-sticky version |
| CW-02 automatic first queue | P0 | Explicit selection |
| CW-03 dirty draft switch | P0 | Block manual dropdown/barcode/refresh while dirty; save/discard workflow pending; external queue changes remain to test |
| CW-04 allergy absence | P0 | Unknown/legacy note distinguished; structured allergy query pending |
| CW-05 stale context | P0 | Gate content by loaded registration and selected queue, validate returned registration; session identity and async mutation tests pending |
| CW-06 four profile tabs | P1 | Pending |
| CW-07 history API | P1 | Existing doctor-only scoped history; frontend integration pending |
| CW-08 multi diagnosis/procedure | P0 | Block legacy doctor save when multiple entries present; proper multi-item editor and preservation of other metadata pending |
| CW-09 new tables API | P1 | Pending explicit scoped projections |
| CW-10 specialty registry | P1 | Pending EMR-05 |
Initial banner uses only existing authorized queue/encounter fields. No PAT detail fetch, NIK/IHS, pregnancy inference, verified allergy absence or blood verification claim. No schema migration. Existing 404 semantics cannot distinguish unavailable vs absent; banner labels conservatively. No sticky layout yet (requires responsive/accessibility review). Patient context currently registration-bound; full patient profile routing and independently authorized context endpoint pending. UI build and browser checks not yet executed. No merge/deploy. 
