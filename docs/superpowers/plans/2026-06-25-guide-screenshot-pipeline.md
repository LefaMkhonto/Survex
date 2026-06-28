# Guide Screenshot Pipeline — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce repeatable Playwright screenshots for every `/guides/*` documentation page using fixed-ID demo seed data, without touching escrow logic, TradeSafe integration, or the existing DB schema.

**Architecture:** Three sequential scripts (`01-identities.ts`, `02-seed.ts`, `03-capture.ts`) under `scripts/guide-capture/`. Identities script patches Supabase auth metadata via admin API. Seed script inserts rows directly via Drizzle ORM using fixed UUIDs scoped to `DEMO.BUSINESS_ID` for clean teardown. Capture script signs in with `supabase-js`, replicates `@supabase/ssr` v0.8.0 cookie chunking to set browser sessions, mocks TradeSafe GraphQL routes, and captures PNGs.

**Tech Stack:** `tsx` (already installed), `drizzle-orm`, `@supabase/supabase-js`, `@supabase/ssr` v0.8.0, `@playwright/test` (to add), `dotenv`.

## Global Constraints

- All scripts run with `tsx` — use `import` syntax, not `require`.
- Read env vars from `.env` at the project root via `dotenv/config` import.
- Abort before any DB write if `DATABASE_URL` contains `prod` or `PROD` (case-insensitive guard).
- All seeded rows must use the fixed UUIDs from `constants.ts` — never call `crypto.randomUUID()` for seed rows.
- No TradeSafe mutations, no Resend calls, no action imports — only Drizzle inserts.
- `@supabase/ssr` version is **0.8.0** — match its exact cookie chunking format.
- Money values are ZAR, stored as strings in numeric columns (Drizzle returns strings for `numeric`).
- Playwright must run against `http://localhost:3000` — the dev server must be running separately.

---

## File Map

| Path | Action | Purpose |
|------|--------|---------|
| `scripts/guide-capture/constants.ts` | Create | DEMO identities + all fixed seed UUIDs |
| `scripts/guide-capture/01-identities.ts` | Create | Patch auth metadata + upsert profiles + business |
| `scripts/guide-capture/02-seed.ts` | Create | Insert all demo catalogue, order, service, dispute rows |
| `scripts/guide-capture/03-capture.ts` | Create | Playwright login + route mocks + screenshot loop |
| `scripts/guide-capture/README.md` | Create | Run order, prod-DB guard, manual shots |
| `app/guides/guide-shots.manifest.json` | Create | Shot id → route/state/as/viewport/caption index |
| `package.json` | Modify | Add `@playwright/test` devDep + 3 scripts |

---

## Task 1 — Project scaffolding

**Files:**
- Modify: `package.json`

**Interfaces:**
- Produces: `guide:seed`, `guide:seed:reset`, `guide:capture` npm scripts; `@playwright/test` devDependency

- [ ] **Step 1: Install `@playwright/test` and Playwright browsers**

```bash
cd "C:/Users/User/Desktop/Coding practice/Business/Survex/survex"
npm install --save-dev @playwright/test
npx playwright install chromium
```

Expected: `node_modules/@playwright/test` exists, chromium browser downloaded.

- [ ] **Step 2: Add scripts to `package.json`**

Open `package.json` and add to the `"scripts"` block:

```json
"guide:seed": "tsx scripts/guide-capture/01-identities.ts && tsx scripts/guide-capture/02-seed.ts",
"guide:seed:reset": "tsx scripts/guide-capture/01-identities.ts && tsx scripts/guide-capture/02-seed.ts --reset",
"guide:capture": "npx playwright test scripts/guide-capture/03-capture.ts --reporter=list"
```

- [ ] **Step 3: Create the scripts directory**

```bash
mkdir -p "C:/Users/User/Desktop/Coding practice/Business/Survex/survex/scripts/guide-capture"
mkdir -p "C:/Users/User/Desktop/Coding practice/Business/Survex/survex/public/guide-shots"
```

- [ ] **Step 4: Verify `tsx` is available**

```bash
npx tsx --version
```

Expected: prints a version number. If missing, run `npm install --save-dev tsx`.

---

## Task 2 — `constants.ts`

**Files:**
- Create: `scripts/guide-capture/constants.ts`

**Interfaces:**
- Produces: `DEMO` export used by all three scripts

- [ ] **Step 1: Write the file**

```typescript
// scripts/guide-capture/constants.ts
// Fixed identities — real Supabase auth users that exist in dev.
export const DEMO = {
  SELLER_PROFILE_ID: "2b9ab143-96a2-49e0-b38c-e154639bb38a", // mkhontolefa90@gmail.com
  BUYER_PROFILE_ID:  "344f7999-33ce-4b72-a2c7-78ff6d869604", // 2429621@students.wits.ac.za
  BUSINESS_ID:       "de70de70-0000-4000-8000-000000000001",
  PASSWORD:          "11111111",
} as const;

// All seed rows use IDs in the de70de70-… namespace for easy teardown.
export const SEED_IDS = {
  // Sections
  PRODUCT_SECTION:      "de70de70-0000-4000-8000-000000000010",
  SERVICE_SECTION:      "de70de70-0000-4000-8000-000000000011",

  // Listings
  PRODUCT_LISTING:      "de70de70-0000-4000-8000-000000000020",
  SERVICE_LISTING:      "de70de70-0000-4000-8000-000000000021",

  // Service form
  SERVICE_FORM:         "de70de70-0000-4000-8000-000000000030",
  FORM_FIELD_1:         "de70de70-0000-4000-8000-000000000031",
  FORM_FIELD_2:         "de70de70-0000-4000-8000-000000000032",
  FORM_FIELD_3:         "de70de70-0000-4000-8000-000000000033",

  // Product orders (5 orders covering all states)
  ORDER_IN_TRANSIT:     "de70de70-0000-4000-8000-000000000040",
  ORDER_DELIVERED:      "de70de70-0000-4000-8000-000000000041",
  ORDER_COMPLETED:      "de70de70-0000-4000-8000-000000000042",
  ORDER_DISPUTED:       "de70de70-0000-4000-8000-000000000043",
  ORDER_FROZEN:         "de70de70-0000-4000-8000-000000000044",

  // Order items (one per order)
  ITEM_IN_TRANSIT:      "de70de70-0000-4000-8000-000000000050",
  ITEM_DELIVERED:       "de70de70-0000-4000-8000-000000000051",
  ITEM_COMPLETED:       "de70de70-0000-4000-8000-000000000052",
  ITEM_DISPUTED:        "de70de70-0000-4000-8000-000000000053",
  ITEM_FROZEN:          "de70de70-0000-4000-8000-000000000054",

  // Escrow transactions for product orders
  ESCROW_IN_TRANSIT:    "de70de70-0000-4000-8000-000000000060",
  ESCROW_DELIVERED:     "de70de70-0000-4000-8000-000000000061",
  ESCROW_COMPLETED:     "de70de70-0000-4000-8000-000000000062",
  ESCROW_DISPUTED:      "de70de70-0000-4000-8000-000000000063",
  ESCROW_FROZEN:        "de70de70-0000-4000-8000-000000000064",

  // Escrow messages (dispute comments)
  DISPUTE_MSG:          "de70de70-0000-4000-8000-000000000070",
  FROZEN_MSG:           "de70de70-0000-4000-8000-000000000071",

  // Arbitration (linked to ESCROW_FROZEN)
  EVIDENCE_BUYER:       "de70de70-0000-4000-8000-000000000080",
  EVIDENCE_SELLER:      "de70de70-0000-4000-8000-000000000081",
  CONSENT_REQUEST:      "de70de70-0000-4000-8000-000000000082",

  // Service conversations
  CONVO_PENDING:        "de70de70-0000-4000-8000-000000000090", // quote pending
  CONVO_ACTIVE:         "de70de70-0000-4000-8000-000000000091", // quote accepted + milestones

  // Service messages
  SVC_MSG_1:            "de70de70-0000-4000-8000-0000000000a0",
  SVC_MSG_2:            "de70de70-0000-4000-8000-0000000000a1",
  SVC_MSG_3:            "de70de70-0000-4000-8000-0000000000a2",
  SVC_MSG_4:            "de70de70-0000-4000-8000-0000000000a3",

  // Quotes
  QUOTE_PENDING:        "de70de70-0000-4000-8000-0000000000b0",
  QUOTE_ACTIVE:         "de70de70-0000-4000-8000-0000000000b1",

  // Quote line items
  LINE_P1:              "de70de70-0000-4000-8000-0000000000c0",
  LINE_P2:              "de70de70-0000-4000-8000-0000000000c1",
  LINE_A1:              "de70de70-0000-4000-8000-0000000000c2",
  LINE_A2:              "de70de70-0000-4000-8000-0000000000c3",

  // Service milestones — QUOTE_PENDING (no allocations yet)
  MILE_P0:              "de70de70-0000-4000-8000-0000000000d0",
  MILE_P1:              "de70de70-0000-4000-8000-0000000000d1",
  MILE_P2:              "de70de70-0000-4000-8000-0000000000d2",

  // Service milestones — QUOTE_ACTIVE
  MILE_A0:              "de70de70-0000-4000-8000-0000000000d3", // completed
  MILE_A1:              "de70de70-0000-4000-8000-0000000000d4", // in_progress / PENDING_CONFIRMATION
  MILE_A2:              "de70de70-0000-4000-8000-0000000000d5", // pending / CREATED

  // Service milestone allocations (QUOTE_ACTIVE only)
  ALLOC_A0:             "de70de70-0000-4000-8000-0000000000e0", // FUNDS_RELEASED
  ALLOC_A1:             "de70de70-0000-4000-8000-0000000000e1", // PENDING_CONFIRMATION
  ALLOC_A2:             "de70de70-0000-4000-8000-0000000000e2", // CREATED

  // Escrow transactions for service milestones
  ESCROW_SVC0:          "de70de70-0000-4000-8000-0000000000f0", // COMPLETED
  ESCROW_SVC1:          "de70de70-0000-4000-8000-0000000000f1", // PENDING_CONFIRMATION
  ESCROW_SVC2:          "de70de70-0000-4000-8000-0000000000f2", // INITIATED
} as const;

// Fake TradeSafe IDs — unique strings that satisfy NOT NULL + unique constraints.
// product orders
export const TS_IDS = {
  TXN_IN_TRANSIT:  "demo-txn-00001",
  TXN_DELIVERED:   "demo-txn-00002",
  TXN_COMPLETED:   "demo-txn-00003",
  TXN_DISPUTED:    "demo-txn-00004",
  TXN_FROZEN:      "demo-txn-00005",
  TXN_SVC0:        "demo-txn-00006",
  TXN_SVC1:        "demo-txn-00007",
  TXN_SVC2:        "demo-txn-00008",

  ALLOC_IN_TRANSIT: "demo-alloc-00001",
  ALLOC_DELIVERED:  "demo-alloc-00002",
  ALLOC_COMPLETED:  "demo-alloc-00003",
  ALLOC_DISPUTED:   "demo-alloc-00004",
  ALLOC_FROZEN:     "demo-alloc-00005",
  ALLOC_SVC0:       "demo-alloc-00006",
  ALLOC_SVC1:       "demo-alloc-00007",
  ALLOC_SVC2:       "demo-alloc-00008",
} as const;
```

