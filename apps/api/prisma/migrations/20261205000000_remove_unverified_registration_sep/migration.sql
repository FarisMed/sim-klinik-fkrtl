-- Keep official SEP numbers only when the same registration has a matching live record.
-- Sandbox SEP records and payment data remain available in their respective tables.
UPDATE "reg_registrations" AS registration
SET "bpjs_sep_number" = NULL
WHERE registration."bpjs_sep_number" IS NOT NULL
  AND (
    registration."bpjs_sep_number" ~* '^\s*MOCK-SEP-'
    OR NOT EXISTS (
      SELECT 1
      FROM "bpjs_sep_records" AS sep
      WHERE sep."registration_id" = registration."id"
        AND sep."sep_number" = registration."bpjs_sep_number"
        AND sep."bridge_mode" = 'LIVE_BPJS'
        AND sep."status" IN ('ACTIVE', 'UPDATED')
    )
  );
