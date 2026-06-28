# Survex — Project Context (for Claude)

TL;DR  
Survex is a Next.js + Drizzle ORM marketplace platform for businesses to onboard, create menu/listings (products & services), accept payments via TradeSafe, and manage orders, quotes and service conversations. This file gives a concise repo overview, run steps, dependencies, DB schema pointers and short code excerpts to provide Claude with enough context for deeper questions.

## Project Aim
- Multi-vendor marketplace focusing on product and service transactions.
- Businesses manage menus/sections and listings; customers browse, order products, or request service quotes.
- TradeSafe used for secure service escrow and milestone allocations.
- Supabase used for auth and storage (images).

## Quick Start / Run Commands
1. Install dependencies:
```bash
npm install
```
2. Apply DB migrations:
```bash
npx drizzle-kit push
# or
npx drizzle-kit migrate
```
3. Create Supabase storage buckets: `listing-images` and `business-images` (public or with appropriate read policies).
4. Start dev server:
```bash
npm run dev
```
5. Optional: run worker (TradeSafe jobs):
```bash
npm run worker
```

## Important Config & Environment Variables
- `DATABASE_URL` — Postgres connection (used by Drizzle).
- Supabase credentials: confirm presence of `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (or similar) in your `.env`.
- TradeSafe keys and webhook secret(s) — see `workers/` and `actions/` for exact env var usage.
- Storage buckets: `listing-images`, `business-images`.

## Key Files & Configs
- `package.json` — dependencies & scripts.
- `drizzle.config.ts` — Drizzle config points at `src/db/schema.ts`.
- `src/db/schema.ts` — main Drizzle schema (source of truth).
- `drizzle/` — SQL migration files (0000 → 0011).
- `app/` — Next App Router pages & routes.
- `actions/` — server actions (auth, create-listing, checkout, payments).
- `workers/` — background worker for TradeSafe reconciliation/jobs.
- `lib/get-current-user.ts` — auth helper example.

## package.json (short excerpt)
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "worker": "ts-node workers/tradesafe-worker.ts"
  },
  "dependencies": {
    "next": "16.1.6",
    "react": "19.2.3",
    "drizzle-orm": "^0.45.1",
    "postgres": "^3.4.8",
    "@supabase/supabase-js": "^2.97.0",
    "react-hook-form": "^7.71.2",
    "zod": "^4.3.6",
    "tailwindcss": "^4"
  },
  "devDependencies": {
    "drizzle-kit": "^0.31.9",
    "ts-node": "^10.9.2",
    "typescript": "^5.9.3"
  }
}
```

## `drizzle.config.ts` (excerpt)
```ts
import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";
dotenv.config();

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

## DB Schema Summary (main tables & purpose)
- `profiles` — user accounts (synced with Supabase auth). Contains personal data and flags (`business_owner`, onboarding flags).
- `businesses` — vendor records (name, categories array, delivery, logos, linked to `profiles`).
- `business_sections` — menu sections per business.
- `listing` — items (products/services), pricing, images, customisation JSON, `business_section_id`.
- `orders` — product orders with TradeSafe IDs for product/service flows and delivery fields.
- `service_transactions` — service payment lifecycle (pending → completed).
- `product_cart` — shopping cart with `selected_customisations`, `calculated_unit_price`, `line_total`.
- `categories`, `subcategories` — hierarchical categories.
- `service_conversations`, `service_messages` — chat and messaging for service flows.
- `quotes`, `quote_line_items`, `service_milestones`, `service_milestone_allocations` — quoting and milestone allocations for TradeSafe.
- `tradesafe_event_logs`, `tradesafe_reconciliation_jobs` — webhook/event logs and delayed reconciliation jobs.
- `listing_views`, `cost_items`, `cost_entries`, `reviews`, `analytics_daily_rollups` — analytics and business cost/review features.

## Example schema excerpts

`profiles` (excerpt):
```ts
export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  email: varchar("email", { length: 255 }).unique(),
  tradesafe_token: text("tradesafe_token").default(""),
  name: text("name").default(""),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow(),
});
```

`businesses` (excerpt):
```ts
export const businesses = pgTable("businesses", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  category: text("category").array().notNull(),
  description: text("description").default(""),
  header_image: text("header_image").default(""),
  profiles_id: uuid("profiles_id").references(() => profiles.id, { onDelete: "cascade" }),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});
```

`listing` (excerpt):
```ts
export const listing = pgTable("listing", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  type: text("type").notNull(),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  images: text("images").array().notNull().default([]),
  customisation_groups: jsonb("customisation_groups").notNull().default([]),
  business_section_id: uuid("business_section_id").references(() => business_sections.id),
  business_id: uuid("business_id").references(() => businesses.id),
  availability: boolean("availability").default(true).notNull(),
});
```

## Migrations
- `drizzle/` contains SQL migration files (e.g., `0000_...` → `0011_...`) covering initial schema and later additions (quotes, milestones, service messages, storage policy).
- Use:
```bash
npx drizzle-kit push
```
to apply migrations to DB in `DATABASE_URL`.

## How components interact (high-level flow)
- Auth via Supabase — `profiles` sync with auth users (trigger).
- Businesses create `business_sections` and `listing` entries for menus.
- Customers add items to `product_cart` and create `orders` (product flow).
- Service flows use `service_conversations` → `quotes` → `service_milestones` and TradeSafe allocations.
- `workers/tradesafe-worker.ts` processes delayed jobs and reconciliations.

## Developer Notes & Caveats
- Confirm exact env var names for Supabase and TradeSafe used across the repo.
- Ensure `listing-images` and `business-images` buckets exist before uploading images.
- Some schema fields are labeled "NEW - requires migration" — run migrations and verify DB schema matches `src/db/schema.ts`.
- Check `actions/` (e.g., `create-listing.ts`, `product-checkout.ts`, `handle-payment-success.ts`) for server-side flow examples and ENV usage.
- The `worker` script uses `ts-node` to run long-running TradeSafe job queue.

## Suggested prompts to run in Claude
- "Summarize how service quotes and TradeSafe allocations are represented in the DB and list the handlers that touch them."
- "List all files referencing `tradesafe_transaction_id` and explain each usage."
- "Identify environment variables referenced in `workers/` and `actions/` that are not documented."

---

If you want this written into the repository at `docs/claude-context.md`, it has been created. You can request edits or additions.
