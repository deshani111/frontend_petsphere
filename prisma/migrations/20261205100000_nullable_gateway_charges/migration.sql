ALTER TABLE sitter_earning ALTER COLUMN gateway_fee DROP DEFAULT;
ALTER TABLE sitter_earning ALTER COLUMN gateway_fee DROP NOT NULL;
ALTER TABLE sitter_earning ADD COLUMN other_charges DECIMAL(10,2);
ALTER TABLE sitter_earning ADD CONSTRAINT sitter_earning_other_charges_check CHECK (other_charges IS NULL OR other_charges >= 0);
