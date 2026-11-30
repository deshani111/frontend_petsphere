BEGIN;
ALTER TABLE payment ADD COLUMN gateway_order_id VARCHAR(100), ADD COLUMN gateway_payment_id VARCHAR(100), ADD COLUMN currency VARCHAR(3) NOT NULL DEFAULT 'LKR', ADD COLUMN gateway_status VARCHAR(4), ADD COLUMN verified_at TIMESTAMP(6), ADD COLUMN customer JSONB;
CREATE UNIQUE INDEX payment_gateway_order_id_key ON payment(gateway_order_id);
CREATE UNIQUE INDEX payment_gateway_payment_id_key ON payment(gateway_payment_id);

ALTER TABLE payment DROP CONSTRAINT IF EXISTS payment_status_check;
ALTER TABLE payment ADD CONSTRAINT payment_status_check CHECK(status IN ('pending','processing','completed','paid','failed','cancelled','refunded')) NOT VALID;
ALTER TABLE payment VALIDATE CONSTRAINT payment_status_check;

COMMIT;