- [ ] **Step 2: Verify the file parses**

```bash
npx tsx --eval "import('./scripts/guide-capture/constants.ts').then(m => console.log('OK', Object.keys(m.SEED_IDS).length, 'IDs'))"
```

Expected: `OK 48 IDs` (or close — count the keys above).

---

## Task 3 — `01-identities.ts`

**Files:**
- Create: `scripts/guide-capture/01-identities.ts`

**Interfaces:**
- Consumes: `DEMO` from `constants.ts`
- Produces: auth user metadata patched + `profiles` rows + `businesses` row

- [ ] **Step 1: Write the file**

```typescript
// scripts/guide-capture/01-identities.ts
// Patches Supabase auth user_metadata and upserts profiles + business.
// Requires SUPABASE_SERVICE_ROLE_KEY. Run against dev only.
import "dotenv/config";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { profiles, businesses } from "../../src/db/schema.js";
import { DEMO, SEED_IDS } from "./constants.js";

// --- prod-DB guard ---
const dbUrl = process.env.DATABASE_URL ?? "";
if (/prod/i.test(dbUrl)) {
  console.error("ERROR: DATABASE_URL looks like production. Aborting.");
  process.exit(1);
}
const urlHost = new URL(dbUrl).hostname;
console.log("DB host:", urlHost);

const sql = postgres(dbUrl);
const db = drizzle(sql);

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

async function patchUser(
  userId: string,
  name: string,
  surname: string,
  phone_number: string,
) {
  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    user_metadata: { name, surname, phone_number },
    email_confirm: true,
  });
  if (error) throw new Error(`patchUser(${userId}): ${error.message}`);
  console.log(`✓ auth metadata patched for ${userId}`);
}

async function run() {
  // 1. Patch auth user_metadata so middleware completeness gate passes
  await patchUser(DEMO.SELLER_PROFILE_ID, "Lefa", "Mkhonto", "0611234567");
  await patchUser(DEMO.BUYER_PROFILE_ID, "Demo", "Buyer", "0729876543");

  // 2. Upsert seller profile
  await db
    .insert(profiles)
    .values({
      id: DEMO.SELLER_PROFILE_ID,
      email: "mkhontolefa90@gmail.com",
      name: "Lefa",
      surname: "Mkhonto",
      phone_number: "0611234567",
      business_owner: true,
      business_onboarded: true,
      customer_onboarded: false,
      street: "12 Jan Smuts Ave",
      city: "Johannesburg",
      town: "Braamfontein",
      province: "Gauteng",
      postalCode: "2001",
    })
    .onConflictDoUpdate({
      target: profiles.id,
      set: {
        name: "Lefa",
        surname: "Mkhonto",
        phone_number: "0611234567",
        business_owner: true,
        business_onboarded: true,
        street: "12 Jan Smuts Ave",
        city: "Johannesburg",
        town: "Braamfontein",
        province: "Gauteng",
        postalCode: "2001",
      },
    });
  console.log("✓ seller profile upserted");

  // 3. Upsert buyer profile
  await db
    .insert(profiles)
    .values({
      id: DEMO.BUYER_PROFILE_ID,
      email: "2429621@students.wits.ac.za",
      name: "Demo",
      surname: "Buyer",
      phone_number: "0729876543",
      business_owner: false,
      business_onboarded: false,
      customer_onboarded: true,
      street: "1 Jan Hofmeyr Rd",
      city: "Johannesburg",
      town: "Westville",
      province: "Gauteng",
      postalCode: "2092",
    })
    .onConflictDoUpdate({
      target: profiles.id,
      set: {
        name: "Demo",
        surname: "Buyer",
        phone_number: "0729876543",
        customer_onboarded: true,
        street: "1 Jan Hofmeyr Rd",
        city: "Johannesburg",
        town: "Westville",
        province: "Gauteng",
        postalCode: "2092",
      },
    });
  console.log("✓ buyer profile upserted");

  // 4. Upsert demo business
  await db
    .insert(businesses)
    .values({
      id: DEMO.BUSINESS_ID,
      name: "Demo Craft Co.",
      category: ["retail"],
      description: "Demo business for guide screenshots.",
      city: "Johannesburg",
      suburb: "Braamfontein",
      province: "Gauteng",
      delivery: true,
      delivery_fee: "65.00",
      profiles_id: DEMO.SELLER_PROFILE_ID,
    })
    .onConflictDoUpdate({
      target: businesses.id,
      set: {
        name: "Demo Craft Co.",
        delivery: true,
        delivery_fee: "65.00",
        profiles_id: DEMO.SELLER_PROFILE_ID,
      },
    });
  console.log("✓ business upserted:", DEMO.BUSINESS_ID);

  await sql.end();
  console.log("✓ 01-identities complete");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 2: Run and verify**

```bash
npx tsx scripts/guide-capture/01-identities.ts
```

Expected output:
```
DB host: <your-dev-db-host>
✓ auth metadata patched for 2b9ab143-...
✓ auth metadata patched for 344f7999-...
✓ seller profile upserted
✓ buyer profile upserted
✓ business upserted: de70de70-0000-4000-8000-000000000001
✓ 01-identities complete
```

Then sign in to the dev app as the seller at `http://localhost:3000/login` and confirm you land on the dashboard (not `/complete-profile`).

- [ ] **Step 3: Commit**

```bash
git add scripts/guide-capture/constants.ts scripts/guide-capture/01-identities.ts
git commit -m "feat(guide-capture): add constants + identity setup script"
```

---

## Task 4 — `02-seed.ts` (catalogue)

**Files:**
- Create: `scripts/guide-capture/02-seed.ts` (initial version — sections, listings, service form)

**Interfaces:**
- Consumes: `DEMO`, `SEED_IDS` from `constants.ts`
- Produces: `business_sections`, `listing`, `service_forms`, `service_form_fields` rows

Start the file with the reset + prod guard logic, then add catalogue rows. Later steps extend the same file.

- [ ] **Step 1: Write the reset + catalogue block**

