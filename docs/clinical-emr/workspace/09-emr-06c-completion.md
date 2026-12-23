# EMR-06C completion

Automated validation through EMR-06C.04A.05 was accepted on 23 December 2026. Human clinical UAT and clinical approval remain pending. The baseline was `23c3f64`. All 20 migration checksums matched the isolated integrated UAT database. No schema or migration changes were needed.

The pediatric workspace records measurement time in WIB and length or height method when supplied. The chart reads encounter history without writing clinical data. Undated measurements remain visible without plotted points. Weight-based points remain suppressed when absence of oedema is unconfirmed.

## Accepted evidence

- The [oracle report](emr-06c/oracle.json) records 17,026 synthetic cases and 71,530 comparisons with zero rounding differences. The setup script pins the CRAN anthro 1.1.0 archive. The engine checks the canonical reference SHA-256 against `367fe8919a2fe790bb749817943309e5a35e0b7baed5d1544ef461b6950241ca`.
- The [initial runs](emr-06c/initial.txt) include the passing singleton and twin regression. PED-05 passed after the test selected the measurement method by combobox name. The WHO height assertion checks the value and visible method together in one cell.
- The [final runs](emr-06c/integrated.txt) supersede earlier browser blockers. WHO-I01 through I04 passed in preview, including patient isolation, missing time, signed history and read-only checks. Disabled mode showed no curves, points or result rows for any indicator. Test sessions were revoked and credentials restored.

## Human review

Preview defaults to disabled. The repository ships an empty reference placeholder. Preview requires a locally verified pack, explicit `NEXT_PUBLIC_FARISMED_WHO_UAT_PREVIEW=1`, a loopback hostname and server-confirmed synthetic context.

Clinical reviewers should check all six indicators against synthetic records, confirm units, age and measurement methods, review suppression messages and signed history, and record any issues and their approval decision before clinical use.
