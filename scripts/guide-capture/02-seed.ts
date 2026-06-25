// scripts/guide-capture/02-seed.ts
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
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
