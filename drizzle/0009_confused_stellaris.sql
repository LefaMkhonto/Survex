CREATE TABLE "tradesafe_event_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" text DEFAULT '' NOT NULL,
	"event_type" text DEFAULT '' NOT NULL,
	"source" text DEFAULT 'webhook' NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"processing_status" text DEFAULT 'pending' NOT NULL,
	"error" text DEFAULT '' NOT NULL,
	"processed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "product_cart" DROP CONSTRAINT "product_cart_profile_listing_unique";--> statement-breakpoint
ALTER TABLE "service_milestone_allocations" ADD COLUMN "last_synced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "product_cart" ADD CONSTRAINT "product_cart_profile_listing_unique" UNIQUE("profile_id","listing_id","customization_key");