ALTER TABLE sitter_payout DROP CONSTRAINT IF EXISTS sitter_payout_earning_id_key;
DROP INDEX IF EXISTS sitter_payout_earning_id_key;
CREATE INDEX sitter_payout_earning_id_idx ON sitter_payout(earning_id);
CREATE UNIQUE INDEX sitter_payout_one_active_per_earning ON sitter_payout(earning_id) WHERE status IN ('REQUESTED','PROCESSING','COMPLETED');
