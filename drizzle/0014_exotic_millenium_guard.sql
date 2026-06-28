ALTER TABLE "tradesafe_reconciliation_jobs" ADD COLUMN IF NOT EXISTS "transaction_id" text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tradesafe_jobs_transaction_id_idx" ON "tradesafe_reconciliation_jobs" USING btree ("transaction_id");