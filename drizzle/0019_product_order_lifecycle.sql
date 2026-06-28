-- Add message_type column to escrow_transaction_messages
ALTER TABLE "escrow_transaction_messages" ADD COLUMN "message_type" text NOT NULL DEFAULT 'system';
--> statement-breakpoint

-- Rename order status values to match product lifecycle spec
UPDATE "orders" SET "status" = 'payment_pending' WHERE "status" = 'pending';
--> statement-breakpoint
UPDATE "orders" SET "status" = 'funds_received' WHERE "status" = 'initiated';
--> statement-breakpoint
UPDATE "orders" SET "status" = 'pending_confirmation' WHERE "status" = 'delivered';
--> statement-breakpoint
UPDATE "orders" SET "status" = 'funds_released' WHERE "status" = 'completed';
