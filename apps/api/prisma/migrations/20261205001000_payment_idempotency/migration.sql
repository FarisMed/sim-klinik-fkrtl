ALTER TABLE "bil_payments" ADD COLUMN "idempotency_key" UUID;

CREATE UNIQUE INDEX "bil_payments_invoice_id_idempotency_key_key"
ON "bil_payments"("invoice_id", "idempotency_key");
