CREATE TABLE "core_login_throttles" (
    "key" VARCHAR(64) NOT NULL,
    "failed_attempts" INTEGER NOT NULL DEFAULT 0,
    "window_started_at" TIMESTAMP(3) NOT NULL,
    "locked_until" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "core_login_throttles_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "core_login_throttles_window_started_at_idx"
    ON "core_login_throttles"("window_started_at");

CREATE INDEX "core_login_throttles_updated_at_idx"
    ON "core_login_throttles"("updated_at");
