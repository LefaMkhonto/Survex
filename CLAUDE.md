# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Survex is a South African SME marketplace (think Bark.com) where businesses onboard, publish menus of **products** and **services**, and transact with customers. Payments run through **TradeSafe escrow**; auth and image storage run through **Supabase**. All monetary values are in South African Rand (ZAR).

The repo root is the `survex/` subdirectory — run all commands from there.

## Commands

```bash
npm run dev          # Next.js dev server (Turbopack) at http://localhost:3000
npm run build        # production build
npm run start        # serve production build
npm run lint         # eslint (eslint-config-next)
npm run worker       # run the TradeSafe background worker (tsx workers/tradesafe-worker.ts)
npx tsc --noEmit     # typecheck only — there is no test script in this repo

# Database (Drizzle + Postgres)
npx drizzle-kit push      # push schema in src/db/schema.ts to DATABASE_URL
npx drizzle-kit generate  # generate a SQL migration into drizzle/
npx drizzle-kit migrate   # apply generated migrations
```

There is **no test runner** configured. "Done" means `npm run build` and `npx tsc --noEmit` pass clean — run them before declaring a task complete.

## Versions that matter (verify against package.json before generating code)

- **Next.js 16, React 19, App Router.** Route handlers and pages receive `params` as a **Promise** — always `await params` before reading fields like `orderId`. `components.json` sets `rsc: false`.
- **recharts 2.x** — match shadcn chart snippets to the recharts 2 API, not 3.
- **Tailwind v4** (no `tailwind.config`; configured via `app/globals.css` and `@tailwindcss/postcss`).
- **Zod v4**, **react-hook-form** with `@hookform/resolvers`. Validation schemas live in `validation/`.
- Path alias: `@/*` maps to the project root (so `@/src/db`, `@/lib/utils`, `@/components/ui`).

## Architecture

### Two top-level code trees

- **`app/`, `actions/`, `components/`, `lib/`, `validation/`** — the Next.js application (UI, server actions, client helpers).
- **`src/`** — backend/domain layer: `src/db` (Drizzle client + schema), `src/graphql` (TradeSafe GraphQL calls), `src/domains/tradesafe` (job repo + scheduler), `src/lib` (escrow, money, milestone, tradesafe business logic).

`src/db/schema.ts` (~1300 lines) is the **single source of truth** for the database; `drizzle/` holds the generated SQL migrations. Verify exact table/column names here before writing queries — names don't always follow conventions.

### Data mutations

Server actions in `actions/*.ts` are the primary write path (checkout, listings, quotes, payments, messaging). API route handlers in `app/api/**` back dashboard/analytics reads, webhooks, disputes, and email triggers. Both import `db` from `@/src/db`.

### Auth & storage (Supabase)

`middleware.ts` calls `lib/supabase/middleware.ts` to refresh the session on every non-`/api`, non-static request. Server code reads the user via `lib/get-current-user*.ts` and `lib/supabase/server.ts`; client code uses `lib/supabase/client.ts`. `profiles` mirrors Supabase auth users. Image uploads expect the `listing-images` and `business-images` storage buckets to exist.

### Marketplace flows

- **Products:** `listing` → `product_cart` → `orders` (with delivery fields and TradeSafe IDs). See `actions/product-cart.ts`, `actions/product-checkout.ts`, `actions/product-orders.ts`.
- **Services:** `service_conversations`/`service_messages` → `quotes`/`quote_line_items` → `service_milestones` + `service_milestone_allocations` (one TradeSafe allocation per milestone).

### Custom escrow (the platform owns the lifecycle — read before touching)

TradeSafe **only holds funds**; the platform is the source of truth for state, disputes, delivery confirmation, and release/cancel decisions. Each `escrow_transactions` row maps to exactly **one** TradeSafe allocation, with `transaction_kind` of `product` or `service_milestone` (multi-stage services = multiple escrow rows). Internal states: `INITIATED`, `PENDING_CONFIRMATION`, `DISPUTED`, `AWAITING_SELLER_CANCEL`, `ARBITRATION`, `COMPLETED`, `CANCELLED`. Architecture is documented in `docs/custom-escrow-architecture.md` and the other `docs/*architecture*.md` / `docs/transaction-*.md` files.

### TradeSafe worker

`workers/tradesafe-worker.ts` is a long-running loop (`npm run worker`) that claims jobs from `tradesafe_reconciliation_jobs` via `src/domains/tradesafe/repositories/job-repo.ts`. It polls remote allocation state, runs timeout automations (auto-accept delivery after 24h, auto-cancel after 24h, escalate to arbitration after 3 disputes), and writes local state transitions around each TradeSafe GraphQL call in `src/graphql/mutations/`. Key invariant: local "negative"/terminal states (DISPUTED, CANCELLED, etc.) are authoritative — polling must not downgrade them back to INITIATED (see `shouldSkipPollStateSync`). The worker loads its dependencies via dynamic import **after** `dotenv` runs, so env vars are available.

### Important: do not modify the quote page, escrow logic, or TradeSafe integration unless explicitly asked. Extend existing page structure rather than rebuilding it.

## Environment

`.env` (loaded by Drizzle config and the worker) must provide at minimum:

- `DATABASE_URL` — Postgres connection for Drizzle
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (+ service role key for server operations)
- TradeSafe API credentials / webhook secrets (see `src/graphql/` and `src/lib/tradesafe-*.ts` for exact names)
- Resend API key for transactional emails (`app/api/emails/**`, `components/emails/`)

Worker tuning vars (optional): `TRADESAFE_WORKER_ID`, `TRADESAFE_WORKER_BATCH_SIZE`, `TRADESAFE_WORKER_SLEEP_MS`, `TRADESAFE_WORKER_RETRY_BACKOFF_MS`.

## Conventions

- Components: shadcn/ui (`radix-nova` style) in `components/ui`, lucide icons; feature components grouped under `components/{browse,dashboard,forms,emails,...}`.
- Money: use the helpers in `src/lib/money.ts` and `src/lib/fee-calculator.ts` — values are ZAR. When wiring checkout pricing, ensure non-customised items and additional costs propagate through to TradeSafe.
- Emails are React Email components rendered via `@react-email/render` and sent with Resend.
