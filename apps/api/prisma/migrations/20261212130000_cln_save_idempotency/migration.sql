BEGIN;
CREATE TABLE "cln_save_receipts" (
 "key" UUID NOT NULL,
 "encounter_id" TEXT NOT NULL,
 "actor_id" TEXT NOT NULL,
 "role_code" TEXT NOT NULL,
 "request_hash" CHAR(64) NOT NULL,
 "result_version" TIMESTAMP(3) NOT NULL,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "cln_save_receipts_pkey" PRIMARY KEY ("key"),
 CONSTRAINT "cln_save_receipts_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
 CONSTRAINT "cln_save_receipts_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "cln_save_receipts_encounter_id_idx" ON "cln_save_receipts"("encounter_id");
CREATE INDEX "cln_save_receipts_actor_id_idx" ON "cln_save_receipts"("actor_id");
COMMIT;
