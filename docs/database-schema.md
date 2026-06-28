# Database Schema — Complete Reference

All tables are defined in `src/db/schema.ts` using Drizzle ORM against a Postgres database. This file is the **single source of truth** — always verify column names here before writing queries, as naming does not always follow a consistent convention.

Migrations live in `drizzle/`. Apply with `npx drizzle-kit push` (direct schema push) or `npx drizzle-kit generate` + `npx drizzle-kit migrate` (SQL migration files).

---

## Table Index

1. [profiles](#1-profiles)
2. [businesses](#2-businesses)
3. [business_sections](#3-business_sections)
4. [listing](#4-listing)
5. [orders](#5-orders)
6. [order_items](#6-order_items)
7. [product_cart](#7-product_cart)
8. [service_transactions](#8-service_transactions)
9. [escrow_transactions](#9-escrow_transactions)
10. [escrow_transaction_messages](#10-escrow_transaction_messages)
11. [service_conversations](#11-service_conversations)
12. [service_messages](#12-service_messages)
13. [service_forms](#13-service_forms)
14. [service_form_fields](#14-service_form_fields)
15. [service_form_submissions](#15-service_form_submissions)
16. [service_form_responses](#16-service_form_responses)
17. [quotes](#17-quotes)
18. [quote_line_items](#18-quote_line_items)
19. [service_milestones](#19-service_milestones)
20. [service_milestone_allocations](#20-service_milestone_allocations)
21. [tradesafe_reconciliation_jobs](#21-tradesafe_reconciliation_jobs)
22. [tradesafe_event_logs](#22-tradesafe_event_logs)
23. [arbitration_evidence](#23-arbitration_evidence)
24. [arbitration_decisions](#24-arbitration_decisions)
25. [arbitration_consent_requests](#25-arbitration_consent_requests)
26. [listing_views](#26-listing_views)
27. [reviews](#27-reviews)
28. [cost_items](#28-cost_items)
29. [cost_entries](#29-cost_entries)
30. [analytics_daily_rollups](#30-analytics_daily_rollups)
31. [categories](#31-categories)
32. [subcategories](#32-subcategories)
33. [banks](#33-banks)
34. [genders](#34-genders)
35. [ethnicities](#35-ethnicities)
36. [employment_statuses](#36-employment_statuses)
37. [provinces](#37-provinces)

---

## 1. `profiles`

Mirrors `auth.users` in Supabase. A Postgres trigger syncs a new row here whenever a user signs up through Supabase Auth.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | Matches `auth.users.id` exactly |
| `email` | `varchar(255)` UNIQUE | Copied from auth; unique |
| `name` | `text` | First name |
| `surname` | `text` | Last name |
| `phone_number` | `text` | Required to pass the profile completeness gate in middleware |
| `birthdate` | `timestamptz` | |
| `ethnicity` | `text` | Lookup value from `ethnicities` table |
| `gender` | `text` | Lookup value from `genders` table |
| `employment_status` | `text` | Lookup value from `employment_statuses` table |
| `street` | `text` | |
| `city` | `text` | |
| `town` | `text` | |
| `province` | `text` | |
| `postal_code` | `text` | |
| `tradesafe_token` | `text` | TradeSafe user token for this profile; set during onboarding |
| `first_time` | `boolean` | Whether the user has completed initial onboarding |
| `classes` | `boolean` | Legacy / unused flag |
| `business_owner` | `boolean` | True if user has created a business |
| `business_onboarded` | `boolean` | True if the business onboarding flow is complete |
| `customer_onboarded` | `boolean` | True if the customer onboarding flow is complete |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** Every authenticated action reads the Supabase user ID and uses it as `profiles.id` to associate records. `business_owner`, `business_onboarded`, and `customer_onboarded` gate which parts of the UI are accessible. The middleware checks `user_metadata.name`, `user_metadata.surname`, and `user_metadata.phone_number` (not this table) for the completeness gate — both must be kept in sync.

---

## 2. `businesses`

A business on the Survex marketplace. One profile can own one business (enforced in application logic via `profiles_id` FK).

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `profiles_id` | `uuid` FK → `profiles.id` | Owner profile; cascade delete |
| `name` | `text` NOT NULL | Display name of the business |
| `category` | `text[]` NOT NULL | Array of category values (from `categories` table) |
| `description` | `text` | |
| `header_image` | `text` | Supabase storage URL for the business banner |
| `logo_url` | `text` | Supabase storage URL for the business logo |
| `website` | `text` | |
| `city` | `text` | |
| `suburb` | `text` | |
| `province` | `text` | |
| `delivery` | `boolean` | Whether this business offers delivery |
| `delivery_fee` | `numeric(10,2)` | Flat delivery fee in ZAR |
| `conditional_delivery` | `boolean` | If true, delivery is only offered above a price threshold |
| `delivery_price_threshold` | `numeric(10,2)` | Order subtotal above which delivery applies (when conditional) |
| `delivery_discount_percentage` | `numeric(5,2)` | Percentage discount on delivery for qualifying orders |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** The central entity for sellers. All listings, orders, quotes, conversations, and escrow transactions reference a `business_id`. Delivery config is read at checkout time by `calculateDeliveryFee()` to compute the delivery charge added on top of the product subtotal. Images are stored in the `business-images` Supabase bucket.

---

## 3. `business_sections`

Organises a business's listings into named sections (e.g. "Starters", "Graphic Design", "Tutoring — Maths").

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `business_id` | `uuid` FK → `businesses.id` | Cascade delete |
| `name` | `text` NOT NULL | Section display name |
| `description` | `text` | |
| `type` | `text` NOT NULL | `'product'` or `'service'` — determines which listing kind this section holds |
| `subcategory` | `text` | Optional subcategory label |
| `display_order` | `integer` | Controls ordering in the business storefront UI |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** Each listing belongs to one section. The section's `type` determines whether listings in it are treated as products (add-to-cart) or services (start a conversation). Service forms (`service_forms`) can be scoped to a section via `section_id`.

---

## 4. `listing`

A single product or service item offered by a business.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `business_id` | `uuid` FK → `businesses.id` | Cascade delete |
| `business_section_id` | `uuid` FK → `business_sections.id` | Cascade delete |
| `title` | `text` NOT NULL | |
| `type` | `text` NOT NULL | `'product'` or `'service'` |
| `description` | `text` | |
| `price` | `numeric(10,2)` NOT NULL | For products: the full price. For services: optional starting/reference price |
| `base_price` | `numeric(10,2)` | Non-customised base price used at checkout; defaults to `'0.00'` |
| `image_url` | `text` | Primary image URL (Supabase `listing-images` bucket) |
| `images` | `text[]` | Additional image URLs |
| `pricing_type` | `text` | `'from'`, `'fixed'`, `'hourly'`, etc. — display hint only |
| `rate_amount` | `numeric(10,2)` | Hourly/unit rate if applicable |
| `rate_unit` | `text` | Unit label (e.g. `'hour'`, `'session'`) |
| `price_from` | `numeric(10,2)` | Lower bound for "from" pricing display |
| `customisation_groups` | `jsonb` | Array of customisation group definitions; each group has options with `priceAdjustment` values |
| `availability` | `boolean` | Whether the listing is currently active and visible |
| `preparation_time` | `text` | Display-only hint (e.g. "2–3 business days") |
| `display_order` | `integer` | Controls ordering within the section |

**Context:** Product checkout re-validates prices server-side from `base_price` (falling back to `price` if `base_price = 0`). Customisation adjustments are summed on top at checkout. The `customisation_groups` JSONB structure drives the add-to-cart UI. Services use listings as the entry point for conversations (`service_conversations.listing_id`).

---

## 5. `orders`

A product order created at checkout. One order per checkout session, covering all items from a single business.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `profile_id` | `uuid` FK → `profiles.id` | The buyer; cascade delete |
| `business_id` | `uuid` FK → `businesses.id` | The seller's business |
| `tradesafe_transaction_id` | `text` | TradeSafe transaction ID (set after checkout creation) |
| `tradesafe_allocation_id` | `text` | TradeSafe allocation ID (single allocation per product order) |
| `tradesafe_transaction_token` | `text` | Alias for transaction ID (legacy; mirrors `tradesafe_transaction_id`) |
| `listing_ids` | `text[]` | Legacy array of listing IDs (superseded by `order_items`) |
| `status` | `text` NOT NULL | `'payment_pending'` → `'in_transit'` → `'delivered'` → `'completed'` / `'cancelled'` / `'disputed'` |
| `total_amount` | `numeric(10,2)` | Product subtotal + delivery fee (escrow fees tracked separately on `escrow_transactions`) |
| `street` / `city` / `town` / `province` / `postal_code` | `text` | Delivery address captured at checkout |
| `tracking_number` | `text` | Set by seller when dispatching |
| `courier_name` | `text` | |
| `tracking_link` | `text` | |
| `delivery_notes` | `text` | |
| `estimated_delivery_date` | `timestamptz` | |
| `in_transit_at` | `timestamptz` | When seller dispatched |
| `completed_at` | `timestamptz` | When buyer accepted or auto-accept ran |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** The `status` field drives the buyer and seller order dashboards. Cart is not cleared until payment is confirmed — `payment_pending` orders may remain if checkout is abandoned. The worker updates `status` to `'completed'` or `'cancelled'` when escrow resolves. Tracking fields are populated by `dispatchProductOrder()`.

---

## 6. `order_items`

Snapshot of the cart at the moment of checkout. Prices are locked at checkout time — listing price changes afterward do not affect existing order items.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `order_id` | `uuid` FK → `orders.id` NOT NULL | Cascade delete |
| `listing_id` | `uuid` FK → `listing.id` | Cascade delete; nullable (listing may be deleted later) |
| `quantity` | `integer` NOT NULL | |
| `unit_price` | `numeric(10,2)` NOT NULL | Server-recalculated unit price at checkout (base + customisation adjustments) |
| `line_total` | `numeric(12,2)` NOT NULL | `unit_price × quantity` |
| `selected_customisations` | `jsonb` | Snapshot of chosen customisation options |
| `created_at` | `timestamptz` | |

**Indexes:** `order_items_order_idx` on `order_id`; `order_items_listing_idx` on `listing_id`.

**Context:** Used for order receipts (buyer email), seller new-order notifications, and the order detail pages. The snapshot approach means historical orders show correct prices even if the listing is edited or deleted.

---

## 7. `product_cart`

The buyer's active shopping cart. One row per unique `(profile_id, listing_id, customization_key)` combination.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `profile_id` | `uuid` FK → `profiles.id` | Cascade delete |
| `listing_id` | `uuid` FK → `listing.id` | Cascade delete |
| `business_id` | `uuid` FK → `businesses.id` | Cascade delete; denormalised for quick single-seller validation |
| `quantity` | `integer` NOT NULL | |
| `customization_key` | `text` NOT NULL | Stable hash of selected customisation options; allows the same listing with different options to coexist as separate rows |
| `selected_customisations` | `jsonb` NOT NULL | Full customisation option snapshot |
| `calculated_unit_price` | `numeric(10,2)` NOT NULL | Pre-calculated price including customisation adjustments |
| `line_total` | `numeric(10,2)` NOT NULL | `calculated_unit_price × quantity` |
| `street` / `city` / `town` / `province` / `postal_code` | `text` | Optional delivery address pre-filled in cart |
| `created_at` | `timestamptz` | |

**Unique constraint:** `product_cart_profile_listing_unique` on `(profile_id, listing_id, customization_key)` — prevents duplicate cart rows for the same item+options.

**Context:** Cart rows persist until payment is confirmed (intentionally not cleared on checkout creation so buyers can retry abandoned payments). Cleared after the TradeSafe payment webhook/poller confirms success. Checkout enforces a single-seller constraint — all cart items must share the same `business_id`.

---

## 8. `service_transactions`

A legacy top-level record for a service engagement. Created when a buyer and business enter into a service agreement.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `listing_id` | `uuid` FK → `listing.id` | Cascade delete |
| `profile_id` | `uuid` FK → `profiles.id` | Buyer; cascade delete |
| `business_id` | `uuid` FK → `businesses.id` | Cascade delete |
| `description` | `text` | |
| `price` | `numeric(10,2)` NOT NULL | Total agreed price |
| `tradesafe_transaction_token` | `text` | Legacy field |
| `status` | `text` NOT NULL | `'pending'`, `'in_progress'`, `'completed'`, `'cancelled'` |
| `completed_at` | `timestamptz` | |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** This table is largely superseded by `quotes` + `service_milestones` + `service_milestone_allocations` for the live milestone-based payment flow. It is updated to `'completed'` when the final milestone's funds are released. Treat it as a summary/legacy record rather than the source of truth for payment state.

---

## 9. `escrow_transactions`

The platform's source of truth for the payment lifecycle of a single TradeSafe allocation. Every funded payment unit (one product order or one service milestone) has exactly one row here.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `transaction_kind` | `text` NOT NULL | `'product'` or `'service_milestone'` |
| `buyer_id` | `uuid` FK → `profiles.id` NOT NULL | Cascade delete |
| `seller_id` | `uuid` FK → `profiles.id` NOT NULL | Cascade delete |
| `business_id` | `uuid` FK → `businesses.id` | |
| `order_id` | `uuid` FK → `orders.id` | Set null on delete; links to product order |
| `quote_id` | `uuid` FK → `quotes.id` | Set null on delete; links to service quote |
| `milestone_id` | `uuid` FK → `service_milestones.id` | Set null on delete |
| `tradesafe_transaction_id` | `text` NOT NULL | |
| `tradesafe_allocation_id` | `text` NOT NULL | UNIQUE — one escrow row per TradeSafe allocation |
| `status` | `text` NOT NULL | See status values below |
| `dispute_count` | `integer` | Number of times buyer has disputed |
| `dispute_attempt_number` | `integer` | Current dispute cycle number |
| `last_action_at` | `timestamptz` | Updated on every state transition; used for timeout calculations |
| `delivery_confirmed_at` | `timestamptz` | When seller marked delivery complete; starts the 24h auto-accept clock |
| `cancellation_requested_at` | `timestamptz` | When buyer requested cancellation; starts the 24h seller-response clock |
| `completed_at` | `timestamptz` | When funds were released |
| `cancelled_at` | `timestamptz` | When transaction was cancelled |
| `arbitration_at` | `timestamptz` | When arbitration was triggered |
| `tradesafe_fixed_fee` | `numeric(10,2)` | Fee snapshot at time of checkout |
| `payment_processing_fee` | `numeric(10,2)` | |
| `vat_on_fees` | `numeric(10,2)` | |
| `platform_fee` | `numeric(10,2)` | |
| `total_payable` | `numeric(12,2)` | Total charged to buyer including all fees |
| `milestone_amount` | `numeric(12,2)` | The net milestone/order amount (before fees) |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Unique constraints:** `escrow_transactions_allocation_unique` on `tradesafe_allocation_id`; `escrow_transactions_transaction_unique` on `tradesafe_transaction_id`.

**Indexes:** `status`, `buyer_id`, `seller_id`.

**Status values:**

| Status | Meaning |
|--------|---------|
| `INITIATED` | Payment confirmed; delivery in progress |
| `PENDING_CONFIRMATION` | Seller marked delivered; awaiting buyer accept or 24h auto-accept |
| `DISPUTED` | Buyer opened a dispute; seller has 24h to respond |
| `AWAITING_SELLER_CANCEL` | Buyer requested cancellation; seller has 24h to accept/reject |
| `PAYMENT_ABANDONED` | Payment was never completed |
| `FUNDS_FROZEN_FOR_DISPUTE` | Third dispute crossed; funds frozen at TradeSafe |
| `ARBITRATION_PENDING` | Admin reviewing evidence |
| `ARBITRATION` | Consent request sent; awaiting both parties |
| `ARBITRATION_ESCALATED` | Handed to TradeSafe's own arbitration team |
| `COMPLETED` | Funds released to seller (terminal) |
| `CANCELLED` | Transaction cancelled; buyer refunded (terminal) |

**Context:** This table drives all timeout logic in the worker. `last_action_at` is the anchor timestamp for all 24h and 48h timers. Fee columns are snapshots — changing fee rates does not retroactively affect this row.

---

## 10. `escrow_transaction_messages`

Chat messages and dispute evidence attached to an escrow transaction. Supports structured dispute communication between buyer and seller.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `transaction_id` | `uuid` FK → `escrow_transactions.id` NOT NULL | Cascade delete |
| `sender_id` | `uuid` FK → `profiles.id` NOT NULL | Cascade delete |
| `message` | `text` NOT NULL | |
| `message_type` | `text` NOT NULL | `'chat'`, `'dispute_comment'`, `'dispute_response'`, or `'system'` |
| `created_at` | `timestamptz` | |

**Index:** `escrow_transaction_messages_transaction_idx` on `(transaction_id, created_at)`.

**Context:** Used for all in-escrow communication — from general chat during a disputed order to the formal dispute comment/response exchange. `message_type` allows the UI to render dispute messages differently from regular chat.

---

## 11. `service_conversations`

A persistent chat thread between a customer and a business about a specific service listing. The entry point for all service transactions.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `listing_id` | `uuid` FK → `listing.id` NOT NULL | The service listing this conversation is about |
| `business_id` | `uuid` FK → `businesses.id` NOT NULL | Cascade delete |
| `customer_profile_id` | `uuid` FK → `profiles.id` NOT NULL | Cascade delete |
| `service_form_id` | `uuid` | Optional; links to the form the customer filled out |
| `latest_message_at` | `timestamptz` | Updated on each new message; used to sort conversations by recency |
| `first_customer_message_at` | `timestamptz` | Set once on first customer message; analytics — response rate |
| `first_business_reply_at` | `timestamptz` | Set once on first business reply; analytics — first-response latency |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** One conversation can have many `service_messages`, many `quotes`, and many `service_form_submissions`. Quotes are tied to conversations, not directly to listings, so a business can revise and resend quotes within the same thread. The analytics timestamps (`first_customer_message_at`, `first_business_reply_at`) are write-once.

---

## 12. `service_messages`

Individual messages within a service conversation.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `conversation_id` | `uuid` FK → `service_conversations.id` NOT NULL | Cascade delete |
| `sender_profile_id` | `uuid` FK → `profiles.id` NOT NULL | Cascade delete |
| `sender_role` | `text` NOT NULL | `'CUSTOMER'` or `'BUSINESS'` |
| `body` | `text` NOT NULL | Message text |
| `image_urls` | `text[]` | Attached image URLs |
| `metadata` | `jsonb` | Optional structured data (e.g. quote reference, system event type) |
| `read_at` | `timestamptz` | When the recipient read the message |
| `created_at` | `timestamptz` | |

**Context:** Every new message triggers `sendServiceMessageNotification()` which emails the other party. System messages (e.g. "A quote has been sent") are inserted programmatically with `sender_role = 'BUSINESS'` and `metadata` indicating the message type. `read_at` supports unread-message indicators in the UI.

---

## 13. `service_forms`

Business-defined intake forms for a service section. Customers fill these out when starting a conversation.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `business_id` | `uuid` FK → `businesses.id` NOT NULL | Cascade delete |
| `listing_id` | `uuid` FK → `listing.id` | Legacy linkage — kept for compatibility |
| `section_id` | `uuid` FK → `business_sections.id` | Preferred scope: form applies to all listings in this section |
| `title` | `text` NOT NULL | Form title displayed to the customer |
| `description` | `text` | |
| `is_active` | `boolean` NOT NULL | Only active forms are shown to customers |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** Forms collect structured pre-engagement information (e.g. project brief, location, budget). When a customer starts a conversation, the active form for the section is displayed and their responses are saved as a `service_form_submissions` snapshot. `section_id` is the preferred scope; `listing_id` is legacy.

---

## 14. `service_form_fields`

The individual fields that make up a service form.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `form_id` | `uuid` FK → `service_forms.id` NOT NULL | Cascade delete |
| `field_key` | `text` NOT NULL | Stable machine-readable identifier |
| `label` | `text` NOT NULL | Displayed label |
| `field_type` | `text` NOT NULL | `'text'`, `'textarea'`, `'select'`, `'checkbox'`, `'date'`, etc. |
| `placeholder` | `text` | |
| `options` | `text[]` | Selectable options (for `select` / `checkbox` types) |
| `required` | `boolean` NOT NULL | |
| `display_order` | `integer` NOT NULL | Controls field ordering |
| `created_at` | `timestamptz` | |

**Context:** Fields are defined per form by the business. The `field_key` is used as the stable identifier in `service_form_responses.field_key`, which means field responses are recoverable even if the field is later deleted (via the snapshot in `service_form_submissions.form_snapshot`).

---

## 15. `service_form_submissions`

A snapshot of the entire form at the time the customer submitted it, linked to a conversation.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `conversation_id` | `uuid` FK → `service_conversations.id` NOT NULL | Cascade delete |
| `form_id` | `uuid` FK → `service_forms.id` NOT NULL | Restrict delete (form must exist) |
| `submitted_by_profile_id` | `uuid` FK → `profiles.id` NOT NULL | Cascade delete |
| `form_snapshot` | `jsonb` NOT NULL | Full JSON copy of the form definition at submission time |
| `submitted_at` | `timestamptz` NOT NULL | |

**Context:** The `form_snapshot` captures the form structure at submission time, so historical submissions are accurate even if the form is later edited. One conversation may have one submission (customer fills the form once when starting the conversation).

---

## 16. `service_form_responses`

The individual field responses within a form submission.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `submission_id` | `uuid` FK → `service_form_submissions.id` NOT NULL | Cascade delete |
| `field_id` | `uuid` FK → `service_form_fields.id` | Set null on delete |
| `field_key` | `text` NOT NULL | Stable key copied from the field at submission time |
| `response_value` | `text` | Single-value response (text, date, single select) |
| `response_values` | `text[]` | Multi-value response (multi-select, checkbox group) |
| `created_at` | `timestamptz` | |

**Context:** `field_id` may become null if the field is deleted, but `field_key` always remains, allowing business owners to read historical responses correctly. Use `response_values` for checkbox/multi-select fields; use `response_value` for all others.

---

## 17. `quotes`

A formal price proposal sent by a business to a customer within a conversation.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `conversation_id` | `uuid` FK → `service_conversations.id` NOT NULL | Cascade delete |
| `created_by_profile_id` | `uuid` FK → `profiles.id` NOT NULL | Must be the business owner |
| `status` | `text` NOT NULL | `'pending'`, `'accepted'`, `'declined'` |
| `currency` | `text` NOT NULL | `'ZAR'` |
| `subtotal` | `numeric(10,2)` NOT NULL | Sum of all line items |
| `total` | `numeric(10,2)` NOT NULL | Same as subtotal (no discount/tax layer yet) |
| `notes` | `text` | Free-text notes to the customer |
| `terms` | `text` | Terms and conditions |
| `accepted_at` | `timestamptz` | Set when buyer accepts |
| `declined_at` | `timestamptz` | Set when buyer declines |
| `tradesafe_transaction_id` | `text` | Legacy field — not used in the current milestone flow |
| `tradesafe_checkout_link` | `text` | Legacy field |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** A conversation can have multiple quotes (e.g. revised proposals). Only one should be in `'pending'` or `'accepted'` state at a time in practice, though this is not enforced at the DB level. On acceptance, `service_milestone_allocations` rows are created for each milestone. Minimum milestone amount is R50; milestone amounts must sum exactly to `subtotal`.

---

## 18. `quote_line_items`

The individual billable items making up a quote.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `quote_id` | `uuid` FK → `quotes.id` NOT NULL | Cascade delete |
| `description` | `text` NOT NULL | Line item description |
| `quantity` | `numeric(10,2)` NOT NULL | |
| `unit_price` | `numeric(10,2)` NOT NULL | |
| `line_total` | `numeric(10,2)` NOT NULL | |
| `amount` | `numeric(10,2)` NOT NULL | Mirrors `line_total`; retained for compatibility |
| `display_order` | `integer` NOT NULL | |
| `created_at` | `timestamptz` | |

**Context:** Purely for display purposes — the `quotes.subtotal` is the authoritative total. Line items appear in quote emails and the quote detail UI.

---

## 19. `service_milestones`

An individual payment stage within a quote. Each milestone becomes one independent payment.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `quote_id` | `uuid` FK → `quotes.id` NOT NULL | Cascade delete |
| `title` | `text` NOT NULL | e.g. "Initial design mockup", "Final delivery" |
| `description` | `text` | |
| `percentage` | `numeric(5,2)` NOT NULL | Percentage of the quote total (calculated from `amount`) |
| `amount` | `numeric(10,2)` NOT NULL | ZAR amount for this milestone; must be ≥ R50 |
| `expected_date` | `timestamptz` | Target delivery date (display only) |
| `status` | `text` NOT NULL | `'pending'`, `'in_progress'`, `'completed'` |
| `display_order` | `integer` NOT NULL | Determines payment sequence |
| `completed_at` | `timestamptz` | Set when funds are released |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** Created alongside the quote in one DB transaction. One `service_milestone_allocations` row is created per milestone when the quote is accepted. Milestone amounts must sum exactly (integer cent check) to `quotes.subtotal`. The sequential payment order is determined by `service_milestone_allocations.sequence_number`.

---

## 20. `service_milestone_allocations`

The payment tracking record for a single milestone. Maps the milestone to its TradeSafe transaction and tracks the local allocation lifecycle state.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `milestone_id` | `uuid` FK → `service_milestones.id` NOT NULL | Cascade delete |
| `quote_id` | `uuid` FK → `quotes.id` NOT NULL | Cascade delete |
| `sequence_number` | `integer` NOT NULL | 0-based; determines unlock order |
| `tradesafe_transaction_id` | `text` | Null until payment confirmed by webhook/worker |
| `tradesafe_allocation_id` | `text` | Null until payment confirmed |
| `amount` | `numeric(10,2)` NOT NULL | Milestone amount in ZAR |
| `description` | `text` NOT NULL | Passed to TradeSafe at checkout creation |
| `metadata` | `jsonb` NOT NULL | Arbitrary context (e.g. milestone title, quote reference) |
| `state` | `text` | Local allocation state; no DB default — must be set explicitly |
| `attempt_count` | `integer` NOT NULL | Number of checkout attempts for this milestone |
| `started_at` | `timestamptz` | When `allocationStartDelivery` succeeded |
| `completed_at` | `timestamptz` | |
| `last_synced_at` | `timestamptz` | Last time the worker synced TradeSafe state |
| `released_at` | `timestamptz` | When funds were released |
| `cancelled_at` | `timestamptz` | |
| `tradesafe_fixed_fee` | `numeric(10,2)` | Fee snapshot |
| `payment_processing_fee` | `numeric(10,2)` | |
| `vat_on_fees` | `numeric(10,2)` | |
| `platform_fee` | `numeric(10,2)` | |
| `total_payable` | `numeric(12,2)` | |
| `milestone_amount` | `numeric(12,2)` | |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Local state values:** `CREATED` → `PAYMENT_PENDING` → `INITIATED` → `PENDING_CONFIRMATION` → `FUNDS_RELEASED`. Negative paths: `DISPUTED`, `REFUNDED`, `CANCELED`, `DECLINED`, `ABANDONED`, `LEGAL`, `ADMIN_CANCELED`, `ADMIN_REFUNDED`, `PAYMENT_FAILED`, `PAYMENT_ERROR`.

**Context:** `tradesafe_transaction_id` and `tradesafe_allocation_id` are intentionally left null until the payment webhook/worker confirms success — this prevents orphaned references from abandoned checkouts. The `sequence_number` is the unlock key: milestone N+1 cannot be paid until milestone N has `state = 'FUNDS_RELEASED'`. Fee columns are captured at checkout and are immutable afterward.

---

## 21. `tradesafe_reconciliation_jobs`

Durable job queue for the background worker. Each row is a unit of work the worker must process — polling TradeSafe state, auto-accepting delivery, auto-cancelling disputes, or retrying failed start-delivery calls.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `allocation_id` | `uuid` FK → `service_milestone_allocations.id` NOT NULL | Cascade delete |
| `quote_id` | `uuid` FK → `quotes.id` NOT NULL | Cascade delete |
| `transaction_id` | `text` NOT NULL | TradeSafe transaction ID for API polling |
| `tradesafe_allocation_id` | `text` NOT NULL | TradeSafe allocation ID |
| `job_type` | `text` NOT NULL | `'poll_state_sync'`, `'auto_accept_delivery'`, `'auto_cancel_disputed'`, `'retry_auto_start'` |
| `status` | `text` NOT NULL | `'pending'`, `'processing'`, `'completed'`, `'failed'`, `'cancelled'` |
| `run_at` | `timestamptz` NOT NULL | Worker claims jobs where `run_at <= now()` and `status = 'pending'` |
| `attempts` | `integer` NOT NULL | |
| `max_attempts` | `integer` NOT NULL | Default 5 |
| `last_error` | `text` | Last failure message |
| `locked_at` | `timestamptz` | Set when the worker claims the job; prevents double-processing |
| `locked_by` | `text` | Worker ID that claimed the job |
| `result` | `jsonb` | Output from a completed job |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Unique constraint:** `tradesafe_job_dedup_idx` on `(allocation_id, job_type, status)` — only one `pending` job of each type per allocation at a time.

**Indexes:** `run_at + status` (primary claim query), `allocation_id`, `transaction_id`, `status`.

**Context:** The worker claims up to `BATCH_SIZE` (default 5) due jobs per loop iteration (every 5 seconds). Failed jobs are postponed by `RETRY_BACKOFF_MS` (default 10 minutes) up to `max_attempts`. The deduplication unique constraint prevents the same job type from being enqueued twice for the same allocation while one is still pending.

---

## 22. `tradesafe_event_logs`

Audit log of all events received from TradeSafe (webhooks and worker polls) and internal escalation events.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `event_id` | `text` NOT NULL | Unique identifier for the event (used for idempotency) |
| `event_type` | `text` NOT NULL | e.g. `'allocation.FUNDS_RELEASED'`, `'escrow.arbitration.required'` |
| `source` | `text` NOT NULL | `'webhook'` or `'poll'` or `'worker'` |
| `payload` | `jsonb` NOT NULL | Full raw event payload |
| `processing_status` | `text` NOT NULL | `'pending'`, `'processed'`, `'failed'` |
| `error` | `text` NOT NULL | Error message if processing failed |
| `processed_at` | `timestamptz` | |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Context:** Every call to `processTradeSafeEvent()` writes here before and after processing. The `event_id` uniqueness prevents duplicate processing of the same webhook firing. Worker-generated events (arbitration escalation, timeout warnings) are also logged here with `source = 'worker'` for audit and alerting.

---

## 23. `arbitration_evidence`

Files and descriptions submitted by buyer or seller during platform arbitration.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `escrow_transaction_id` | `uuid` FK → `escrow_transactions.id` NOT NULL | Cascade delete |
| `submitter_id` | `uuid` FK → `profiles.id` NOT NULL | Cascade delete |
| `submitter_role` | `text` NOT NULL | `'buyer'` or `'seller'` |
| `description` | `text` | Written explanation |
| `file_paths` | `text[]` | Storage paths in the Supabase `dispute-evidence` bucket |
| `created_at` | `timestamptz` | |

**Context:** Submitted after a transaction reaches `FUNDS_FROZEN_FOR_DISPUTE`. Both parties can submit evidence independently. The admin reviews this table alongside `escrow_transaction_messages` when adjudicating.

---

## 24. `arbitration_decisions`

Admin rulings recorded after reviewing arbitration evidence.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `escrow_transaction_id` | `uuid` FK → `escrow_transactions.id` NOT NULL | Cascade delete |
| `admin_email` | `text` NOT NULL | Which admin made the decision |
| `decision_type` | `text` NOT NULL | `'full_refund_buyer'`, `'full_release_seller'`, `'partial_refund'`, `'escalate_tradesafe'` |
| `partial_refund_buyer_amount` | `numeric(12,2)` | Set when `decision_type = 'partial_refund'` |
| `decision_notes` | `text` | Admin reasoning |
| `executed_at` | `timestamptz` | When the decision was actioned on TradeSafe |
| `created_at` | `timestamptz` | |

**Context:** `partial_refund` decisions are executed directly by the admin without a consent request. `full_refund_buyer` and `full_release_seller` require both parties to consent via `arbitration_consent_requests` before execution.

---

## 25. `arbitration_consent_requests`

Consent requests sent to both parties before executing a full-refund or full-release arbitration ruling.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `escrow_transaction_id` | `uuid` FK → `escrow_transactions.id` NOT NULL | Cascade delete |
| `action_type` | `text` NOT NULL | `'full_refund_buyer'` or `'full_release_seller'` |
| `admin_notes` | `text` | Explanation sent to both parties |
| `admin_email` | `text` NOT NULL | |
| `buyer_consented_at` | `timestamptz` | Set when buyer clicks "Consent" |
| `buyer_rejected_at` | `timestamptz` | Set when buyer clicks "Reject" |
| `seller_consented_at` | `timestamptz` | Set when seller clicks "Consent" |
| `seller_rejected_at` | `timestamptz` | Set when seller clicks "Reject" |
| `expires_at` | `timestamptz` NOT NULL | 24h from creation; if either party hasn't responded by then, auto-escalate to TradeSafe |
| `executed_at` | `timestamptz` | When the decision was actioned |
| `created_at` | `timestamptz` | |

**Context:** Both `buyer_consented_at` and `seller_consented_at` must be set before `expires_at` for the ruling to execute on-platform. If either party rejects or the window expires, the platform escalates to TradeSafe's own dispute team and updates `escrow_transactions.status = 'ARBITRATION_ESCALATED'`.

---

## 26. `listing_views`

Tracks individual visits to listing detail pages and cart-add events for analytics.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `listing_id` | `uuid` FK → `listing.id` NOT NULL | Cascade delete |
| `business_id` | `uuid` FK → `businesses.id` NOT NULL | Cascade delete; denormalised for fast business-level queries |
| `profile_id` | `uuid` FK → `profiles.id` | Set null on delete; null = anonymous view |
| `impression_type` | `text` NOT NULL | `'view'`, `'add_to_cart'`, `'share'` |
| `created_at` | `timestamptz` | |

**Indexes:** `(business_id, created_at)` and `(listing_id, created_at)` — optimised for the dashboard analytics queries which filter by business and time range.

**Context:** Anonymous views (unauthenticated users) are recorded with `profile_id = null`. Used in the business analytics dashboard to show view counts, add-to-cart rates, and top listings over a date range.

---

## 27. `reviews`

Star ratings and comments left by buyers after a completed transaction.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `transaction_type` | `text` NOT NULL | `'product'` or `'service'` |
| `transaction_id` | `uuid` NOT NULL | `orders.id` (product) or `quotes.id` (service) — not a FK, polymorphic |
| `business_id` | `uuid` FK → `businesses.id` NOT NULL | Cascade delete |
| `reviewer_profile_id` | `uuid` FK → `profiles.id` NOT NULL | Buyer who left the review |
| `reviewee_profile_id` | `uuid` FK → `profiles.id` NOT NULL | Seller being reviewed |
| `rating` | `integer` NOT NULL | 1–5 stars |
| `comment` | `text` | |
| `created_at` | `timestamptz` | |

**Unique constraint:** `reviews_transaction_reviewer_unique` on `(transaction_type, transaction_id, reviewer_profile_id)` — one review per buyer per transaction.

**Indexes:** `business_id` and `(business_id, created_at)`.

**Context:** Review eligibility is transaction-locked — only buyers who completed a transaction can leave a review. v1 is buyer-only (no seller reviews of buyers). The polymorphic `transaction_id` is intentional; the `transaction_type` discriminates between the two.

---

## 28. `cost_items`

Reusable cost templates defined by a business for recurring expense tracking.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `business_id` | `uuid` FK → `businesses.id` NOT NULL | Cascade delete |
| `name` | `text` NOT NULL | e.g. "Chicken Breast", "Packaging", "Fuel" |
| `default_cost` | `numeric(10,2)` | Optional fallback unit cost |
| `unit` | `text` NOT NULL | e.g. `'kg'`, `'litre'`, `'unit'` |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Index:** `cost_items_business_id_idx` on `business_id`.

**Context:** Business owners define their recurring cost types once here, then log actual monthly quantities via `cost_entries`. Used in the business cost-management dashboard to track expenses against revenue.

---

## 29. `cost_entries`

Monthly cost submissions linked to a cost item template.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `cost_item_id` | `uuid` FK → `cost_items.id` NOT NULL | Cascade delete |
| `business_id` | `uuid` FK → `businesses.id` NOT NULL | Cascade delete; denormalised for fast queries |
| `cost_per_unit` | `numeric(10,2)` NOT NULL | Actual cost per unit for this entry |
| `quantity` | `numeric(12,2)` NOT NULL | |
| `total_cost` | `numeric(12,2)` NOT NULL | `cost_per_unit × quantity` (pre-calculated) |
| `entry_date` | `timestamptz` NOT NULL | Exact date of submission |
| `month_bucket` | `text` NOT NULL | `'YYYY-MM'` string for grouping (e.g. `'2026-06'`) |
| `created_at` | `timestamptz` | |

**Indexes:** `(business_id, month_bucket)` and `cost_item_id`.

**Context:** `month_bucket` allows fast monthly aggregations without date truncation in queries. `total_cost` is pre-calculated at insertion time. Used in the cost management dashboard to show month-over-month expense trends per cost item.

---

## 30. `analytics_daily_rollups`

Pre-aggregated daily metrics per business for fast dashboard loading.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `business_id` | `uuid` FK → `businesses.id` NOT NULL | Cascade delete |
| `date` | `date` NOT NULL | YYYY-MM-DD bucket |
| `total_orders` | `integer` | |
| `completed_orders` | `integer` | |
| `total_revenue` | `numeric(12,2)` | |
| `unique_customers` | `integer` | |
| `total_listing_views` | `integer` | |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Unique constraint:** `analytics_daily_rollups_business_date_unique` on `(business_id, date)`.

**Context:** Optional pre-aggregation layer. Intended to be upserted by a background job or triggered after order completion to avoid expensive on-demand aggregations for the analytics dashboard. Currently optional — the dashboard may fall back to live queries.

---

## 31. `categories`

Top-level marketplace category definitions.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `value` | `text` NOT NULL UNIQUE | Machine-readable slug (e.g. `'food_and_beverage'`) |
| `label` | `text` NOT NULL UNIQUE | Display name (e.g. `'Food & Beverage'`) |
| `type` | `text` NOT NULL | `'product'` or `'service'` |
| `created_at` | `timestamptz` | |

**Context:** Used in the business onboarding form (`businesses.category` stores an array of category `value` strings) and the browse/filter UI. The `type` field separates product categories from service categories.

---

## 32. `subcategories`

Second-level category groupings linked to a parent category.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `category_id` | `uuid` FK → `categories.id` | Cascade delete |
| `value` | `text` NOT NULL UNIQUE | |
| `label` | `text` NOT NULL UNIQUE | |
| `created_at` | `timestamptz` | |

**Context:** Used in `business_sections.subcategory` and listing filters to provide a second level of categorisation within a category.

---

## 33. `banks`

Lookup table of South African banks for profile/payout setup.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `value` | `text` NOT NULL | Bank code / slug |
| `label` | `text` NOT NULL | Display name |
| `created_at` | `timestamptz` | |

**Context:** Used in forms where users enter banking details. Values passed to TradeSafe when linking a seller's bank account.

---

## 34. `genders`

Lookup table of gender options for profile completion.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `value` | `text` NOT NULL UNIQUE | |
| `label` | `text` NOT NULL | |
| `display_order` | `integer` NOT NULL | |

---

## 35. `ethnicities`

Lookup table of ethnicity options for profile completion.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `value` | `text` NOT NULL UNIQUE | |
| `label` | `text` NOT NULL | |
| `display_order` | `integer` NOT NULL | |

---

## 36. `employment_statuses`

Lookup table of employment status options for profile completion.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `value` | `text` NOT NULL UNIQUE | |
| `label` | `text` NOT NULL | |
| `display_order` | `integer` NOT NULL | |

---

## 37. `provinces`

Lookup table of South African provinces for address fields.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `value` | `text` NOT NULL UNIQUE | e.g. `'gauteng'` |
| `label` | `text` NOT NULL | e.g. `'Gauteng'` |
| `display_order` | `integer` NOT NULL | |

---

## Entity Relationship Summary

```
profiles
  └── businesses (profiles_id)
        ├── business_sections (business_id)
        │     ├── listing (business_section_id)
        │     └── service_forms (section_id)
        │           └── service_form_fields (form_id)
        ├── service_conversations (business_id)
        │     ├── service_messages (conversation_id)
        │     ├── service_form_submissions (conversation_id)
        │     │     └── service_form_responses (submission_id)
        │     └── quotes (conversation_id)
        │           ├── quote_line_items (quote_id)
        │           ├── service_milestones (quote_id)
        │           │     └── service_milestone_allocations (milestone_id)
        │           │           └── tradesafe_reconciliation_jobs (allocation_id)
        │           └── escrow_transactions (quote_id)
        ├── orders (business_id)
        │     ├── order_items (order_id)
        │     └── escrow_transactions (order_id)
        ├── listing_views (business_id)
        ├── reviews (business_id)
        ├── cost_items (business_id)
        │     └── cost_entries (cost_item_id)
        └── analytics_daily_rollups (business_id)

escrow_transactions
  ├── escrow_transaction_messages (transaction_id)
  ├── arbitration_evidence (escrow_transaction_id)
  ├── arbitration_decisions (escrow_transaction_id)
  └── arbitration_consent_requests (escrow_transaction_id)

Lookup tables (no FK dependencies):
  categories → subcategories
  banks
  genders
  ethnicities
  employment_statuses
  provinces
```
