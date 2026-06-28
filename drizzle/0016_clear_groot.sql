ALTER TABLE "escrow_transactions" ADD COLUMN "tradesafe_fixed_fee" numeric(10, 2) DEFAULT '5.00';--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD COLUMN "payment_processing_fee" numeric(10, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD COLUMN "vat_on_fees" numeric(10, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD COLUMN "platform_fee" numeric(10, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD COLUMN "total_payable" numeric(12, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD COLUMN "milestone_amount" numeric(12, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "service_milestone_allocations" ADD COLUMN "tradesafe_fixed_fee" numeric(10, 2) DEFAULT '5.00';--> statement-breakpoint
ALTER TABLE "service_milestone_allocations" ADD COLUMN "payment_processing_fee" numeric(10, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "service_milestone_allocations" ADD COLUMN "vat_on_fees" numeric(10, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "service_milestone_allocations" ADD COLUMN "platform_fee" numeric(10, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "service_milestone_allocations" ADD COLUMN "total_payable" numeric(12, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "service_milestone_allocations" ADD COLUMN "milestone_amount" numeric(12, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "tradesafe_reconciliation_jobs" ADD CONSTRAINT "tradesafe_job_dedup_idx" UNIQUE("allocation_id","job_type","status");