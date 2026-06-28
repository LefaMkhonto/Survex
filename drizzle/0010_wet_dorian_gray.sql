CREATE TABLE "tradesafe_reconciliation_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"allocation_id" uuid NOT NULL,
	"tradesafe_allocation_id" text NOT NULL,
	"quote_id" uuid NOT NULL,
	"run_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 5 NOT NULL,
	"last_error" text DEFAULT '',
	"locked_at" timestamp with time zone,
	"locked_by" text,
	"result" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "service_milestone_allocations" ALTER COLUMN "state" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "service_milestone_allocations" ALTER COLUMN "state" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tradesafe_reconciliation_jobs" ADD CONSTRAINT "tradesafe_reconciliation_jobs_allocation_id_service_milestone_allocations_id_fk" FOREIGN KEY ("allocation_id") REFERENCES "public"."service_milestone_allocations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "tradesafe_reconciliation_jobs" ADD CONSTRAINT "tradesafe_reconciliation_jobs_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "tradesafe_jobs_run_at_status_idx" ON "tradesafe_reconciliation_jobs" USING btree ("run_at","status");--> statement-breakpoint
CREATE INDEX "tradesafe_jobs_allocation_id_idx" ON "tradesafe_reconciliation_jobs" USING btree ("allocation_id");--> statement-breakpoint
CREATE INDEX "tradesafe_jobs_status_idx" ON "tradesafe_reconciliation_jobs" USING btree ("status");