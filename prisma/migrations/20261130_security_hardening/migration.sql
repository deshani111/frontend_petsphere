CREATE TABLE "SecurityRateLimit" (
    "id" BIGSERIAL NOT NULL,
    "scope" VARCHAR(100) NOT NULL,
    "key" VARCHAR(255) NOT NULL,
    "windowStart" TIMESTAMP(6) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "expiresAt" TIMESTAMP(6) NOT NULL,
    CONSTRAINT "SecurityRateLimit_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SecurityRateLimit_scope_key_windowStart_key"
ON "SecurityRateLimit"("scope", "key", "windowStart");
CREATE INDEX "SecurityRateLimit_expiresAt_idx" ON "SecurityRateLimit"("expiresAt");
CREATE INDEX "SecurityRateLimit_scope_key_idx" ON "SecurityRateLimit"("scope", "key");

ALTER TABLE "users"
ADD COLUMN IF NOT EXISTS "account_status" VARCHAR(20) NOT NULL DEFAULT 'active';

CREATE TABLE "BookingIdempotencyKey" (
    "id" BIGSERIAL NOT NULL,
    "ownerId" BIGINT NOT NULL,
    "scope" VARCHAR(100) NOT NULL,
    "key" VARCHAR(128) NOT NULL,
    "bookingId" BIGINT NOT NULL,
    "expiresAt" TIMESTAMP(6) NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingIdempotencyKey_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BookingIdempotencyKey_ownerId_scope_key_key"
ON "BookingIdempotencyKey"("ownerId", "scope", "key");
CREATE INDEX "BookingIdempotencyKey_ownerId_idx" ON "BookingIdempotencyKey"("ownerId");
CREATE INDEX "BookingIdempotencyKey_expiresAt_idx" ON "BookingIdempotencyKey"("expiresAt");
