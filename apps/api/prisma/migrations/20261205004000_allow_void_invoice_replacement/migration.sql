BEGIN;

-- Keep VOID invoices as historical records while allowing a replacement invoice.
CREATE UNIQUE INDEX "bil_invoices_active_registration_key"
ON "bil_invoices"("registration_id")
WHERE "status" <> 'VOID';

CREATE INDEX "bil_invoices_registration_id_idx" ON "bil_invoices"("registration_id");
DROP INDEX "bil_invoices_registration_id_key";

COMMIT;