```typescript
// scripts/guide-capture/02-seed.ts
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq, inArray } from "drizzle-orm";
import {
  businesses,
  business_sections,
  listing,
  orders,
  order_items,
  escrow_transactions,
  escrow_transaction_messages,
  service_conversations,
  service_messages,
  service_forms,
  service_form_fields,
  quotes,
  quote_line_items,
  service_milestones,
  service_milestone_allocations,
  arbitration_evidence,
  arbitration_consent_requests,
} from "../../src/db/schema.js";
import { DEMO, SEED_IDS, TS_IDS } from "./constants.js";

const dbUrl = process.env.DATABASE_URL ?? "";
if (/prod/i.test(dbUrl)) {
  console.error("ERROR: DATABASE_URL looks like production. Aborting.");
  process.exit(1);
}
console.log("DB host:", new URL(dbUrl).hostname);

const sql = postgres(dbUrl);
const db = drizzle(sql);

const RESET = process.argv.includes("--reset");

// ── helpers ──────────────────────────────────────────────────────────────────

const NOW = new Date().toISOString();
const PAST = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 86400_000).toISOString();

// Realistic ZAR fee snapshot for a R1 000 milestone
const FEES = {
  tradesafe_fixed_fee: "35.00",
  payment_processing_fee: "22.00",
  vat_on_fees: "8.54",
  platform_fee: "50.00",
  total_payable: "1115.54",
  milestone_amount: "1000.00",
};

// ── reset ────────────────────────────────────────────────────────────────────

async function reset() {
  console.log("Resetting all demo seed rows…");
  // Delete in reverse FK order. business_id cascade handles most children.
  await db
    .delete(businesses)
    .where(eq(businesses.id, DEMO.BUSINESS_ID));
  console.log("✓ reset complete");
}

// ── catalogue ─────────────────────────────────────────────────────────────────

async function seedCatalogue() {
  // Product section
  await db
    .insert(business_sections)
    .values({
      id: SEED_IDS.PRODUCT_SECTION,
      business_id: DEMO.BUSINESS_ID,
      name: "Handmade Goods",
      description: "Crafted by hand, shipped to your door.",
      type: "product",
      display_order: 0,
    })
    .onConflictDoNothing();

  // Service section
  await db
    .insert(business_sections)
    .values({
      id: SEED_IDS.SERVICE_SECTION,
      business_id: DEMO.BUSINESS_ID,
      name: "Custom Design Services",
      description: "Bespoke design work, milestone-based.",
      type: "service",
      display_order: 1,
    })
    .onConflictDoNothing();

  // Product listing with customisation_groups
  await db
    .insert(listing)
    .values({
      id: SEED_IDS.PRODUCT_LISTING,
      title: "Handcrafted Leather Wallet",
      type: "product",
      description: "Full-grain leather wallet, hand-stitched.",
      price: "350.00",
      base_price: "350.00",
      customisation_groups: [
        {
          id: "colour",
          name: "Colour",
          required: true,
          options: [
            { id: "tan", label: "Tan", priceModifier: 0 },
            { id: "black", label: "Black", priceModifier: 0 },
            { id: "cognac", label: "Cognac", priceModifier: 50 },
          ],
        },
        {
          id: "monogram",
          name: "Monogram",
          required: false,
          options: [
            { id: "none", label: "None", priceModifier: 0 },
            { id: "initials", label: "Add initials (+R80)", priceModifier: 80 },
          ],
        },
      ],
      pricing_type: "fixed",
      business_section_id: SEED_IDS.PRODUCT_SECTION,
      business_id: DEMO.BUSINESS_ID,
      availability: true,
      display_order: 0,
    })
    .onConflictDoNothing();

  // Service listing
  await db
    .insert(listing)
    .values({
      id: SEED_IDS.SERVICE_LISTING,
      title: "Brand Identity Design",
      type: "service",
      description: "Logo, colour palette, typography guide, and business card.",
      price: "3500.00",
      base_price: "3500.00",
      pricing_type: "from",
      business_section_id: SEED_IDS.SERVICE_SECTION,
      business_id: DEMO.BUSINESS_ID,
      availability: true,
      display_order: 0,
    })
    .onConflictDoNothing();

  // Service form
  await db
    .insert(service_forms)
    .values({
      id: SEED_IDS.SERVICE_FORM,
      listing_id: SEED_IDS.SERVICE_LISTING,
      section_id: SEED_IDS.SERVICE_SECTION,
      business_id: DEMO.BUSINESS_ID,
      title: "Brand Project Intake",
      description: "Tell us about your brand before we quote.",
      is_active: true,
    })
    .onConflictDoNothing();

  // Service form fields
  await db
    .insert(service_form_fields)
    .values([
      {
        id: SEED_IDS.FORM_FIELD_1,
        form_id: SEED_IDS.SERVICE_FORM,
        field_key: "industry",
        label: "What industry are you in?",
        field_type: "text",
        placeholder: "e.g. Fashion, Food, Tech",
        required: true,
        display_order: 0,
      },
      {
        id: SEED_IDS.FORM_FIELD_2,
        form_id: SEED_IDS.SERVICE_FORM,
        field_key: "style",
        label: "Describe your desired style",
        field_type: "textarea",
        placeholder: "Minimal, bold, earthy…",
        required: false,
        display_order: 1,
      },
      {
        id: SEED_IDS.FORM_FIELD_3,
        form_id: SEED_IDS.SERVICE_FORM,
        field_key: "deadline",
        label: "When do you need it by?",
        field_type: "text",
        placeholder: "e.g. 2 weeks, end of July",
        required: true,
        display_order: 2,
      },
    ])
    .onConflictDoNothing();

  console.log("✓ catalogue seeded");
}
```

- [ ] **Step 2: Add main() and run it with just catalogue**

Append to the same file:

