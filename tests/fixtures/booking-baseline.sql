-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AdvertisementStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateTable
CREATE TABLE "admin" (
    "admin_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "admin_pkey" PRIMARY KEY ("admin_id")
);

-- CreateTable
CREATE TABLE "advertisement" (
    "ad_id" BIGSERIAL NOT NULL,
    "owner_id" BIGINT,
    "sitter_id" BIGINT,
    "title" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "price" DECIMAL(10,2),
    "photo_url" VARCHAR(255),
    "pet_type" VARCHAR(50),
    "pet_name" VARCHAR(100),
    "breed" VARCHAR(100),
    "age" VARCHAR(50),
    "gender" VARCHAR(30),
    "vaccinated" BOOLEAN NOT NULL DEFAULT false,
    "microchipped" BOOLEAN NOT NULL DEFAULT false,
    "house_trained" BOOLEAN NOT NULL DEFAULT false,
    "good_with_children" BOOLEAN NOT NULL DEFAULT false,
    "good_with_other_pets" BOOLEAN NOT NULL DEFAULT false,
    "special_care_needed" BOOLEAN NOT NULL DEFAULT false,
    "status" "AdvertisementStatus" NOT NULL DEFAULT 'pending',
    "rejection_reason" TEXT,
    "reviewed_by" BIGINT,
    "reviewed_at" TIMESTAMP(6),
    "created_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "advertisement_pkey" PRIMARY KEY ("ad_id")
);

-- CreateTable
CREATE TABLE "advertisement_photo" (
    "photo_id" BIGSERIAL NOT NULL,
    "ad_id" BIGINT NOT NULL,
    "photo_url" VARCHAR(255) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "advertisement_photo_pkey" PRIMARY KEY ("photo_id")
);

-- CreateTable
CREATE TABLE "blog_post" (
    "blog_id" BIGSERIAL NOT NULL,
    "author_user_id" BIGINT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "content" TEXT,
    "medical_notes" TEXT,
    "created_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blog_post_pkey" PRIMARY KEY ("blog_id")
);

-- CreateTable
CREATE TABLE "booking" (
    "booking_id" BIGSERIAL NOT NULL,
    "owner_id" BIGINT NOT NULL,
    "sitter_id" BIGINT,
    "pet_id" BIGINT NOT NULL,
    "service_type_id" BIGINT,
    "start_date" DATE,
    "end_date" DATE,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "total_amount" DECIMAL(10,2),
    "notes" TEXT,
    "booking_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_pkey" PRIMARY KEY ("booking_id")
);

-- CreateTable
CREATE TABLE "item" (
    "item_id" BIGSERIAL NOT NULL,
    "description" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "item_pkey" PRIMARY KEY ("item_id")
);

-- CreateTable
CREATE TABLE "message" (
    "message_id" BIGSERIAL NOT NULL,
    "sender_id" BIGINT NOT NULL,
    "receiver_id" BIGINT NOT NULL,
    "message_text" TEXT NOT NULL,
    "sent_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_read" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "message_pkey" PRIMARY KEY ("message_id")
);

-- CreateTable
CREATE TABLE "notification" (
    "notification_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "type" VARCHAR(50),
    "message" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("notification_id")
);

-- CreateTable
CREATE TABLE "order_item" (
    "order_id" BIGINT NOT NULL,
    "item_id" BIGINT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "order_item_pkey" PRIMARY KEY ("order_id","item_id")
);

-- CreateTable
CREATE TABLE "orders" (
    "order_id" BIGSERIAL NOT NULL,
    "owner_id" BIGINT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "order_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "payment" (
    "payment_id" BIGSERIAL NOT NULL,
    "booking_id" BIGINT,
    "amount" DECIMAL(10,2) NOT NULL,
    "payment_method" VARCHAR(50),
    "transaction_ref" VARCHAR(100),
    "invoice_number" VARCHAR(100),
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "payment_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("payment_id")
);

