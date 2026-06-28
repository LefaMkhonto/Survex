ALTER TABLE "orders" ADD COLUMN "tracking_number" text DEFAULT '';
ALTER TABLE "orders" ADD COLUMN "courier_name" text DEFAULT '';
ALTER TABLE "orders" ADD COLUMN "tracking_link" text DEFAULT '';
ALTER TABLE "orders" ADD COLUMN "delivery_notes" text DEFAULT '';
ALTER TABLE "orders" ADD COLUMN "estimated_delivery_date" timestamptz;
ALTER TABLE "orders" ADD COLUMN "in_transit_at" timestamptz;