```typescript
async function main() {
  if (RESET) await reset();
  await seedCatalogue();
  await sql.end();
  console.log("✓ 02-seed complete");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 3: Test catalogue seed**

```bash
npx tsx scripts/guide-capture/02-seed.ts
```

Expected: no errors, rows visible in Supabase dashboard under `business_sections` and `listing`.

---

## Task 5 — `02-seed.ts` (product orders + escrow)

**Files:**
- Modify: `scripts/guide-capture/02-seed.ts`

**Interfaces:**
- Consumes: `SEED_IDS`, `TS_IDS`, `FEES`, `DEMO`
- Produces: 5 `orders` rows + 5 `order_items` rows + 5 `escrow_transactions` rows + 2 `escrow_transaction_messages`

Replace the `main()` call at the bottom (temporarily added in Task 4) with the full function list added here, then put `main()` back at the very end.

- [ ] **Step 1: Add `seedProductOrders()` function**

Add before the `main()` function:

```typescript
async function seedProductOrders() {
  const baseOrder = {
    listing_ids: [SEED_IDS.PRODUCT_LISTING],
    profile_id: DEMO.BUYER_PROFILE_ID,
    business_id: DEMO.BUSINESS_ID,
    total_amount: "415.00",
    street: "1 Jan Hofmeyr Rd",
    city: "Johannesburg",
    town: "Westville",
    province: "Gauteng",
    postalCode: "2092",
  };

  // Order 1: in_transit — seller has dispatched
  await db
    .insert(orders)
    .values({
      id: SEED_IDS.ORDER_IN_TRANSIT,
      ...baseOrder,
      status: "in_transit",
      tradesafe_transaction_id: TS_IDS.TXN_IN_TRANSIT,
      tradesafe_allocation_id: TS_IDS.ALLOC_IN_TRANSIT,
      tracking_number: "CPT-234567",
      courier_name: "Dawn Wing",
      tracking_link: "https://tracking.example.com/CPT-234567",
      delivery_notes: "Leave at gate if no answer.",
      estimated_delivery_date: PAST(-3), // 3 days from now
      in_transit_at: PAST(1),
    })
    .onConflictDoNothing();

  await db
    .insert(order_items)
    .values({
      id: SEED_IDS.ITEM_IN_TRANSIT,
      order_id: SEED_IDS.ORDER_IN_TRANSIT,
      listing_id: SEED_IDS.PRODUCT_LISTING,
      quantity: 1,
      unit_price: "350.00",
      line_total: "350.00",
      selected_customisations: [
        { groupId: "colour", optionId: "tan", priceModifier: 0 },
      ],
    })
    .onConflictDoNothing();

  await db
    .insert(escrow_transactions)
    .values({
      id: SEED_IDS.ESCROW_IN_TRANSIT,
      transaction_kind: "product",
      buyer_id: DEMO.BUYER_PROFILE_ID,
      seller_id: DEMO.SELLER_PROFILE_ID,
      business_id: DEMO.BUSINESS_ID,
      order_id: SEED_IDS.ORDER_IN_TRANSIT,
      tradesafe_transaction_id: TS_IDS.TXN_IN_TRANSIT,
      tradesafe_allocation_id: TS_IDS.ALLOC_IN_TRANSIT,
      status: "INITIATED",
      last_action_at: PAST(1),
      ...FEES,
    })
    .onConflictDoNothing();

  // Order 2: delivered — seller marked delivered, buyer 24h window
  await db
    .insert(orders)
    .values({
      id: SEED_IDS.ORDER_DELIVERED,
      ...baseOrder,
      status: "delivered",
      tradesafe_transaction_id: TS_IDS.TXN_DELIVERED,
      tradesafe_allocation_id: TS_IDS.ALLOC_DELIVERED,
      tracking_number: "JNB-998877",
      courier_name: "The Courier Guy",
      in_transit_at: PAST(3),
    })
    .onConflictDoNothing();

  await db
    .insert(order_items)
    .values({
      id: SEED_IDS.ITEM_DELIVERED,
      order_id: SEED_IDS.ORDER_DELIVERED,
      listing_id: SEED_IDS.PRODUCT_LISTING,
      quantity: 1,
      unit_price: "350.00",
      line_total: "350.00",
      selected_customisations: [],
    })
    .onConflictDoNothing();

  await db
    .insert(escrow_transactions)
    .values({
      id: SEED_IDS.ESCROW_DELIVERED,
      transaction_kind: "product",
      buyer_id: DEMO.BUYER_PROFILE_ID,
      seller_id: DEMO.SELLER_PROFILE_ID,
      business_id: DEMO.BUSINESS_ID,
      order_id: SEED_IDS.ORDER_DELIVERED,
      tradesafe_transaction_id: TS_IDS.TXN_DELIVERED,
      tradesafe_allocation_id: TS_IDS.ALLOC_DELIVERED,
      status: "PENDING_CONFIRMATION",
      delivery_confirmed_at: PAST(0),
      last_action_at: PAST(0),
      ...FEES,
    })
    .onConflictDoNothing();

  // Order 3: completed
  await db
    .insert(orders)
    .values({
      id: SEED_IDS.ORDER_COMPLETED,
      ...baseOrder,
      status: "completed",
      tradesafe_transaction_id: TS_IDS.TXN_COMPLETED,
      tradesafe_allocation_id: TS_IDS.ALLOC_COMPLETED,
      completed_at: PAST(2),
      in_transit_at: PAST(5),
    })
    .onConflictDoNothing();

  await db
    .insert(order_items)
    .values({
      id: SEED_IDS.ITEM_COMPLETED,
      order_id: SEED_IDS.ORDER_COMPLETED,
      listing_id: SEED_IDS.PRODUCT_LISTING,
      quantity: 1,
      unit_price: "430.00",
      line_total: "430.00",
      selected_customisations: [
        { groupId: "colour", optionId: "cognac", priceModifier: 50 },
        { groupId: "monogram", optionId: "initials", priceModifier: 80 },
      ],
    })
    .onConflictDoNothing();

  await db
    .insert(escrow_transactions)
    .values({
      id: SEED_IDS.ESCROW_COMPLETED,
      transaction_kind: "product",
      buyer_id: DEMO.BUYER_PROFILE_ID,
      seller_id: DEMO.SELLER_PROFILE_ID,
      business_id: DEMO.BUSINESS_ID,
      order_id: SEED_IDS.ORDER_COMPLETED,
      tradesafe_transaction_id: TS_IDS.TXN_COMPLETED,
      tradesafe_allocation_id: TS_IDS.ALLOC_COMPLETED,
      status: "COMPLETED",
      delivery_confirmed_at: PAST(3),
      completed_at: PAST(2),
      last_action_at: PAST(2),
      ...FEES,
    })
    .onConflictDoNothing();

  // Order 4: disputed — buyer raised dispute
  await db
    .insert(orders)
    .values({
      id: SEED_IDS.ORDER_DISPUTED,
      ...baseOrder,
      status: "disputed",
      tradesafe_transaction_id: TS_IDS.TXN_DISPUTED,
      tradesafe_allocation_id: TS_IDS.ALLOC_DISPUTED,
      in_transit_at: PAST(4),
    })
    .onConflictDoNothing();

  await db
    .insert(order_items)
    .values({
      id: SEED_IDS.ITEM_DISPUTED,
      order_id: SEED_IDS.ORDER_DISPUTED,
      listing_id: SEED_IDS.PRODUCT_LISTING,
      quantity: 1,
      unit_price: "350.00",
      line_total: "350.00",
      selected_customisations: [],
    })
    .onConflictDoNothing();

  await db
    .insert(escrow_transactions)
    .values({
      id: SEED_IDS.ESCROW_DISPUTED,
      transaction_kind: "product",
      buyer_id: DEMO.BUYER_PROFILE_ID,
      seller_id: DEMO.SELLER_PROFILE_ID,
      business_id: DEMO.BUSINESS_ID,
      order_id: SEED_IDS.ORDER_DISPUTED,
      tradesafe_transaction_id: TS_IDS.TXN_DISPUTED,
      tradesafe_allocation_id: TS_IDS.ALLOC_DISPUTED,
      status: "DISPUTED",
      dispute_count: 1,
      dispute_attempt_number: 1,
      delivery_confirmed_at: PAST(1),
      last_action_at: PAST(1),
      ...FEES,
    })
    .onConflictDoNothing();

  await db
    .insert(escrow_transaction_messages)
    .values({
      id: SEED_IDS.DISPUTE_MSG,
      transaction_id: SEED_IDS.ESCROW_DISPUTED,
      sender_id: DEMO.BUYER_PROFILE_ID,
      message: "The wallet arrived damaged — one stitch is already coming loose.",
      message_type: "dispute_comment",
    })
    .onConflictDoNothing();

  // Order 5: funds frozen for arbitration
  await db
    .insert(orders)
    .values({
      id: SEED_IDS.ORDER_FROZEN,
      ...baseOrder,
      status: "disputed",
      tradesafe_transaction_id: TS_IDS.TXN_FROZEN,
      tradesafe_allocation_id: TS_IDS.ALLOC_FROZEN,
      in_transit_at: PAST(10),
    })
    .onConflictDoNothing();

  await db
    .insert(order_items)
    .values({
      id: SEED_IDS.ITEM_FROZEN,
      order_id: SEED_IDS.ORDER_FROZEN,
      listing_id: SEED_IDS.PRODUCT_LISTING,
      quantity: 2,
      unit_price: "350.00",
      line_total: "700.00",
      selected_customisations: [],
    })
    .onConflictDoNothing();

  await db
    .insert(escrow_transactions)
    .values({
      id: SEED_IDS.ESCROW_FROZEN,
      transaction_kind: "product",
      buyer_id: DEMO.BUYER_PROFILE_ID,
      seller_id: DEMO.SELLER_PROFILE_ID,
      business_id: DEMO.BUSINESS_ID,
      order_id: SEED_IDS.ORDER_FROZEN,
      tradesafe_transaction_id: TS_IDS.TXN_FROZEN,
      tradesafe_allocation_id: TS_IDS.ALLOC_FROZEN,
      status: "FUNDS_FROZEN_FOR_DISPUTE",
      dispute_count: 3,
      dispute_attempt_number: 3,
      delivery_confirmed_at: PAST(8),
      arbitration_at: PAST(2),
      last_action_at: PAST(2),
      ...FEES,
    })
    .onConflictDoNothing();

  await db
    .insert(escrow_transaction_messages)
    .values({
      id: SEED_IDS.FROZEN_MSG,
      transaction_id: SEED_IDS.ESCROW_FROZEN,
      sender_id: DEMO.BUYER_PROFILE_ID,
      message: "Both items arrived with visible stitching defects and the wrong colour.",
      message_type: "dispute_comment",
    })
    .onConflictDoNothing();

  console.log("✓ product orders + escrows seeded");
}
```

- [ ] **Step 2: Add arbitration rows function**

```typescript
async function seedArbitration() {
  await db
    .insert(arbitration_evidence)
    .values([
      {
        id: SEED_IDS.EVIDENCE_BUYER,
        escrow_transaction_id: SEED_IDS.ESCROW_FROZEN,
        submitter_id: DEMO.BUYER_PROFILE_ID,
        submitter_role: "buyer",
        description: "Photos showing damaged stitching on both wallets.",
        file_paths: [],
      },
      {
        id: SEED_IDS.EVIDENCE_SELLER,
        escrow_transaction_id: SEED_IDS.ESCROW_FROZEN,
        submitter_id: DEMO.SELLER_PROFILE_ID,
        submitter_role: "seller",
        description: "Packing photos taken before dispatch showing items in good condition.",
        file_paths: [],
      },
    ])
    .onConflictDoNothing();

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  await db
    .insert(arbitration_consent_requests)
    .values({
      id: SEED_IDS.CONSENT_REQUEST,
      escrow_transaction_id: SEED_IDS.ESCROW_FROZEN,
      action_type: "full_refund_buyer",
      admin_notes: "Evidence reviewed — buyer claim is substantiated.",
      admin_email: "admin@survex.co.za",
      expires_at: expiresAt,
      // buyer_consented_at and seller_consented_at left null — neither party has responded
    })
    .onConflictDoNothing();

  console.log("✓ arbitration rows seeded");
}
```

- [ ] **Step 3: Update `main()` to call both**

Replace the temporary `main()` from Task 4 with:

```typescript
async function main() {
  if (RESET) await reset();
  await seedCatalogue();
  await seedProductOrders();
  await seedArbitration();
  await sql.end();
  console.log("✓ 02-seed complete (partial — service rows next)");
}
```

- [ ] **Step 4: Test**

```bash
npx tsx scripts/guide-capture/02-seed.ts
```

Expected: 5 orders, 5 order_items, 5 escrow_transactions, 2 escrow_messages, 2 arbitration_evidence, 1 consent_request visible in DB.

---

## Task 6 — `02-seed.ts` (service conversations, quotes, milestones)

**Files:**
- Modify: `scripts/guide-capture/02-seed.ts`

**Interfaces:**
- Produces: `service_conversations`, `service_messages`, `quotes`, `quote_line_items`, `service_milestones`, `service_milestone_allocations`, `escrow_transactions` (service kind) rows

- [ ] **Step 1: Add `seedServiceJourney()` function**

Add before `main()`:

```typescript
async function seedServiceJourney() {
  // ── Conversation A: pending quote (for quote-03, quote-04 shots) ──────────
  await db
    .insert(service_conversations)
    .values({
      id: SEED_IDS.CONVO_PENDING,
      listing_id: SEED_IDS.SERVICE_LISTING,
      business_id: DEMO.BUSINESS_ID,
      customer_profile_id: DEMO.BUYER_PROFILE_ID,
      service_form_id: SEED_IDS.SERVICE_FORM,
      latest_message_at: PAST(1),
      first_customer_message_at: PAST(3),
      first_business_reply_at: PAST(2),
    })
    .onConflictDoNothing();

  await db
    .insert(service_messages)
    .values([
      {
        id: SEED_IDS.SVC_MSG_1,
        conversation_id: SEED_IDS.CONVO_PENDING,
        sender_profile_id: DEMO.BUYER_PROFILE_ID,
        sender_role: "CUSTOMER",
        body: "Hi, I need a brand identity for my new bakery. Industry: Food. Style: warm and artisan.",
      },
      {
        id: SEED_IDS.SVC_MSG_2,
        conversation_id: SEED_IDS.CONVO_PENDING,
        sender_profile_id: DEMO.SELLER_PROFILE_ID,
        sender_role: "BUSINESS",
        body: "Thanks for reaching out! I love the brief. I'll put together a quote for you shortly.",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(quotes)
    .values({
      id: SEED_IDS.QUOTE_PENDING,
      conversation_id: SEED_IDS.CONVO_PENDING,
      created_by_profile_id: DEMO.SELLER_PROFILE_ID,
      status: "pending",
      currency: "ZAR",
      subtotal: "3500.00",
      total: "3500.00",
      notes: "Includes 2 revision rounds. Final files delivered as PDF and SVG.",
      terms: "50% of each milestone due before work begins per stage.",
    })
    .onConflictDoNothing();

  await db
    .insert(quote_line_items)
    .values([
      {
        id: SEED_IDS.LINE_P1,
        quote_id: SEED_IDS.QUOTE_PENDING,
        description: "Logo design (primary + variations)",
        quantity: "1.00",
        unit_price: "2000.00",
        line_total: "2000.00",
        amount: "2000.00",
        display_order: 0,
      },
      {
        id: SEED_IDS.LINE_P2,
        quote_id: SEED_IDS.QUOTE_PENDING,
        description: "Brand style guide (colours, typography, usage)",
        quantity: "1.00",
        unit_price: "1500.00",
        line_total: "1500.00",
        amount: "1500.00",
        display_order: 1,
      },
    ])
    .onConflictDoNothing();

  // Milestones for pending quote (no allocations yet)
  await db
    .insert(service_milestones)
    .values([
      {
        id: SEED_IDS.MILE_P0,
        quote_id: SEED_IDS.QUOTE_PENDING,
        title: "Logo concepts",
        description: "3 initial logo concepts for review.",
        percentage: "40.00",
        amount: "1400.00",
        status: "pending",
        display_order: 0,
        expected_date: PAST(-7),
      },
      {
        id: SEED_IDS.MILE_P1,
        quote_id: SEED_IDS.QUOTE_PENDING,
        title: "Refinement",
        description: "Chosen concept refined, variations created.",
        percentage: "35.00",
        amount: "1225.00",
        status: "pending",
        display_order: 1,
        expected_date: PAST(-14),
      },
      {
        id: SEED_IDS.MILE_P2,
        quote_id: SEED_IDS.QUOTE_PENDING,
        title: "Final delivery",
        description: "Style guide + all final files.",
        percentage: "25.00",
        amount: "875.00",
        status: "pending",
        display_order: 2,
        expected_date: PAST(-21),
      },
    ])
    .onConflictDoNothing();

  // ── Conversation B: accepted quote + active milestones ────────────────────
  await db
    .insert(service_conversations)
    .values({
      id: SEED_IDS.CONVO_ACTIVE,
      listing_id: SEED_IDS.SERVICE_LISTING,
      business_id: DEMO.BUSINESS_ID,
      customer_profile_id: DEMO.BUYER_PROFILE_ID,
      service_form_id: SEED_IDS.SERVICE_FORM,
      latest_message_at: PAST(0),
      first_customer_message_at: PAST(14),
      first_business_reply_at: PAST(13),
    })
    .onConflictDoNothing();

  await db
    .insert(service_messages)
    .values([
      {
        id: SEED_IDS.SVC_MSG_3,
        conversation_id: SEED_IDS.CONVO_ACTIVE,
        sender_profile_id: DEMO.BUYER_PROFILE_ID,
        sender_role: "CUSTOMER",
        body: "I need a full brand identity for my tech startup. Minimal, professional, blue tones.",
      },
      {
        id: SEED_IDS.SVC_MSG_4,
        conversation_id: SEED_IDS.CONVO_ACTIVE,
        sender_profile_id: DEMO.SELLER_PROFILE_ID,
        sender_role: "BUSINESS",
        body: "Perfect brief. I've sent over a quote with three milestones. Let me know if you'd like to adjust anything.",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(quotes)
    .values({
      id: SEED_IDS.QUOTE_ACTIVE,
      conversation_id: SEED_IDS.CONVO_ACTIVE,
      created_by_profile_id: DEMO.SELLER_PROFILE_ID,
      status: "accepted",
      currency: "ZAR",
      subtotal: "3500.00",
      total: "3500.00",
      notes: "Work begins on each milestone once payment clears.",
      terms: "Non-refundable after work begins per milestone.",
      accepted_at: PAST(10),
      tradesafe_transaction_id: "demo-quote-txn-001",
    })
    .onConflictDoNothing();

  await db
    .insert(quote_line_items)
    .values([
      {
        id: SEED_IDS.LINE_A1,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        description: "Logo design",
        quantity: "1.00",
        unit_price: "2000.00",
        line_total: "2000.00",
        amount: "2000.00",
        display_order: 0,
      },
      {
        id: SEED_IDS.LINE_A2,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        description: "Brand guide",
        quantity: "1.00",
        unit_price: "1500.00",
        line_total: "1500.00",
        amount: "1500.00",
        display_order: 1,
      },
    ])
    .onConflictDoNothing();

  // Milestones for active quote
  await db
    .insert(service_milestones)
    .values([
      {
        id: SEED_IDS.MILE_A0,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        title: "Logo concepts",
        percentage: "40.00",
        amount: "1400.00",
        status: "completed",
        display_order: 0,
        completed_at: PAST(5),
        expected_date: PAST(7),
      },
      {
        id: SEED_IDS.MILE_A1,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        title: "Refinement",
        percentage: "35.00",
        amount: "1225.00",
        status: "in_progress",
        display_order: 1,
        expected_date: PAST(-3),
      },
      {
        id: SEED_IDS.MILE_A2,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        title: "Final delivery",
        percentage: "25.00",
        amount: "875.00",
        status: "pending",
        display_order: 2,
        expected_date: PAST(-10),
      },
    ])
    .onConflictDoNothing();

  // Allocations for active milestones
  await db
    .insert(service_milestone_allocations)
    .values([
      {
        id: SEED_IDS.ALLOC_A0,
        milestone_id: SEED_IDS.MILE_A0,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        sequence_number: 0,
        tradesafe_transaction_id: TS_IDS.TXN_SVC0,
        tradesafe_allocation_id: TS_IDS.ALLOC_SVC0,
        amount: "1400.00",
        description: "Milestone 1: Logo concepts",
        state: "FUNDS_RELEASED",
        released_at: PAST(5),
        completed_at: PAST(5),
        ...FEES,
        milestone_amount: "1400.00",
        total_payable: "1565.54",
      },
      {
        id: SEED_IDS.ALLOC_A1,
        milestone_id: SEED_IDS.MILE_A1,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        sequence_number: 1,
        tradesafe_transaction_id: TS_IDS.TXN_SVC1,
        tradesafe_allocation_id: TS_IDS.ALLOC_SVC1,
        amount: "1225.00",
        description: "Milestone 2: Refinement",
        state: "PENDING_CONFIRMATION",
        started_at: PAST(3),
        ...FEES,
        milestone_amount: "1225.00",
        total_payable: "1390.54",
      },
      {
        id: SEED_IDS.ALLOC_A2,
        milestone_id: SEED_IDS.MILE_A2,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        sequence_number: 2,
        tradesafe_transaction_id: TS_IDS.TXN_SVC2,
        tradesafe_allocation_id: TS_IDS.ALLOC_SVC2,
        amount: "875.00",
        description: "Milestone 3: Final delivery",
        state: "CREATED",
        ...FEES,
        milestone_amount: "875.00",
        total_payable: "990.54",
      },
    ])
    .onConflictDoNothing();

  // Escrow transactions for service milestones
  await db
    .insert(escrow_transactions)
    .values([
      {
        id: SEED_IDS.ESCROW_SVC0,
        transaction_kind: "service_milestone",
        buyer_id: DEMO.BUYER_PROFILE_ID,
        seller_id: DEMO.SELLER_PROFILE_ID,
        business_id: DEMO.BUSINESS_ID,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        milestone_id: SEED_IDS.MILE_A0,
        tradesafe_transaction_id: TS_IDS.TXN_SVC0,
        tradesafe_allocation_id: TS_IDS.ALLOC_SVC0,
        status: "COMPLETED",
        delivery_confirmed_at: PAST(5),
        completed_at: PAST(5),
        last_action_at: PAST(5),
        ...FEES,
        milestone_amount: "1400.00",
        total_payable: "1565.54",
      },
      {
        id: SEED_IDS.ESCROW_SVC1,
        transaction_kind: "service_milestone",
        buyer_id: DEMO.BUYER_PROFILE_ID,
        seller_id: DEMO.SELLER_PROFILE_ID,
        business_id: DEMO.BUSINESS_ID,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        milestone_id: SEED_IDS.MILE_A1,
        tradesafe_transaction_id: TS_IDS.TXN_SVC1,
        tradesafe_allocation_id: TS_IDS.ALLOC_SVC1,
        status: "PENDING_CONFIRMATION",
        delivery_confirmed_at: PAST(0),
        last_action_at: PAST(0),
        ...FEES,
        milestone_amount: "1225.00",
        total_payable: "1390.54",
      },
      {
        id: SEED_IDS.ESCROW_SVC2,
        transaction_kind: "service_milestone",
        buyer_id: DEMO.BUYER_PROFILE_ID,
        seller_id: DEMO.SELLER_PROFILE_ID,
        business_id: DEMO.BUSINESS_ID,
        quote_id: SEED_IDS.QUOTE_ACTIVE,
        milestone_id: SEED_IDS.MILE_A2,
        tradesafe_transaction_id: TS_IDS.TXN_SVC2,
        tradesafe_allocation_id: TS_IDS.ALLOC_SVC2,
        status: "INITIATED",
        last_action_at: PAST(10),
        ...FEES,
        milestone_amount: "875.00",
        total_payable: "990.54",
      },
    ])
    .onConflictDoNothing();

  console.log("✓ service journey seeded");
}
```

- [ ] **Step 2: Update `main()` to include service journey**

```typescript
async function main() {
  if (RESET) await reset();
  await seedCatalogue();
  await seedProductOrders();
  await seedArbitration();
  await seedServiceJourney();
  await sql.end();
  console.log("✓ 02-seed complete");
}
```

- [ ] **Step 3: Run full seed**

```bash
npx tsx scripts/guide-capture/02-seed.ts
```

Expected: no errors. Verify in DB that `service_milestone_allocations` has 3 rows with `state` values `FUNDS_RELEASED`, `PENDING_CONFIRMATION`, `CREATED`.

- [ ] **Step 4: Test reset idempotency**

```bash
npx tsx scripts/guide-capture/02-seed.ts --reset
npx tsx scripts/guide-capture/02-seed.ts
```

Expected: both runs succeed with no duplicate-key errors.

- [ ] **Step 5: Commit**

```bash
git add scripts/guide-capture/02-seed.ts
git commit -m "feat(guide-capture): add full demo seed script"
```

---

## Task 7 — `app/guides/guide-shots.manifest.json`

**Files:**
- Create: `app/guides/guide-shots.manifest.json`

**Interfaces:**
- Consumed by: `03-capture.ts` to drive the capture loop

This manifest is generated from the `<Shot>` props in every guide page. Generate it once now; re-generate whenever guide pages change.

- [ ] **Step 1: Write the manifest**

```json
{
  "buy-01-listing":            { "route": "/browse/de70de70-0000-4000-8000-000000000001/listing/de70de70-0000-4000-8000-000000000020", "state": "product listing, availability=true", "as": "public",  "viewport": "desktop", "caption": "A product listing with customisation options." },
  "buy-02-cart":               { "route": "/customer-dashboard/cart",                                                                   "state": "product_cart with 2 items",        "as": "buyer",   "viewport": "desktop", "caption": "The cart with items ready to check out." },
  "buy-03-checkout":           { "route": "/customer-dashboard/cart",                                                                   "state": "checkout step",                    "as": "buyer",   "viewport": "desktop", "caption": "The checkout screen showing order total." },
  "buy-04-order-confirmed":    { "route": "/customer-dashboard/orders",                                                                 "state": "orders.status=in_transit",         "as": "buyer",   "viewport": "desktop", "caption": "An order confirmed and awaiting dispatch." },
  "buy-05-in-transit":         { "route": "/customer-dashboard/orders/de70de70-0000-4000-8000-000000000040",                           "state": "status=in_transit, tracking set",  "as": "buyer",   "viewport": "desktop", "caption": "An order in transit with tracking details." },
  "buy-06-pending-confirmation": { "route": "/customer-dashboard/orders/de70de70-0000-4000-8000-000000000041",                         "state": "status=delivered, escrow PENDING_CONFIRMATION", "as": "buyer", "viewport": "desktop", "caption": "The 24-hour review window." },
  "buy-07-completed":          { "route": "/customer-dashboard/orders/de70de70-0000-4000-8000-000000000042",                           "state": "status=completed, escrow COMPLETED", "as": "buyer", "viewport": "desktop", "caption": "A completed order." },
  "buy-08-finances":           { "route": "TODO_MANUAL",                                                                               "state": "buyer wallet",                     "as": "buyer",   "viewport": "desktop", "caption": "Payment history under Finances. (manual — requires TradeSafe token)" },
  "deliver-01-chat-enquiry":   { "route": "/dashboard/chats/de70de70-0000-4000-8000-000000000090",                                    "state": "service conversation, no quote",   "as": "seller",  "viewport": "desktop", "caption": "An active conversation before a quote is sent." },
  "deliver-02-quote-builder":  { "route": "/dashboard/chats/de70de70-0000-4000-8000-000000000091",                                    "state": "quote builder open",               "as": "seller",  "viewport": "desktop", "caption": "The quote builder in the chat." },
  "deliver-03-quote-pending":  { "route": "/dashboard/chats/de70de70-0000-4000-8000-000000000090",                                    "state": "quotes.status=pending",            "as": "seller",  "viewport": "desktop", "caption": "A pending quote in the seller's chat." },
  "deliver-04-milestone-funded": { "route": "/dashboard/chats/de70de70-0000-4000-8000-000000000091",                                  "state": "milestone 0 allocation=INITIATED", "as": "seller",  "viewport": "desktop", "caption": "Milestone funded, work in progress." },
  "deliver-05-awaiting-confirmation": { "route": "/dashboard/chats/de70de70-0000-4000-8000-000000000091",                             "state": "allocation=PENDING_CONFIRMATION",  "as": "seller",  "viewport": "desktop", "caption": "Awaiting buyer delivery confirmation." },
  "deliver-06-funds-released": { "route": "/dashboard/chats/de70de70-0000-4000-8000-000000000091",                                    "state": "milestone 0 FUNDS_RELEASED",       "as": "seller",  "viewport": "desktop", "caption": "Funds released, next milestone unlocked." },
  "deliver-07-finances":       { "route": "TODO_MANUAL",                                                                               "state": "seller wallet",                    "as": "seller",  "viewport": "desktop", "caption": "Seller wallet with milestone funds. (manual — requires TradeSafe token)" },
  "disp-01-dispute-trigger":   { "route": "/customer-dashboard/orders/de70de70-0000-4000-8000-000000000041",                          "state": "escrow PENDING_CONFIRMATION",      "as": "buyer",   "viewport": "desktop", "caption": "Dispute button visible during review window." },
  "disp-02-disputed-buyer":    { "route": "/customer-dashboard/orders/de70de70-0000-4000-8000-000000000043",                          "state": "escrow DISPUTED",                  "as": "buyer",   "viewport": "desktop", "caption": "The order under dispute, buyer view." },
  "disp-03-disputed-seller":   { "route": "/dashboard/orders/de70de70-0000-4000-8000-000000000043",                                   "state": "escrow DISPUTED",                  "as": "seller",  "viewport": "desktop", "caption": "The order under dispute, seller view." },
  "disp-04-funds-frozen":      { "route": "/customer-dashboard/orders/de70de70-0000-4000-8000-000000000044",                          "state": "escrow FUNDS_FROZEN_FOR_DISPUTE",  "as": "buyer",   "viewport": "desktop", "caption": "Funds frozen — arbitration opened." },
  "disp-05-evidence-upload":   { "route": "/customer-dashboard/orders/de70de70-0000-4000-8000-000000000044",                          "state": "arbitration_evidence uploaded",     "as": "buyer",   "viewport": "desktop", "caption": "Evidence submission panel, buyer." },
  "disp-06-evidence-seller":   { "route": "/dashboard/orders/de70de70-0000-4000-8000-000000000044",                                   "state": "arbitration_evidence, seller",     "as": "seller",  "viewport": "desktop", "caption": "Evidence submission panel, seller." },
  "disp-07-decision":          { "route": "/customer-dashboard/orders/de70de70-0000-4000-8000-000000000044",                          "state": "arbitration decision logged",       "as": "buyer",   "viewport": "desktop", "caption": "Admin decision shown to buyer." },
  "prod-01-menu-empty":        { "route": "/dashboard/menu",                                                                          "state": "business exists, no sections",     "as": "seller",  "viewport": "desktop", "caption": "Empty menu before adding sections." },
  "prod-02-add-section-form":  { "route": "/dashboard/forms",                                                                         "state": "new section form, type=product",  "as": "seller",  "viewport": "desktop", "caption": "Add section form with product type." },
  "prod-03-listing-form":      { "route": "/dashboard/forms",                                                                         "state": "product listing form open",        "as": "seller",  "viewport": "desktop", "caption": "Product listing form." },
  "prod-04-customisations":    { "route": "/dashboard/forms",                                                                         "state": "customisation_groups filled",      "as": "seller",  "viewport": "desktop", "caption": "Customisation groups configured." },
  "prod-05-menu-with-listing": { "route": "/dashboard/menu",                                                                          "state": "1 product listing, available",     "as": "seller",  "viewport": "desktop", "caption": "Menu with a live product listing." },
  "prod-06-menu-manage":       { "route": "/dashboard/menu",                                                                          "state": "multiple listings, one unavailable", "as": "seller", "viewport": "desktop", "caption": "Managing listing availability." },
  "svc-01-add-section":        { "route": "/dashboard/forms",                                                                         "state": "new section form, type=service",   "as": "seller",  "viewport": "desktop", "caption": "Add service section." },
  "svc-02-listing-form":       { "route": "/dashboard/forms",                                                                         "state": "service listing form filled",      "as": "seller",  "viewport": "desktop", "caption": "Service listing form." },
  "svc-03-forms-empty":        { "route": "/dashboard/forms",                                                                         "state": "no forms yet",                     "as": "seller",  "viewport": "desktop", "caption": "Forms page before creating a form." },
  "svc-04-form-builder":       { "route": "/dashboard/forms",                                                                         "state": "service_form with 3 fields",       "as": "seller",  "viewport": "desktop", "caption": "Intake form builder with 3 fields." },
  "svc-05-listing-live":       { "route": "/dashboard/menu",                                                                          "state": "service section with 1 listing",   "as": "seller",  "viewport": "desktop", "caption": "Live service listing on the menu." },
  "svc-06-chat-new-enquiry":   { "route": "/dashboard/chats",                                                                         "state": "service conversation with enquiry", "as": "seller", "viewport": "desktop", "caption": "New service enquiry in the seller's chats." },
  "quote-01-listing":          { "route": "/browse/de70de70-0000-4000-8000-000000000001/listing/de70de70-0000-4000-8000-000000000021", "state": "service listing, available",       "as": "public",  "viewport": "desktop", "caption": "A service listing with Message provider button." },
  "quote-02-intake-form":      { "route": "/browse/de70de70-0000-4000-8000-000000000001/listing/de70de70-0000-4000-8000-000000000021", "state": "intake form visible",              "as": "buyer",   "viewport": "desktop", "caption": "Provider intake form before first message." },
  "quote-03-chat-thread":      { "route": "/customer-dashboard/chats/de70de70-0000-4000-8000-000000000090",                           "state": "conversation, no quote yet",       "as": "buyer",   "viewport": "desktop", "caption": "Active conversation before a quote." },
  "quote-04-quote-pending":    { "route": "/customer-dashboard/chats/de70de70-0000-4000-8000-000000000090",                           "state": "quotes.status=pending",            "as": "buyer",   "viewport": "desktop", "caption": "Pending quote in the chat." },
  "quote-05-quote-accepted":   { "route": "/customer-dashboard/chats/de70de70-0000-4000-8000-000000000091",                           "state": "quotes.status=accepted",           "as": "buyer",   "viewport": "desktop", "caption": "Accepted quote with milestones." },
  "quote-06-milestone-pay":    { "route": "/customer-dashboard/chats/de70de70-0000-4000-8000-000000000091",                           "state": "milestone 0, allocation=CREATED",  "as": "buyer",   "viewport": "desktop", "caption": "First milestone ready to pay." },
  "quote-07-in-progress":      { "route": "/customer-dashboard/chats/de70de70-0000-4000-8000-000000000091",                           "state": "allocation=INITIATED",             "as": "buyer",   "viewport": "desktop", "caption": "Milestone funded, work in progress." },
  "quote-08-pending-confirmation": { "route": "/customer-dashboard/chats/de70de70-0000-4000-8000-000000000091",                       "state": "allocation=PENDING_CONFIRMATION",  "as": "buyer",   "viewport": "desktop", "caption": "Milestone complete, awaiting confirmation." },
  "quote-09-funds-released":   { "route": "/customer-dashboard/chats/de70de70-0000-4000-8000-000000000091",                           "state": "milestone 0 FUNDS_RELEASED",       "as": "buyer",   "viewport": "desktop", "caption": "Milestone 0 released, milestone 1 unlocked." },
  "quote-10-finances":         { "route": "TODO_MANUAL",                                                                              "state": "buyer wallet with milestone payment", "as": "buyer",  "viewport": "desktop", "caption": "Buyer finances with completed milestone. (manual — requires TradeSafe token)" }
}
```

> **Note on routes changed from guide source:**
> - `deliver-03/04/05/06` routes corrected from `/dashboard/orders/[orderId]` → `/dashboard/chats/[conversationId]` since milestone data lives in the conversation view, not the product order detail page. If the chat page doesn't render milestone data, flag it as a guide documentation issue.
> - `quote-04` through `quote-09` corrected from `/customer-dashboard/quotes/[quoteId]` → `/customer-dashboard/chats/[conversationId]` since quote detail is shown inline in the conversation.

- [ ] **Step 2: Verify JSON parses**

```bash
node -e "JSON.parse(require('fs').readFileSync('app/guides/guide-shots.manifest.json','utf8')); console.log('valid JSON')"
```

---

## Task 8 — `03-capture.ts`

**Files:**
- Create: `scripts/guide-capture/03-capture.ts`

**Interfaces:**
- Consumes: `app/guides/guide-shots.manifest.json`, `DEMO` from constants
- Produces: PNGs in `public/guide-shots/`

The Playwright script signs in as each demo user, sets `@supabase/ssr` v0.8.0 cookies, mocks TradeSafe routes, then iterates the manifest.

**`@supabase/ssr` v0.8.0 cookie format:**
The server client stores the full session JSON directly (not base64) as a cookie value. When the JSON exceeds 3600 chars it is split into chunks named `<name>.0`, `<name>.1`, etc. The cookie name is `sb-<project-ref>-auth-token`.

- [ ] **Step 1: Write `03-capture.ts`**

```typescript
// scripts/guide-capture/03-capture.ts
// Run with: npx playwright test scripts/guide-capture/03-capture.ts --reporter=list
// Prerequisite: npm run dev must be running on port 3000.
import "dotenv/config";
import { chromium, type BrowserContext } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { DEMO } from "./constants.js";

const BASE_URL = "http://localhost:3000";
const OUT_DIR = path.resolve("public/guide-shots");
const MANIFEST_PATH = path.resolve("app/guides/guide-shots.manifest.json");
const CHUNK_SIZE = 3600; // @supabase/ssr v0.8.0 cookie chunk size

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile:  { width: 390,  height: 844 },
};

// Parse <project-ref> from NEXT_PUBLIC_SUPABASE_URL
function getProjectRef(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const match = url.match(/https:\/\/([^.]+)\.supabase\.co/);
  if (!match) throw new Error("Cannot parse project ref from NEXT_PUBLIC_SUPABASE_URL");
  return match[1];
}

// Build @supabase/ssr v0.8.0 chunked cookies for a session.
function buildSessionCookies(
  projectRef: string,
  session: { access_token: string; refresh_token: string; expires_at?: number; token_type?: string; user: object },
): Array<{ name: string; value: string; domain: string; path: string }> {
  const baseName = `sb-${projectRef}-auth-token`;
  const raw = JSON.stringify(session);
  const domain = "localhost";

  if (raw.length <= CHUNK_SIZE) {
    return [{ name: baseName, value: raw, domain, path: "/" }];
  }

  const chunks: Array<{ name: string; value: string; domain: string; path: string }> = [];
  let i = 0;
  while (i * CHUNK_SIZE < raw.length) {
    chunks.push({
      name: `${baseName}.${i}`,
      value: raw.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
      domain,
      path: "/",
    });
    i++;
  }
  return chunks;
}

async function signIn(email: string, password: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(`signIn(${email}): ${error?.message}`);
  return data.session;
}

async function createAuthContext(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  session: Awaited<ReturnType<typeof signIn>>,
  projectRef: string,
): Promise<BrowserContext> {
  const cookies = buildSessionCookies(projectRef, {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    token_type: session.token_type ?? "bearer",
    user: session.user,
  });

  const context = await browser.newContext();
  await context.addCookies(
    cookies.map((c) => ({
      ...c,
      httpOnly: false,
      secure: false,
      sameSite: "Lax" as const,
    })),
  );

  // Mock TradeSafe GraphQL — finances pages call this server-side,
  // but intercept at network level as a safety net.
  const tradeSafeHost = process.env.TRADESAFE_API_URL ?? "https://api.tradesafe.co.za";
  await context.route(`${tradeSafeHost}/**`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { token: null } }),
    });
  });

  return context;
}

