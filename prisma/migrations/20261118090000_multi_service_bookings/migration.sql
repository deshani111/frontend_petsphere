BEGIN;
-- AlterTable
ALTER TABLE "booking" ADD COLUMN     "decided_at" TIMESTAMP(6),
ADD COLUMN     "drop_off" VARCHAR(5),
ADD COLUMN     "pick_up" VARCHAR(5),
ADD COLUMN     "rejection_reason" VARCHAR(1000),
ADD COLUMN     "request_key" UUID;

-- AlterTable
ALTER TABLE "notification" ADD COLUMN     "link" VARCHAR(255);

-- AlterTable
ALTER TABLE "pet_sitter" ADD COLUMN     "appointment_capacity" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "boarding_capacity" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "pet_sitter_service" ADD COLUMN     "duration_minutes" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "pricing_basis" VARCHAR(10) NOT NULL DEFAULT 'booking';

-- CreateTable
CREATE TABLE "booking_service" (
    "booking_service_id" BIGSERIAL NOT NULL,
    "booking_id" BIGINT NOT NULL,
    "service_type_id" BIGINT NOT NULL,
    "service_name" VARCHAR(100) NOT NULL,
    "unit_price" DECIMAL(10,2) NOT NULL,
    "pricing_unit" VARCHAR(20) NOT NULL,
    "pricing_basis" VARCHAR(10) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "pet_multiplier" INTEGER NOT NULL DEFAULT 1,
    "line_total" DECIMAL(10,2) NOT NULL,
    "starts_at" TIMESTAMP(6) NOT NULL,
    "ends_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "booking_service_pkey" PRIMARY KEY ("booking_service_id")
);

-- CreateTable
CREATE TABLE "booking_pet" (
    "booking_id" BIGINT NOT NULL,
    "pet_id" BIGINT NOT NULL,
    "instructions" JSONB,

    CONSTRAINT "booking_pet_pkey" PRIMARY KEY ("booking_id","pet_id")
);

-- CreateTable
CREATE TABLE "booking_draft" (
    "draft_id" UUID NOT NULL,
    "owner_id" BIGINT NOT NULL,
    "sitter_id" BIGINT NOT NULL,
    "booking_id" BIGINT,
    "data" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "booking_draft_pkey" PRIMARY KEY ("draft_id")
);

-- CreateTable
CREATE TABLE "booking_status_history" (
    "history_id" BIGSERIAL NOT NULL,
    "booking_id" BIGINT NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "reason" VARCHAR(1000),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_status_history_pkey" PRIMARY KEY ("history_id")
);

-- CreateIndex
CREATE INDEX "booking_service_starts_at_ends_at_idx" ON "booking_service"("starts_at", "ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "booking_service_booking_id_service_type_id_key" ON "booking_service"("booking_id", "service_type_id");

-- CreateIndex
CREATE INDEX "booking_pet_pet_id_idx" ON "booking_pet"("pet_id");

-- CreateIndex
CREATE INDEX "booking_draft_owner_id_expires_at_idx" ON "booking_draft"("owner_id", "expires_at");

-- CreateIndex
CREATE INDEX "booking_status_history_booking_id_created_at_idx" ON "booking_status_history"("booking_id", "created_at");

-- CreateIndex
CREATE INDEX "booking_sitter_id_status_start_date_idx" ON "booking"("sitter_id", "status", "start_date");

-- CreateIndex
CREATE UNIQUE INDEX "booking_owner_id_request_key_key" ON "booking"("owner_id", "request_key");

-- AddForeignKey
ALTER TABLE "booking_service" ADD CONSTRAINT "booking_service_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("booking_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_service" ADD CONSTRAINT "booking_service_service_type_id_fkey" FOREIGN KEY ("service_type_id") REFERENCES "service_type"("service_type_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_pet" ADD CONSTRAINT "booking_pet_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("booking_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_pet" ADD CONSTRAINT "booking_pet_pet_id_fkey" FOREIGN KEY ("pet_id") REFERENCES "pet"("pet_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_draft" ADD CONSTRAINT "booking_draft_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "pet_owner"("owner_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_draft" ADD CONSTRAINT "booking_draft_sitter_id_fkey" FOREIGN KEY ("sitter_id") REFERENCES "pet_sitter"("sitter_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_draft" ADD CONSTRAINT "booking_draft_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("booking_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_status_history" ADD CONSTRAINT "booking_status_history_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("booking_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Retain original bookings and their known pet/status without inventing old prices.
INSERT INTO booking_pet (booking_id,pet_id) SELECT booking_id,pet_id FROM booking ON CONFLICT DO NOTHING;
INSERT INTO booking_status_history (booking_id,status,created_at) SELECT booking_id,status,created_at FROM booking;
ALTER TABLE pet_sitter ADD CONSTRAINT booking_capacity_positive CHECK (boarding_capacity BETWEEN 1 AND 50 AND appointment_capacity BETWEEN 1 AND 50);
ALTER TABLE pet_sitter_service ADD CONSTRAINT offering_pricing_valid CHECK (pricing_basis IN ('booking','pet') AND duration_minutes BETWEEN 15 AND 720);
ALTER TABLE booking_service ADD CONSTRAINT booking_line_valid CHECK (quantity>0 AND pet_multiplier>0 AND unit_price>=0 AND line_total>=0 AND starts_at<ends_at);
ALTER TABLE message ADD COLUMN booking_id BIGINT;
ALTER TABLE message ADD CONSTRAINT message_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES booking(booking_id) ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX message_booking_id_sent_date_idx ON message(booking_id,sent_date);
ALTER TABLE booking DROP CONSTRAINT IF EXISTS booking_status_check;
ALTER TABLE booking ADD CONSTRAINT booking_status_check CHECK (status IN ('pending','confirmed','in_progress','completed','cancelled','rejected')) NOT VALID;
ALTER TABLE booking VALIDATE CONSTRAINT booking_status_check;
COMMIT;
