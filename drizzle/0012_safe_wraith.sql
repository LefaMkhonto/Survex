CREATE TABLE "escrow_transaction_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "escrow_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_kind" text DEFAULT 'product' NOT NULL,
	"buyer_id" uuid NOT NULL,
	"seller_id" uuid NOT NULL,
	"business_id" uuid,
	"order_id" uuid,
	"quote_id" uuid,
	"milestone_id" uuid,
	"tradesafe_transaction_id" text NOT NULL,
	"tradesafe_allocation_id" text NOT NULL,
	"status" text DEFAULT 'INITIATED' NOT NULL,
	"dispute_count" integer DEFAULT 0 NOT NULL,
	"last_action_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivery_confirmed_at" timestamp with time zone,
	"cancellation_requested_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"arbitration_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "escrow_transactions_allocation_unique" UNIQUE("tradesafe_allocation_id"),
	CONSTRAINT "escrow_transactions_transaction_unique" UNIQUE("tradesafe_transaction_id")
);
--> statement-breakpoint
ALTER TABLE "escrow_transaction_messages" ADD CONSTRAINT "escrow_transaction_messages_transaction_id_escrow_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."escrow_transactions"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "escrow_transaction_messages" ADD CONSTRAINT "escrow_transaction_messages_sender_id_profiles_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD CONSTRAINT "escrow_transactions_buyer_id_profiles_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD CONSTRAINT "escrow_transactions_seller_id_profiles_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD CONSTRAINT "escrow_transactions_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD CONSTRAINT "escrow_transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD CONSTRAINT "escrow_transactions_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "escrow_transactions" ADD CONSTRAINT "escrow_transactions_milestone_id_service_milestones_id_fk" FOREIGN KEY ("milestone_id") REFERENCES "public"."service_milestones"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "escrow_transaction_messages_transaction_idx" ON "escrow_transaction_messages" USING btree ("transaction_id","created_at");--> statement-breakpoint
CREATE INDEX "escrow_transactions_status_idx" ON "escrow_transactions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "escrow_transactions_buyer_idx" ON "escrow_transactions" USING btree ("buyer_id");--> statement-breakpoint
CREATE INDEX "escrow_transactions_seller_idx" ON "escrow_transactions" USING btree ("seller_id");