async function verifyLogin(context: BrowserContext, dashboardPath: string): Promise<void> {
  const page = await context.newPage();
  await page.goto(`${BASE_URL}${dashboardPath}`, { waitUntil: "networkidle" });
  const url = page.url();
  if (url.includes("/login") || url.includes("/complete-profile")) {
    throw new Error(`Login verification failed — landed on ${url} instead of ${dashboardPath}`);
  }
  console.log("✓ session verified for", dashboardPath);
  await page.close();
}

type ShotEntry = {
  route: string;
  state: string;
  as: "seller" | "buyer" | "public";
  viewport: "desktop" | "mobile";
  caption: string;
};

async function captureShot(
  contexts: Record<string, BrowserContext>,
  publicContext: BrowserContext,
  id: string,
  entry: ShotEntry,
): Promise<void> {
  if (entry.route === "TODO_MANUAL") {
    console.log(`  SKIP (manual) ${id}`);
    return;
  }

  const ctx =
    entry.as === "seller"
      ? contexts.seller
      : entry.as === "buyer"
      ? contexts.buyer
      : publicContext;

  const vp = VIEWPORTS[entry.viewport] ?? VIEWPORTS.desktop;
  const page = await ctx.newPage();
  await page.setViewportSize(vp);

  try {
    await page.goto(`${BASE_URL}${entry.route}`, { waitUntil: "networkidle", timeout: 20_000 });
    // Give JS-heavy pages a moment to settle
    await page.waitForTimeout(1000);

    const outPath = path.join(OUT_DIR, `${id}-${entry.viewport}.png`);
    await page.screenshot({ path: outPath, fullPage: true });
    console.log(`  ✓ ${id}-${entry.viewport}.png`);
  } catch (err) {
    console.error(`  ✗ ${id}: ${err}`);
  } finally {
    await page.close();
  }
}

