ALTER TABLE booking ADD COLUMN completed_at TIMESTAMP(6);

CREATE TABLE sitter_earning (
  earning_id BIGSERIAL PRIMARY KEY,
  payment_id BIGINT NOT NULL UNIQUE REFERENCES payment(payment_id) ON DELETE RESTRICT,
  booking_id BIGINT NOT NULL REFERENCES booking(booking_id) ON DELETE RESTRICT,
  sitter_id BIGINT NOT NULL REFERENCES pet_sitter(sitter_id) ON DELETE RESTRICT,
  gross_amount DECIMAL(10,2) NOT NULL,
  commission_bps INTEGER NOT NULL,
  commission_amount DECIMAL(10,2) NOT NULL,
  gateway_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
  sitter_amount DECIMAL(10,2) NOT NULL,
  refunded_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  earning_adjustment DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency VARCHAR(3) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  available_at TIMESTAMP(6),
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT sitter_earning_status_check CHECK (status IN ('PENDING','ON_HOLD','AVAILABLE','PAID','REVERSED')),
  CONSTRAINT sitter_earning_amount_check CHECK (gross_amount > 0 AND commission_bps BETWEEN 0 AND 10000 AND commission_amount >= 0 AND gateway_fee >= 0 AND sitter_amount >= 0 AND refunded_amount >= 0 AND earning_adjustment >= 0 AND refunded_amount <= gross_amount AND earning_adjustment <= sitter_amount)
);
CREATE INDEX sitter_earning_sitter_id_status_idx ON sitter_earning(sitter_id,status);
CREATE INDEX sitter_earning_booking_id_idx ON sitter_earning(booking_id);

CREATE TABLE sitter_payout (
  payout_id BIGSERIAL PRIMARY KEY,
  earning_id BIGINT NOT NULL UNIQUE REFERENCES sitter_earning(earning_id) ON DELETE RESTRICT,
  sitter_id BIGINT NOT NULL REFERENCES pet_sitter(sitter_id) ON DELETE RESTRICT,
  amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
  currency VARCHAR(3) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','PROCESSING','COMPLETED','FAILED','CANCELLED')),
  bank_reference VARCHAR(150) UNIQUE,
  transfer_date TIMESTAMP(6),
  notes VARCHAR(1000),
  created_by BIGINT NOT NULL,
  confirmed_by BIGINT,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT sitter_payout_completion_check CHECK (status <> 'COMPLETED' OR (bank_reference IS NOT NULL AND transfer_date IS NOT NULL AND confirmed_by IS NOT NULL))
);
CREATE INDEX sitter_payout_sitter_id_status_idx ON sitter_payout(sitter_id,status);

CREATE TABLE booking_dispute (
  dispute_id BIGSERIAL PRIMARY KEY,
  booking_id BIGINT NOT NULL REFERENCES booking(booking_id) ON DELETE RESTRICT,
  payment_id BIGINT NOT NULL REFERENCES payment(payment_id) ON DELETE RESTRICT,
  owner_id BIGINT NOT NULL REFERENCES pet_owner(owner_id) ON DELETE RESTRICT,
  sitter_id BIGINT NOT NULL REFERENCES pet_sitter(sitter_id) ON DELETE RESTRICT,
  reason VARCHAR(50) NOT NULL,
  description VARCHAR(4000) NOT NULL,
  evidence JSONB,
  sitter_response VARCHAR(4000),
  admin_decision VARCHAR(50),
  resolution_notes VARCHAR(4000),
  refund_amount DECIMAL(10,2),
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','UNDER_REVIEW','RESOLVED','REJECTED','CLOSED')),
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP(6)
);
CREATE INDEX booking_dispute_booking_id_status_idx ON booking_dispute(booking_id,status);
CREATE INDEX booking_dispute_sitter_id_status_idx ON booking_dispute(sitter_id,status);
CREATE UNIQUE INDEX booking_dispute_one_active_per_booking ON booking_dispute(booking_id) WHERE status IN ('OPEN','UNDER_REVIEW');

CREATE TABLE payment_refund (
  refund_id BIGSERIAL PRIMARY KEY,
  payment_id BIGINT NOT NULL REFERENCES payment(payment_id) ON DELETE RESTRICT,
  dispute_id BIGINT REFERENCES booking_dispute(dispute_id) ON DELETE RESTRICT,
  amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
  currency VARCHAR(3) NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('APPROVED','PROCESSING','COMPLETED','FAILED','CANCELLED')),
  method VARCHAR(30) NOT NULL DEFAULT 'MANUAL_PAYHERE',
  gateway_reference VARCHAR(150) UNIQUE,
  requested_by BIGINT NOT NULL,
  confirmed_by BIGINT,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP(6),
  CONSTRAINT payment_refund_completion_check CHECK (status <> 'COMPLETED' OR (gateway_reference IS NOT NULL AND completed_at IS NOT NULL AND confirmed_by IS NOT NULL))
);
CREATE INDEX payment_refund_payment_id_status_idx ON payment_refund(payment_id,status);
CREATE UNIQUE INDEX payment_refund_one_open_per_payment ON payment_refund(payment_id) WHERE status IN ('APPROVED','PROCESSING');

CREATE TABLE finance_audit (
  audit_id BIGSERIAL PRIMARY KEY,
  actor_user_id BIGINT,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id BIGINT NOT NULL,
  details JSONB,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX finance_audit_entity_type_entity_id_created_at_idx ON finance_audit(entity_type,entity_id,created_at);
