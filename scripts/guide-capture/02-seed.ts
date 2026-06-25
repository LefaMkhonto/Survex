// scripts/guide-capture/02-seed.ts
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq, inArray } from "drizzle-orm";
import {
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
  product_cart,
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

  // Collect IDs needed for cascading deletes

  // Orders for this business
  const orderRows = await db
    .select({ id: orders.id })
    .from(orders)
    .where(eq(orders.business_id, DEMO.BUSINESS_ID));
  const orderIds = orderRows.map((r) => r.id);

  // Service conversations for this business
  const convoRows = await db
    .select({ id: service_conversations.id })
    .from(service_conversations)
    .where(eq(service_conversations.business_id, DEMO.BUSINESS_ID));
  const convoIds = convoRows.map((r) => r.id);

  // Quotes in those conversations
  const quoteRows =
    convoIds.length > 0
      ? await db
          .select({ id: quotes.id })
          .from(quotes)
          .where(inArray(quotes.conversation_id, convoIds))
      : [];
  const quoteIds = quoteRows.map((r) => r.id);

  // Gather all escrow IDs by querying for orders and quotes separately
  const escrowByOrderRows =
    orderIds.length > 0
      ? await db
          .select({ id: escrow_transactions.id })
          .from(escrow_transactions)
          .where(inArray(escrow_transactions.order_id, orderIds))
      : [];
  const escrowByQuoteRows =
    quoteIds.length > 0
      ? await db
          .select({ id: escrow_transactions.id })
          .from(escrow_transactions)
          .where(inArray(escrow_transactions.quote_id, quoteIds))
      : [];
  const escrowIds = [
    ...escrowByOrderRows.map((r) => r.id),
    ...escrowByQuoteRows.map((r) => r.id),
  ];

  // Listings for sections of this business
  const sectionRows = await db
    .select({ id: business_sections.id })
    .from(business_sections)
    .where(eq(business_sections.business_id, DEMO.BUSINESS_ID));
  const sectionIds = sectionRows.map((r) => r.id);

  const listingRows =
    sectionIds.length > 0
      ? await db
          .select({ id: listing.id })
          .from(listing)
          .where(inArray(listing.business_section_id, sectionIds))
      : [];
  const listingIds = listingRows.map((r) => r.id);

  // Service forms for those listings
  const formRows =
    listingIds.length > 0
      ? await db
          .select({ id: service_forms.id })
          .from(service_forms)
          .where(inArray(service_forms.listing_id, listingIds))
      : [];
  const formIds = formRows.map((r) => r.id);

  // Delete in reverse FK order — do NOT touch businesses or profiles

  // 1. escrow_transaction_messages
  if (escrowIds.length > 0) {
    await db
      .delete(escrow_transaction_messages)
      .where(inArray(escrow_transaction_messages.transaction_id, escrowIds));
  }

  // 2. arbitration_evidence
  if (escrowIds.length > 0) {
    await db
      .delete(arbitration_evidence)
      .where(inArray(arbitration_evidence.escrow_transaction_id, escrowIds));
  }

  // 3. arbitration_consent_requests
  if (escrowIds.length > 0) {
    await db
      .delete(arbitration_consent_requests)
      .where(
        inArray(arbitration_consent_requests.escrow_transaction_id, escrowIds),
      );
  }

  // 4. service_milestone_allocations (by quote_id)
  if (quoteIds.length > 0) {
    await db
      .delete(service_milestone_allocations)
      .where(inArray(service_milestone_allocations.quote_id, quoteIds));
  }

  // 5. escrow_transactions
  if (escrowIds.length > 0) {
    await db
      .delete(escrow_transactions)
      .where(inArray(escrow_transactions.id, escrowIds));
  }

  // 6. order_items
  if (orderIds.length > 0) {
    await db
      .delete(order_items)
      .where(inArray(order_items.order_id, orderIds));
  }

  // 7. orders
  if (orderIds.length > 0) {
    await db.delete(orders).where(inArray(orders.id, orderIds));
  }

  // 8. service_milestones (by quote_id)
  if (quoteIds.length > 0) {
    await db
      .delete(service_milestones)
      .where(inArray(service_milestones.quote_id, quoteIds));
  }

  // 9. quote_line_items
  if (quoteIds.length > 0) {
    await db
      .delete(quote_line_items)
      .where(inArray(quote_line_items.quote_id, quoteIds));
  }

  // 10. quotes
  if (quoteIds.length > 0) {
    await db.delete(quotes).where(inArray(quotes.id, quoteIds));
  }

  // 11. service_messages
  if (convoIds.length > 0) {
    await db
      .delete(service_messages)
      .where(inArray(service_messages.conversation_id, convoIds));
  }

  // 12. service_conversations
  if (convoIds.length > 0) {
    await db
      .delete(service_conversations)
      .where(inArray(service_conversations.id, convoIds));
  }

  // 13. service_form_fields
  if (formIds.length > 0) {
    await db
      .delete(service_form_fields)
      .where(inArray(service_form_fields.form_id, formIds));
  }

  // 14. service_forms
  if (listingIds.length > 0) {
    await db
      .delete(service_forms)
      .where(inArray(service_forms.listing_id, listingIds));
  }

  // 15. product_cart rows for this business
  if (listingIds.length > 0) {
    await db
      .delete(product_cart)
      .where(inArray(product_cart.listing_id, listingIds));
  }

  // 16. listings
  if (sectionIds.length > 0) {
    await db.delete(listing).where(inArray(listing.id, listingIds));
  }

  // 17. business_sections
  await db
    .delete(business_sections)
    .where(eq(business_sections.business_id, DEMO.BUSINESS_ID));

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

  // Product cart rows — 2 items so the buyer's cart page renders with content
  const CART_ITEM_1 = "de70de70-0000-4000-8000-000000000100";
  const CART_ITEM_2 = "de70de70-0000-4000-8000-000000000101";

  await db
    .insert(product_cart)
    .values([
      {
        id: CART_ITEM_1,
        listing_id: SEED_IDS.PRODUCT_LISTING,
        business_id: DEMO.BUSINESS_ID,
        profile_id: DEMO.BUYER_PROFILE_ID,
        quantity: 1,
        customization_key: "colour:tan|monogram:none",
        selected_customisations: [
          { groupId: "colour", optionId: "tan", priceModifier: 0 },
          { groupId: "monogram", optionId: "none", priceModifier: 0 },
        ],
        calculated_unit_price: "350.00",
        line_total: "350.00",
      },
      {
        id: CART_ITEM_2,
        listing_id: SEED_IDS.PRODUCT_LISTING,
        business_id: DEMO.BUSINESS_ID,
        profile_id: DEMO.BUYER_PROFILE_ID,
        quantity: 1,
        customization_key: "colour:cognac|monogram:initials",
        selected_customisations: [
          { groupId: "colour", optionId: "cognac", priceModifier: 50 },
          { groupId: "monogram", optionId: "initials", priceModifier: 80 },
        ],
        calculated_unit_price: "480.00",
        line_total: "480.00",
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

async function main() {
  if (RESET) await reset();
  await seedCatalogue();
  await seedProductOrders();
  await seedArbitration();
  await seedServiceJourney();
  await sql.end();
  console.log("✓ 02-seed complete");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
