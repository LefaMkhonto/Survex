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

async function main() {
  if (RESET) await reset();
  await seedCatalogue();
  await seedProductOrders();
  await seedArbitration();
  await sql.end();
  console.log("✓ 02-seed complete (partial — service rows next)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
