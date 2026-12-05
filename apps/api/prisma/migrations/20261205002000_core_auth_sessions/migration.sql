CREATE TABLE "core_auth_sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "refresh_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_auth_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "core_auth_sessions_refresh_hash_key" ON "core_auth_sessions"("refresh_hash");
CREATE INDEX "core_auth_sessions_user_id_idx" ON "core_auth_sessions"("user_id");
CREATE INDEX "core_auth_sessions_expires_at_idx" ON "core_auth_sessions"("expires_at");

ALTER TABLE "core_auth_sessions" ADD CONSTRAINT "core_auth_sessions_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "core_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
