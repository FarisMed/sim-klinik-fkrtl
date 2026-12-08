-- Keep the pre-upgrade opaque cookie usable only for revocation after its first rotation.
ALTER TABLE "core_auth_sessions" ADD COLUMN "legacy_refresh_hash" VARCHAR(64);
CREATE UNIQUE INDEX "core_auth_sessions_legacy_refresh_hash_key" ON "core_auth_sessions"("legacy_refresh_hash");
