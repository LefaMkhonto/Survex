ALTER TABLE "quote_line_items" ADD COLUMN "quantity" numeric(10, 2) DEFAULT '1.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "quote_line_items" ADD COLUMN "unit_price" numeric(10, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "quote_line_items" ADD COLUMN "line_total" numeric(10, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "service_milestones" ADD COLUMN "expected_date" timestamp with time zone;--> statement-breakpoint
UPDATE "quote_line_items"
SET "quantity" = '1.00',
    "unit_price" = COALESCE("amount", '0.00'),
    "line_total" = COALESCE("amount", '0.00')
WHERE "line_total" = '0.00';