-- CreateTable
CREATE TABLE "pet" (
    "pet_id" BIGSERIAL NOT NULL,
    "owner_id" BIGINT NOT NULL,
    "pet_name" VARCHAR(100) NOT NULL,
    "species" VARCHAR(50),
    "breed" VARCHAR(100),
    "gender" VARCHAR(10),
    "age" INTEGER,
    "weight_kg" DECIMAL(5,2),
    "photo" VARCHAR(255),
    "medical_report" VARCHAR(255),
    "medical_notes" TEXT,
    "created_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pet_pkey" PRIMARY KEY ("pet_id")
);

-- CreateTable
CREATE TABLE "pet_owner" (
    "owner_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "emergency_contact" VARCHAR(50),
    "address" VARCHAR(255),
    "city" VARCHAR(100),

    CONSTRAINT "pet_owner_pkey" PRIMARY KEY ("owner_id")
);

-- CreateTable
CREATE TABLE "pet_sitter" (
    "sitter_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "address" VARCHAR(255),
    "bio" TEXT,
    "experience_years" INTEGER NOT NULL DEFAULT 0,
    "service_area" VARCHAR(150),
    "pet_preferences" TEXT,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "avg_rating" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "earning_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "professional_title" VARCHAR(150),
    "profile_image" VARCHAR(500),
    "notifications_enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "pet_sitter_pkey" PRIMARY KEY ("sitter_id")
);

-- CreateTable
CREATE TABLE "sitter_verification_document" (
    "document_id" BIGSERIAL NOT NULL,
    "sitter_id" BIGINT NOT NULL,
    "document_type" VARCHAR(20) NOT NULL,
    "file_url" VARCHAR(500) NOT NULL,
    "submitted_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(6),

    CONSTRAINT "sitter_verification_document_pkey" PRIMARY KEY ("document_id")
);

-- CreateTable
CREATE TABLE "sitter_availability" (
    "availability_id" BIGSERIAL NOT NULL,
    "sitter_id" BIGINT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "start_time" VARCHAR(5) NOT NULL DEFAULT '09:00',
    "end_time" VARCHAR(5) NOT NULL DEFAULT '17:00',
    "is_available" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "sitter_availability_pkey" PRIMARY KEY ("availability_id")
);

-- CreateTable
CREATE TABLE "sitter_unavailable_date" (
    "unavailable_date_id" BIGSERIAL NOT NULL,
    "sitter_id" BIGINT NOT NULL,
    "unavailable_date" DATE NOT NULL,
    "reason" VARCHAR(255),

    CONSTRAINT "sitter_unavailable_date_pkey" PRIMARY KEY ("unavailable_date_id")
);

-- CreateTable
CREATE TABLE "pet_sitter_service" (
    "sitter_id" BIGINT NOT NULL,
    "service_type_id" BIGINT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "pricing_unit" VARCHAR(50) NOT NULL DEFAULT 'session',
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "pet_sitter_service_pkey" PRIMARY KEY ("sitter_id","service_type_id")
);

-- CreateTable
CREATE TABLE "premium" (
    "premium_id" BIGSERIAL NOT NULL,
    "owner_id" BIGINT NOT NULL,
    "plan_id" BIGINT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,

    CONSTRAINT "premium_pkey" PRIMARY KEY ("premium_id")
);

-- CreateTable
CREATE TABLE "premium_plan" (
    "plan_id" BIGSERIAL NOT NULL,
    "plan_name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "duration" INTEGER NOT NULL,

    CONSTRAINT "premium_plan_pkey" PRIMARY KEY ("plan_id")
);

-- CreateTable
CREATE TABLE "review" (
    "review_id" BIGSERIAL NOT NULL,
    "owner_id" BIGINT,
    "sitter_id" BIGINT,
    "booking_id" BIGINT,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "review_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_pkey" PRIMARY KEY ("review_id")
);

