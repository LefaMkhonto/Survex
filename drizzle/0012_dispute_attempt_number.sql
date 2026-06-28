ALTER TABLE escrow_transactions
ADD COLUMN IF NOT EXISTS dispute_attempt_number integer NOT NULL DEFAULT 0;
