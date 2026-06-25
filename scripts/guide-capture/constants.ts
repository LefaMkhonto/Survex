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
