CREATE TABLE IF NOT EXISTS "int_outbox_events" (
  "id" TEXT NOT NULL,
  "target_system" TEXT NOT NULL,
  "event_type" TEXT NOT NULL,
  "aggregate_type" TEXT NOT NULL,
  "aggregate_id" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "retry_count" INTEGER NOT NULL DEFAULT 0,
  "next_retry_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_error" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processed_at" TIMESTAMP(3),
  CONSTRAINT "int_outbox_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_outbox_poll"
  ON "int_outbox_events" ("status", "next_retry_at");
CREATE INDEX IF NOT EXISTS "int_outbox_events_target_system_created_at_idx"
  ON "int_outbox_events" ("target_system", "created_at");
CREATE INDEX IF NOT EXISTS "int_outbox_events_aggregate_type_aggregate_id_idx"
  ON "int_outbox_events" ("aggregate_type", "aggregate_id");

CREATE TABLE IF NOT EXISTS "int_ss_mappings" (
  "id" TEXT NOT NULL,
  "local_resource_type" TEXT NOT NULL,
  "local_resource_id" TEXT NOT NULL,
  "fhir_resource_type" TEXT NOT NULL,
  "satusehat_resource_id" TEXT NOT NULL,
  "synced_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "int_ss_mappings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "idx_ss_mapping_local"
  ON "int_ss_mappings" ("local_resource_type", "local_resource_id");
CREATE INDEX IF NOT EXISTS "int_ss_mappings_synced_at_idx"
  ON "int_ss_mappings" ("synced_at");
