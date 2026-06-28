ALTER TABLE "quote_line_items" ADD COLUMN IF NOT EXISTS "quantity" numeric(10, 2) DEFAULT '1.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "quote_line_items" ADD COLUMN IF NOT EXISTS "unit_price" numeric(10, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "quote_line_items" ADD COLUMN IF NOT EXISTS "line_total" numeric(10, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "service_milestones" ADD COLUMN IF NOT EXISTS "expected_date" timestamp with time zone;--> statement-breakpoint