CREATE TYPE "OwnerIdentityVerificationStatus" AS ENUM (
  'not_submitted',
  'pending',
  'approved',
  'rejected'
);

ALTER TABLE "pet_owner"
  ADD COLUMN "bio" TEXT,
  ADD COLUMN "booking_updates_enabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "caregiver_messages_enabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "newsletter_enabled" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "owner_identity_verification" (
  "verification_id" BIGSERIAL NOT NULL,
  "owner_id" BIGINT NOT NULL,
  "status" "OwnerIdentityVerificationStatus" NOT NULL DEFAULT 'not_submitted',
  "rejection_reason" TEXT,
  "submitted_at" TIMESTAMP(6),
  "reviewed_at" TIMESTAMP(6),
  "reviewed_by_user_id" BIGINT,

  CONSTRAINT "owner_identity_verification_pkey" PRIMARY KEY ("verification_id")
);

CREATE TABLE "owner_identity_verification_document" (
  "document_id" BIGSERIAL NOT NULL,
  "verification_id" BIGINT NOT NULL,
  "document_type" VARCHAR(30) NOT NULL,
  "storage_path" VARCHAR(500) NOT NULL,
  "content_type" VARCHAR(50) NOT NULL,
  "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "owner_identity_verification_document_pkey" PRIMARY KEY ("document_id")
);

CREATE UNIQUE INDEX "owner_identity_verification_owner_id_key"
  ON "owner_identity_verification"("owner_id");
CREATE INDEX "idx_owner_identity_verification_status"
  ON "owner_identity_verification"("status", "submitted_at");
CREATE INDEX "idx_owner_identity_verification_reviewer"
  ON "owner_identity_verification"("reviewed_by_user_id");
CREATE UNIQUE INDEX "uq_owner_identity_verification_document_type"
  ON "owner_identity_verification_document"("verification_id", "document_type");
CREATE INDEX "idx_owner_identity_verification_document"
  ON "owner_identity_verification_document"("verification_id");

ALTER TABLE "owner_identity_verification"
  ADD CONSTRAINT "owner_identity_verification_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "pet_owner"("owner_id") ON DELETE CASCADE ON UPDATE NO ACTION,
  ADD CONSTRAINT "owner_identity_verification_reviewed_by_user_id_fkey"
    FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "owner_identity_verification_document"
  ADD CONSTRAINT "owner_identity_verification_document_verification_id_fkey"
    FOREIGN KEY ("verification_id") REFERENCES "owner_identity_verification"("verification_id") ON DELETE CASCADE ON UPDATE NO ACTION;
