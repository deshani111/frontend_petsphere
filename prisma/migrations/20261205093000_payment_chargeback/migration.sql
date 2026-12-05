ALTER TABLE payment DROP CONSTRAINT IF EXISTS payment_status_check;
ALTER TABLE payment ADD CONSTRAINT payment_status_check CHECK(status IN ('pending','processing','completed','paid','failed','cancelled','refunded','chargeback'));