-- CreateTable
CREATE TABLE "service_type" (
    "service_type_id" BIGSERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,

    CONSTRAINT "service_type_pkey" PRIMARY KEY ("service_type_id")
);

-- CreateTable
CREATE TABLE "users" (
    "user_id" BIGSERIAL NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "full_name" VARCHAR(200) GENERATED ALWAYS AS ((((first_name)::text || ' '::text) || (last_name)::text)) STORED,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "phone_number" VARCHAR(20),
    "role" VARCHAR(20) NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "session_version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "EmailVerificationToken" (
    "id" BIGSERIAL NOT NULL,
    "userId" BIGINT NOT NULL,
    "tokenHash" VARCHAR(128) NOT NULL,
    "expiresAt" TIMESTAMP(6) NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailVerificationToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" BIGSERIAL NOT NULL,
    "userId" BIGINT NOT NULL,
    "tokenHash" VARCHAR(128) NOT NULL,
    "expiresAt" TIMESTAMP(6) NOT NULL,
    "usedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetRequest" (
    "id" BIGSERIAL NOT NULL,
    "emailHash" VARCHAR(128) NOT NULL,
    "ipHash" VARCHAR(128) NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" BIGINT,

    CONSTRAINT "PasswordResetRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admin_user_id_key" ON "admin"("user_id");

-- CreateIndex
CREATE INDEX "idx_admin_user_id" ON "admin"("user_id");

-- CreateIndex
CREATE INDEX "idx_advertisement_owner_id" ON "advertisement"("owner_id");

-- CreateIndex
CREATE INDEX "idx_advertisement_sitter_id" ON "advertisement"("sitter_id");

-- CreateIndex
CREATE INDEX "idx_advertisement_photo_ad_id" ON "advertisement_photo"("ad_id");

-- CreateIndex
CREATE INDEX "idx_blog_post_author" ON "blog_post"("author_user_id");

-- CreateIndex
CREATE INDEX "idx_booking_owner_id" ON "booking"("owner_id");

-- CreateIndex
CREATE INDEX "idx_booking_pet_id" ON "booking"("pet_id");

-- CreateIndex
CREATE INDEX "idx_booking_sitter_id" ON "booking"("sitter_id");

-- CreateIndex
CREATE INDEX "idx_message_receiver_id" ON "message"("receiver_id");

-- CreateIndex
CREATE INDEX "idx_message_sender_id" ON "message"("sender_id");

-- CreateIndex
CREATE INDEX "idx_notification_user_id" ON "notification"("user_id");

-- CreateIndex
CREATE INDEX "idx_order_item_item_id" ON "order_item"("item_id");

-- CreateIndex
CREATE INDEX "idx_orders_owner_id" ON "orders"("owner_id");

-- CreateIndex
CREATE INDEX "idx_payment_booking_id" ON "payment"("booking_id");

-- CreateIndex
CREATE INDEX "idx_pet_owner_id" ON "pet"("owner_id");

-- CreateIndex
CREATE UNIQUE INDEX "pet_owner_user_id_key" ON "pet_owner"("user_id");

-- CreateIndex
CREATE INDEX "idx_pet_owner_user_id" ON "pet_owner"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "pet_sitter_user_id_key" ON "pet_sitter"("user_id");

-- CreateIndex
CREATE INDEX "idx_pet_sitter_user_id" ON "pet_sitter"("user_id");

-- CreateIndex
CREATE INDEX "sitter_verification_document_sitter_id_idx" ON "sitter_verification_document"("sitter_id");

-- CreateIndex
CREATE UNIQUE INDEX "sitter_verification_document_sitter_id_document_type_key" ON "sitter_verification_document"("sitter_id", "document_type");

-- CreateIndex
CREATE UNIQUE INDEX "sitter_availability_sitter_id_weekday_key" ON "sitter_availability"("sitter_id", "weekday");

-- CreateIndex
CREATE UNIQUE INDEX "sitter_unavailable_date_sitter_id_unavailable_date_key" ON "sitter_unavailable_date"("sitter_id", "unavailable_date");

-- CreateIndex
CREATE INDEX "idx_premium_owner_id" ON "premium"("owner_id");

-- CreateIndex
CREATE INDEX "idx_premium_plan_id" ON "premium"("plan_id");

-- CreateIndex
CREATE INDEX "idx_review_owner_id" ON "review"("owner_id");

-- CreateIndex
CREATE INDEX "idx_review_sitter_id" ON "review"("sitter_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_number_key" ON "users"("phone_number");

-- CreateIndex
CREATE INDEX "idx_users_email" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "EmailVerificationToken_tokenHash_key" ON "EmailVerificationToken"("tokenHash");

-- CreateIndex
CREATE INDEX "idx_email_verification_token_user_id" ON "EmailVerificationToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "idx_password_reset_token_user_created" ON "PasswordResetToken"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "idx_password_reset_token_expires" ON "PasswordResetToken"("expiresAt");

-- CreateIndex
CREATE INDEX "idx_password_reset_request_email_created" ON "PasswordResetRequest"("emailHash", "createdAt");

-- CreateIndex
CREATE INDEX "idx_password_reset_request_ip_created" ON "PasswordResetRequest"("ipHash", "createdAt");

-- AddForeignKey
ALTER TABLE "admin" ADD CONSTRAINT "admin_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "advertisement" ADD CONSTRAINT "advertisement_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "pet_owner"("owner_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "advertisement" ADD CONSTRAINT "advertisement_sitter_id_fkey" FOREIGN KEY ("sitter_id") REFERENCES "pet_sitter"("sitter_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "advertisement_photo" ADD CONSTRAINT "advertisement_photo_ad_id_fkey" FOREIGN KEY ("ad_id") REFERENCES "advertisement"("ad_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "pet_owner"("owner_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_pet_id_fkey" FOREIGN KEY ("pet_id") REFERENCES "pet"("pet_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_service_type_id_fkey" FOREIGN KEY ("service_type_id") REFERENCES "service_type"("service_type_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_sitter_id_fkey" FOREIGN KEY ("sitter_id") REFERENCES "pet_sitter"("sitter_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_receiver_id_fkey" FOREIGN KEY ("receiver_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "item"("item_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("order_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "pet_owner"("owner_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("booking_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pet" ADD CONSTRAINT "pet_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "pet_owner"("owner_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pet_owner" ADD CONSTRAINT "pet_owner_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pet_sitter" ADD CONSTRAINT "pet_sitter_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "sitter_verification_document" ADD CONSTRAINT "sitter_verification_document_sitter_id_fkey" FOREIGN KEY ("sitter_id") REFERENCES "pet_sitter"("sitter_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sitter_availability" ADD CONSTRAINT "sitter_availability_sitter_id_fkey" FOREIGN KEY ("sitter_id") REFERENCES "pet_sitter"("sitter_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sitter_unavailable_date" ADD CONSTRAINT "sitter_unavailable_date_sitter_id_fkey" FOREIGN KEY ("sitter_id") REFERENCES "pet_sitter"("sitter_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pet_sitter_service" ADD CONSTRAINT "pet_sitter_service_service_type_id_fkey" FOREIGN KEY ("service_type_id") REFERENCES "service_type"("service_type_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pet_sitter_service" ADD CONSTRAINT "pet_sitter_service_sitter_id_fkey" FOREIGN KEY ("sitter_id") REFERENCES "pet_sitter"("sitter_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "premium" ADD CONSTRAINT "premium_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "pet_owner"("owner_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "premium" ADD CONSTRAINT "premium_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "premium_plan"("plan_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("booking_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "pet_owner"("owner_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_sitter_id_fkey" FOREIGN KEY ("sitter_id") REFERENCES "pet_sitter"("sitter_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "EmailVerificationToken" ADD CONSTRAINT "EmailVerificationToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PasswordResetRequest" ADD CONSTRAINT "PasswordResetRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE NO ACTION;