async function main() {
  const projectRef = getProjectRef();
  console.log("Project ref:", projectRef);

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const manifest: Record<string, ShotEntry> = JSON.parse(
    fs.readFileSync(MANIFEST_PATH, "utf8"),
  );

  // Sign in both demo users
  console.log("Signing in seller…");
  const sellerSession = await signIn("mkhontolefa90@gmail.com", DEMO.PASSWORD);
  console.log("Signing in buyer…");
  const buyerSession  = await signIn("2429621@students.wits.ac.za", DEMO.PASSWORD);

  const browser = await chromium.launch({ headless: true });

  const sellerCtx = await createAuthContext(browser, sellerSession, projectRef);
  const buyerCtx  = await createAuthContext(browser, buyerSession,  projectRef);
  const publicCtx = await browser.newContext();

  // Verify sessions before starting capture
  await verifyLogin(sellerCtx, "/dashboard");
  await verifyLogin(buyerCtx,  "/customer-dashboard");

  // Capture — seller shots first, then buyer, then public
  const sellerShots = Object.entries(manifest).filter(([, e]) => e.as === "seller");
  const buyerShots  = Object.entries(manifest).filter(([, e]) => e.as === "buyer");
  const publicShots = Object.entries(manifest).filter(([, e]) => e.as === "public");

  console.log(`\nCapturing ${sellerShots.length} seller shots…`);
  for (const [id, entry] of sellerShots) {
    await captureShot({ seller: sellerCtx, buyer: buyerCtx }, publicCtx, id, entry);
  }

  console.log(`\nCapturing ${buyerShots.length} buyer shots…`);
  for (const [id, entry] of buyerShots) {
    await captureShot({ seller: sellerCtx, buyer: buyerCtx }, publicCtx, id, entry);
  }

  console.log(`\nCapturing ${publicShots.length} public shots…`);
  for (const [id, entry] of publicShots) {
    await captureShot({ seller: sellerCtx, buyer: buyerCtx }, publicCtx, id, entry);
  }

  await browser.close();
  console.log("\n✓ capture complete — PNGs in public/guide-shots/");

  // List manual shots
  const manualShots = Object.entries(manifest)
    .filter(([, e]) => e.route === "TODO_MANUAL")
    .map(([id]) => id);
  if (manualShots.length > 0) {
    console.log("\nTODO_MANUAL shots (capture by hand):");
    manualShots.forEach((id) => console.log("  -", id));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 2: Verify session cookie format**

Before running the full capture, test the session cookie works:

```bash
# Ensure dev server is running: npm run dev
node -e "
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
supabase.auth.signInWithPassword({ email: 'mkhontolefa90@gmail.com', password: '11111111' })
  .then(({ data, error }) => {
    if (error) { console.error(error); return; }
    const raw = JSON.stringify(data.session);
    console.log('Session JSON length:', raw.length);
    console.log('Chunks needed:', raw.length > 3600 ? Math.ceil(raw.length / 3600) : 1);
  });
"
```

If chunks > 1, the `buildSessionCookies` function will split correctly. If = 1, it sets a single cookie. Either path is handled.

- [ ] **Step 3: Run seller context shots only (check-in point)**

Comment out the buyer and public loops, run, verify seller PNGs land in `public/guide-shots/`. Uncomment buyer and public loops after confirming.

```bash
npx tsx scripts/guide-capture/03-capture.ts
```

Expected: `public/guide-shots/deliver-01-chat-enquiry-desktop.png` etc. exist. No `URL login` errors.

**Check in with the user after seller shots succeed before proceeding to buyer + public pass.**

- [ ] **Step 4: Run full capture**

Once seller shots are confirmed, run without restrictions:

```bash
npx tsx scripts/guide-capture/03-capture.ts
```

Expected: ~43 PNGs (all non-manual shots × desktop). Manual shots listed at end.

- [ ] **Step 5: Commit**

```bash
git add scripts/guide-capture/03-capture.ts app/guides/guide-shots.manifest.json public/guide-shots/
git commit -m "feat(guide-capture): add Playwright capture script + initial screenshots"
```

---

## Task 9 — `README.md`

**Files:**
- Create: `scripts/guide-capture/README.md`

- [ ] **Step 1: Write the README**

```markdown
# Guide Capture Scripts

Repeatable pipeline to seed demo data and capture screenshots for `/guides/*` pages.

## Prerequisites

- `npm run dev` running on port 3000 (Turbopack)
- `.env` with `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Dev database only — the seed aborts if `DATABASE_URL` contains `prod` (case-insensitive)

## Run Order

```bash
# 1. Patch auth metadata + upsert profiles/business
npm run guide:seed

# 2. (Optional) Reset and re-seed from scratch
npm run guide:seed:reset

# 3. Capture screenshots (dev server must be running)
npm run guide:capture
```

Output PNGs land in `public/guide-shots/{id}-{viewport}.png`.

## Seeded Demo Users

| Role   | Email                         | Password  |
|--------|-------------------------------|-----------|
| Seller | mkhontolefa90@gmail.com       | 11111111  |
| Buyer  | 2429621@students.wits.ac.za   | 11111111  |

## Teardown

All seeded rows hang off `businesses.id = de70de70-0000-4000-8000-000000000001`.
Delete that row (cascade) to remove all seed data:

```sql
DELETE FROM businesses WHERE id = 'de70de70-0000-4000-8000-000000000001';
```

Or re-run `npm run guide:seed:reset` which does the same via Drizzle.

## TODO_MANUAL Shots

These shots require a live TradeSafe token and cannot be automated:

| Shot ID            | Page                              | Notes |
|--------------------|-----------------------------------|-------|
| `buy-08-finances`  | /customer-dashboard/finances      | Buyer wallet — needs `profiles.tradesafe_token` set |
| `deliver-07-finances` | /dashboard/finances            | Seller wallet — needs `profiles.tradesafe_token` set |
| `quote-10-finances` | /customer-dashboard/finances     | Buyer milestone history — same requirement |

Capture these manually in a browser session with a real TradeSafe token configured.

## Notes

- `@supabase/ssr` v0.8.0: session stored as raw JSON in cookie `sb-<project-ref>-auth-token`,
  chunked at 3600 chars if large (chunks named `.0`, `.1`, ...).
- The manifest `app/guides/guide-shots.manifest.json` is the source of truth for the capture loop.
  Update it if guide routes change; don't let it drift from the `<Shot>` props.
- `deliver-03/04/05/06` shots use `/dashboard/chats/[conversationId]` (corrected from the
  `/dashboard/orders/[orderId]` written in the guide source — milestone data is in the chat view).
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Covered by |
|---|---|
| `DEMO` constants with fixed IDs | Task 2 |
| `--reset` flag | Task 5 `reset()` + `process.argv` |
| Prod-DB guard on host | Task 3 + Task 4 |
| `user_metadata` patch via admin API | Task 3 |
| `business_onboarded`, `customer_onboarded` flags | Task 3 |
| Delivery config on business | Task 3 |
| Product section + listing with `customisation_groups` | Task 4 |
| Service section + form + fields + listing | Task 4 |
| Product orders × 4 states | Task 5 |
| `order_items` per order | Task 5 |
| `escrow_transactions` with fee snapshot columns | Task 5 |
| `DISPUTED` escrow with `dispute_count`, message | Task 5 |
| `FUNDS_FROZEN_FOR_DISPUTE` with `arbitration_at` | Task 5 |
| `arbitration_evidence` × 2 roles | Task 5 |
| `arbitration_consent_requests` unexpired, no consent | Task 5 |
| Service conversations × 2 | Task 6 |
| `service_messages` per conversation | Task 6 |
| `quotes` pending + accepted | Task 6 |
| `quote_line_items` | Task 6 |
| `service_milestones` × 3, active quote | Task 6 |
| `service_milestone_allocations` × 3 states | Task 6 |
| `escrow_transactions` for service milestones | Task 6 |
| `guide-shots.manifest.json` | Task 7 |
| Supabase cookie auth (no OAuth) | Task 8 |
| TradeSafe GraphQL mock | Task 8 |
| `TODO_MANUAL` for finances + TradeSafe checkout | Task 7 + Task 8 |
| `guide:seed`, `guide:seed:reset`, `guide:capture` scripts | Task 1 |
| README with run order, prod guard, manual shots | Task 9 |
| PNGs in `public/guide-shots/` | Task 8 |

**No placeholders found.**

**Type consistency:** `SEED_IDS` keys referenced in seed functions match the constant names defined in Task 2. `TS_IDS` keys used in Task 5/6 match the names defined in Task 2.
