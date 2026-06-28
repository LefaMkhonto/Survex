ALTER TABLE "listing" ADD COLUMN IF NOT EXISTS "images" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "listing" ADD COLUMN IF NOT EXISTS "pricing_type" text DEFAULT 'from' NOT NULL;--> statement-breakpoint
ALTER TABLE "listing" ADD COLUMN IF NOT EXISTS "rate_amount" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "listing" ADD COLUMN IF NOT EXISTS "rate_unit" text DEFAULT '';--> statement-breakpoint
ALTER TABLE "listing" ADD COLUMN IF NOT EXISTS "price_from" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "listing" ADD COLUMN IF NOT EXISTS "base_price" numeric(10, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "listing" ADD COLUMN IF NOT EXISTS "customisation_groups" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint

UPDATE "listing"
SET
  "images" = CASE
    WHEN COALESCE("image_url", '') = '' THEN '{}'::text[]
    ELSE ARRAY["image_url"]
  END,
  "pricing_type" = COALESCE(NULLIF("pricing_type", ''), 'from'),
  "base_price" = COALESCE("base_price", "price", 0),
  "price_from" = CASE
    WHEN "type" = 'service' THEN COALESCE("price_from", "price", 0)
    ELSE "price_from"
  END,
  "rate_amount" = CASE
    WHEN "type" = 'service' AND "pricing_type" = 'rate' THEN COALESCE("rate_amount", "price", 0)
    ELSE "rate_amount"
  END
WHERE TRUE;--> statement-breakpoint

ALTER TABLE "product_cart" ADD COLUMN IF NOT EXISTS "customization_key" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "product_cart" ADD COLUMN IF NOT EXISTS "selected_customisations" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "product_cart" ADD COLUMN IF NOT EXISTS "calculated_unit_price" numeric(10, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "product_cart" ADD COLUMN IF NOT EXISTS "line_total" numeric(10, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint

ALTER TABLE "product_cart" DROP CONSTRAINT IF EXISTS "product_cart_profile_listing_unique";--> statement-breakpoint
ALTER TABLE "product_cart" ADD CONSTRAINT "product_cart_profile_listing_unique" UNIQUE("profile_id","listing_id","customization_key");--> statement-breakpoint

ALTER TABLE "service_messages" ADD COLUMN IF NOT EXISTS "image_urls" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint