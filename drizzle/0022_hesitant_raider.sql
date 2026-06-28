CREATE TABLE "arbitration_consent_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"escrow_transaction_id" uuid NOT NULL,
	"action_type" text NOT NULL,
	"admin_notes" text DEFAULT '',
	"admin_email" text NOT NULL,
	"buyer_consented_at" timestamp with time zone,
	"buyer_rejected_at" timestamp with time zone,
	"seller_consented_at" timestamp with time zone,
	"seller_rejected_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"executed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "arbitration_consent_requests" ADD CONSTRAINT "arbitration_consent_requests_escrow_transaction_id_escrow_transactions_id_fk" FOREIGN KEY ("escrow_transaction_id") REFERENCES "public"."escrow_transactions"("id") ON DELETE cascade ON UPDATE cascade;