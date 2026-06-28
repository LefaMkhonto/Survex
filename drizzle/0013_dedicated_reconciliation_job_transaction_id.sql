ALTER TABLE "tradesafe_reconciliation_jobs" ADD COLUMN "transaction_id" text NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE INDEX "tradesafe_jobs_transaction_id_idx" ON "tradesafe_reconciliation_jobs" USING btree ("transaction_id");
