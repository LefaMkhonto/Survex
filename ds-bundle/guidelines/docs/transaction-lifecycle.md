# Survex Transaction Lifecycle — Complete Reference

---

## Key Terminology

| Term | Meaning |
|------|---------|
| **Local allocation state** | `service_milestone_allocations.state` — what the platform believes about TradeSafe's allocation |
| **Escrow status** | `escrow_transactions.status` — the platform's own lifecycle state for a single payment unit |
| **TradeSafe remote state** | What TradeSafe's API actually reports for the allocation |
| **Worker** | `workers/tradesafe-worker.ts` — long-running background process that polls TradeSafe and drives timeouts |

---

## Part 1 — PRODUCT TRANSACTION

### 1.1 Happy Path

**Phase 1: Cart → Checkout**

1. Buyer adds items to cart (`product_cart`). Each item stores `listing_id`, `quantity`, `selected_customisations`, `calculated_unit_price`, `line_total`.
2. Buyer initiates checkout (`checkoutProductCart` in `actions/product-checkout.ts`):
   - Auth check
   - Cart fetched; must be non-empty and all items from the **same business** (single-seller constraint — multiple sellers in one cart is rejected)
   - Listing prices re-validated server-side from current DB values (cart prices not trusted)
   - Customisation adjustments recalculated on top of `base_price` (falls back to `price` if `base_price` is 0)
   - Delivery fee calculated via `calculateDeliveryFee()` against the business's delivery config (flat fee, conditional threshold, discount percentage)
   - `checkoutTotal = productSubtotal + deliveryFee`
   - Order row inserted into `orders` with `status = 'payment_pending'`, TradeSafe IDs blank
   - `createTradeSafeTransactionForProductOrder()` is called — creates the TradeSafe transaction + single allocation and returns `checkoutLink`, `transactionId`, `allocationId`
   - If TradeSafe creation fails, the order row is **deleted** (rollback)
   - Order updated with `tradesafe_transaction_id`, `tradesafe_allocation_id`
   - Order line-items snapshot written to `order_items` (cart is **not** cleared yet — buyer can retry if payment fails)
   - Returns `checkoutLink` to frontend

   > **Local state:** `orders.status = 'payment_pending'`
   > **TradeSafe remote state:** `PAYMENT_PENDING`
   > **Email:** none

**Phase 2: Payment**

3. Buyer is redirected to TradeSafe's hosted checkout page and pays.
4. TradeSafe emits a webhook **or** the worker polls and detects the state change.
5. `processTradeSafeEvent()` is called (from either path), which:
   - Maps the event to the local order via `tradesafe_transaction_id` / `tradesafe_allocation_id`
   - Creates an `escrow_transactions` row linking the order to the allocation with `status = 'INITIATED'`
   - Updates `orders.status` to `'in_transit'` (seller's cue that payment is confirmed)
   - Cart items for this buyer are cleared

   > **Local escrow state:** `INITIATED`
   > **TradeSafe remote state:** `FUNDS_DEPOSITED` → `INITIATED` after `allocationStartDelivery`
   > **Email:** `sendProductOrderEmails(orderId)` — buyer gets order receipt (line items, total, delivery address); seller gets new-order notification

**Phase 3: Seller Dispatches**

6. Seller calls `dispatchProductOrder(orderId, { trackingNumber, courierName, trackingLink, ... })`:
   - Calls `sendProductForDelivery()` from `src/lib/escrow-transactions.ts`
   - Updates `orders.status = 'in_transit'`, sets tracking fields, `in_transit_at` timestamp
   - Escrow remains `INITIATED`
   - Calls TradeSafe `startDelivery` mutation on the allocation

   > **Local escrow state:** `INITIATED`
   > **Email:** `notifyOrderDispatched(orderId)` — buyer notified with tracking info

**Phase 4: Seller Confirms Delivery**

7. Seller marks delivery complete via `confirmProductOrderDelivery(orderId)`:
   - Calls `confirmProductDelivery()` in escrow helper
   - Updates `orders.status = 'delivered'`
   - Updates escrow: `status = 'PENDING_CONFIRMATION'`, sets `delivery_confirmed_at = now()`
   - **Does NOT call TradeSafe yet** — platform tracks locally first
   - Worker schedules auto-accept job at `delivery_confirmed_at + 24 hours`

   > **Local escrow state:** `PENDING_CONFIRMATION`
   > **Email:** `notifyDeliveryPendingConfirmation(orderId)` — buyer told "confirm or dispute within 24h"

**Phase 5: Buyer Accepts**

8. Buyer clicks "Accept delivery":
   - Platform calls TradeSafe `allocationAcceptDelivery`
   - Escrow updated: `status = 'COMPLETED'`, `completed_at = now()`
   - `orders.status = 'completed'`, `orders.completed_at = now()`

   > **Local escrow state:** `COMPLETED` (terminal)
   > **TradeSafe remote state:** `FUNDS_RELEASED` — funds sent to seller's TradeSafe wallet
   > **Email:** none explicitly for products at this step

**OR — Auto-Accept after 24 hours (buyer inactive):**
   - Worker's `processEscrowTimeouts()` finds escrow in `PENDING_CONFIRMATION` where `delivery_confirmed_at` is > 24h ago
   - Calls `allocationAcceptDelivery` on TradeSafe
   - Updates escrow to `COMPLETED`, order to `completed`
   - Also updates linked `service_milestone_allocations.state = 'FUNDS_RELEASED'` if applicable

---

### 1.2 Product Cancellation Paths

**Case A: Cancellation while `INITIATED` (before delivery)**

- Buyer or seller can request cancellation immediately; no mutual agreement required.
- Platform calls `cancelTransaction` on TradeSafe directly.
- Escrow → `CANCELLED`, order → `cancelled`.
- If funds were deposited, TradeSafe handles the immediate refund.

**Case B: Cancellation after delivery dispatched**

- Buyer initiates via `cancelProductOrder(orderId)` → calls `requestProductCancel()`
- Escrow → `AWAITING_SELLER_CANCEL`, `cancellation_requested_at = now()`
- **Email:** `notifyOrderCancelled(orderId)` — seller sees cancellation request

Seller has **24 hours** to respond:

| Seller action | Outcome |
|---------------|---------|
| Accept cancel | Platform calls `cancelTransaction` → escrow `CANCELLED`, order `cancelled`, buyer refunded |
| Reject cancel | Escrow reverts to previous state |
| No response (24h elapsed) | Worker auto-calls `cancelTransaction` → escrow `CANCELLED`, order `cancelled` |

---

### 1.3 Product Dispute Path

**Trigger:** Buyer clicks "Dispute" during the `PENDING_CONFIRMATION` window.

1. Buyer submits dispute with a message.
2. Escrow → `DISPUTED`, `dispute_count` incremented, `last_action_at = now()`, `orders.status = 'disputed'`.
3. **Email:** `notifyDisputeAcknowledged(orderId)` — both parties notified.

**Seller responses:**

| Seller action | Outcome | Email |
|---------------|---------|-------|
| Acknowledge & re-dispatch | Escrow reverts to `INITIATED`; seller redispatches → re-enters `PENDING_CONFIRMATION` | `notifyDisputeAcknowledged` |
| Offer refund | `sellerRefundAfterDispute()` → `cancelTransaction` → escrow `CANCELLED`, order `cancelled` | `notifyRefundIssued` |
| Escalate to arbitration | `sellerEscalateToArbitration()` → escrow `ARBITRATION` / `FUNDS_FROZEN_FOR_DISPUTE`, `arbitration_at = now()` | `notifyArbitrationStarted` |
| No response (24h elapsed, dispute_count < 3) | Worker auto-calls `cancelTransaction` → escrow `CANCELLED`, order `cancelled`, buyer refunded | — |
| Third dispute (dispute_count >= 3) | Worker freeze sequence (see Part 4) → `FUNDS_FROZEN_FOR_DISPUTE` | — |

---

## Part 2 — SERVICE TRANSACTION

Services differ fundamentally from products:
- No shopping cart — work is scoped by a **conversation** and a **quote**
- Payment is split into **milestones** — each milestone is a fully independent TradeSafe transaction
- Milestones are sequential (milestone N cannot start until milestone N-1 reaches `FUNDS_RELEASED`)

### 2.1 Phase 1: Discovery & Inquiry

1. Customer finds a service listing on `/browse`.
2. Customer starts a conversation (`createServiceConversation()`):
   - Creates `service_conversations` row linking `listing_id`, `business_id`, `customer_profile_id`
   - If the service section has an active `service_form`, customer fills it out; a `service_form_submissions` + `service_form_responses` snapshot is stored
   - First `service_messages` row inserted; `first_customer_message_at` set
3. Both parties can chat freely via `service_messages`.

   > **Email (each new message):** `sendServiceMessageNotification()` — the OTHER party (not the sender) gets an email with the message body and a conversation link. `first_business_reply_at` is set on the first business response.

---

### 2.2 Phase 2: Quote Creation

4. Seller (business owner) creates a quote via `createQuote()` (`actions/create-quote.ts`):
   - Validates caller is the business owner of the conversation's business
   - Calculates `subtotal` from line items
   - Each milestone must be **≥ R50**; milestone amounts must sum exactly to the quote subtotal (integer cent comparison to avoid floating-point drift)
   - DB transaction inserts:
     - `quotes` row (`status = 'pending'`)
     - `quote_line_items` rows (description, qty, unit price, line total)
     - `service_milestones` rows (`status = 'pending'`, percentage + amount)
     - A system `service_messages` row: "A quote has been sent. Please review and accept or decline."
   - `service_milestone_allocations` rows are **not** created yet

   > **Quote state:** `pending`
   > **Milestone state:** `pending`
   > **Email:** `sendQuoteSentToBuyer(quoteId)` — buyer gets quote details (line items, milestones, total, notes) with a link to the conversation

---

### 2.3 Phase 3: Quote Response

**Buyer Accepts:**

5. Buyer clicks "Accept" → `acceptQuote()`:
   - Sets `quotes.status = 'accepted'`, `accepted_at = now()`
   - For each milestone, creates a `service_milestone_allocations` row with:
     - `state = 'CREATED'`
     - `sequence_number` = milestone index (0-based)
     - `tradesafe_transaction_id = null`, `tradesafe_allocation_id = null`

   > **Email:** `sendQuoteAcceptedEmails(quoteId)` — both parties get the full quote summary marked "accepted"

**Buyer Declines:**

5. Buyer clicks "Decline" → `declineQuote()`:
   - Sets `quotes.status = 'declined'`, `declined_at = now()`
   - No allocations created; seller may create a revised quote in the same conversation

   > **Email:** `sendQuoteDeclinedEmails(quoteId)` — both parties notified

---

### 2.4 Phase 4: Milestone Payment

**Sequential unlock rule:** Only `sequence_number = 0` can be paid immediately. Each subsequent milestone unlocks only when the previous one reaches `FUNDS_RELEASED`.

6. Buyer initiates payment for Milestone 1:
   - Server validates `allocation.state === 'CREATED'` and sequence is correct
   - Calls TradeSafe to create a **new, independent transaction** scoped to this milestone amount; receives `checkoutLink` + `transactionId`
   - Local allocation: `state = 'PAYMENT_PENDING'` — **remote TradeSafe IDs not stored yet**
   - `tradesafe_reconciliation_jobs` row inserted:
     - `allocation_id` = local allocation UUID
     - `transaction_id` = TradeSafe transactionId
     - `job_type = 'poll_state_sync'`
     - `run_at = now()`
   - Buyer redirected to TradeSafe checkout

   > **Local allocation state:** `PAYMENT_PENDING`
   > **TradeSafe remote state:** `PAYMENT_PENDING`

   **Payment failure / abandonment:** TradeSafe allocation goes to `PAYMENT_FAILED` or `ABANDONED`. Worker detects this via polling but `shouldSkipPollStateSync` prevents overwriting protected local states. Buyer can retry — same allocation row reused, state reset to `CREATED`.

7. Buyer completes payment. TradeSafe webhook fires or worker polls.
8. `processTradeSafeEvent()` runs:
   - Maps event to local allocation via reconciliation job's `transaction_id`
   - Persists `tradesafe_transaction_id` and `tradesafe_allocation_id` into `service_milestone_allocations`
   - Creates `escrow_transactions` row (`status = 'INITIATED'`)
   - Updates `service_milestones.status = 'in_progress'`
   - Calls TradeSafe `allocationStartDelivery`

   > **Local allocation state:** `INITIATED`
   > **Local escrow state:** `INITIATED`
   > **TradeSafe remote state:** `INITIATED`
   > **Email:** `sendMilestoneDeliveryStartedEmails(allocationId)` — buyer: "[Business] started work on [Milestone]"; seller: "Delivery started — [Milestone]"

   If `allocationStartDelivery` fails, a `retry_auto_start` job is enqueued and retried with 10-minute backoff (max 5 attempts).

---

### 2.5 Phase 5: Seller Marks Delivery

9. Seller completes work and marks the milestone as delivered:
   - Local allocation: `state = 'PENDING_CONFIRMATION'`
   - Escrow: `status = 'PENDING_CONFIRMATION'`, `delivery_confirmed_at = now()`
   - **Does NOT call TradeSafe `completeDelivery`** — platform intentionally omits this to retain control
   - Worker schedules `auto_accept_delivery` job at `delivery_confirmed_at + 24h`

   > **Local allocation state:** `PENDING_CONFIRMATION`
   > **Local escrow state:** `PENDING_CONFIRMATION`
   > **TradeSafe remote state:** Still `INITIATED` (platform has not told TradeSafe the seller delivered)
   > **Email:** `sendMilestoneDeliveryCompletedEmails(allocationId)` — buyer: "Action required: review delivery for [Milestone]"; seller: "Delivery marked complete — awaiting buyer confirmation"

---

### 2.6 Phase 6A: Buyer Accepts (Happy Path)

10. Buyer clicks "Accept delivery":
    - Platform calls TradeSafe `allocationAcceptDelivery`
    - Local allocation → `FUNDS_RELEASED`, `released_at = now()`
    - Escrow → `COMPLETED`, `completed_at = now()`
    - Milestone status → `completed`, `completed_at = now()`
    - If this is not the last milestone, the next allocation becomes unlockable for payment
    - If this IS the last milestone, the parent `service_transactions` record updates to `completed`

    > **Local allocation state:** `FUNDS_RELEASED` (terminal)
    > **Local escrow state:** `COMPLETED` (terminal)
    > **TradeSafe remote state:** `FUNDS_RELEASED` — funds released to seller
    > **Email:** `sendMilestoneFundsReleasedEmails(allocationId)` — buyer: "Funds released for [Milestone]"; seller: "Funds released — [Milestone]". Includes "Next milestone: [Title]" if applicable.

**OR — Auto-Accept after 24 hours (buyer inactive):**
    - Worker finds escrow in `PENDING_CONFIRMATION` with `delivery_confirmed_at + 24h <= now()`
    - Same sequence as manual accept: `allocationAcceptDelivery`, all local states updated
    - For product transactions, also updates `orders.status = 'completed'`

---

### 2.7 Milestone Sequencing (Multi-Milestone Service)

After Milestone 1 reaches `FUNDS_RELEASED`:
- Milestone 2's allocation (`sequence_number = 1`) becomes payable
- The checkout flow repeats independently for Milestone 2
- Each milestone has its own TradeSafe transaction and escrow row
- Milestones **cannot** be paid in parallel — strictly sequential

---

## Part 3 — SERVICE DISPUTE LIFECYCLE

### 3.1 First Dispute (dispute_count = 1)

**Trigger:** Buyer clicks "Dispute" during `PENDING_CONFIRMATION` window.

1. Buyer submits dispute with a message:
   - Message stored in `escrow_transaction_messages` with `message_type = 'dispute_comment'`
   - Local allocation: `state = 'DISPUTED'`
   - Escrow: `status = 'DISPUTED'`, `dispute_count = 1`, `dispute_attempt_number = 1`, `last_action_at = now()`

   > **Email:** `sendMilestoneDisputedEmails({ allocationId, message })` — buyer: "Dispute submitted for [Milestone]"; seller: "Dispute opened on [Milestone] — respond within 24h"

2. Seller's options within **24 hours**:

| Seller action | Outcome | Email |
|---------------|---------|-------|
| Acknowledge & redo work | Escrow resets to `INITIATED`; seller can re-mark delivered → re-enters `PENDING_CONFIRMATION` | — |
| Refund buyer | `cancelTransaction` on TradeSafe → escrow `CANCELLED`, allocation `REFUNDED` | `sendMilestoneCancelledEmails` |
| No response (24h elapsed, dispute_count < 3) | Worker auto-calls `cancelTransaction` → escrow `CANCELLED`, allocation `REFUNDED` | — |

---

### 3.2 Second Dispute (dispute_count = 2)

Same flow as the first dispute. Buyer disputes again after seller re-delivers.
- `dispute_count = 2`, `dispute_attempt_number = 2`
- Same 24h seller response window and same outcome options

---

### 3.3 Third Dispute → Arbitration Escalation (dispute_count = 3)

This is a hard threshold. On the third dispute:

1. Worker detects `dispute_count >= 3` on a `DISPUTED` escrow.
2. Worker calls in sequence:
   - TradeSafe `allocationCompleteDelivery` (moves TradeSafe to DELIVERED state)
   - TradeSafe `allocationDisputeDelivery` (triggers TradeSafe's dispute freeze)
3. Escrow → `FUNDS_FROZEN_FOR_DISPUTE`, `arbitration_at` set
4. Logs `escrow.arbitration.required` event in `tradesafe_event_logs`

From this point:
- No further buyer disputes allowed
- No normal seller cancel path available
- Funds are frozen at TradeSafe

Both parties may submit evidence via `arbitration_evidence`:
- `submitter_role`: `buyer` | `seller`
- `description`: written explanation
- `file_paths`: files uploaded to Supabase `dispute-evidence` bucket

---

## Part 4 — ARBITRATION (both product and service)

### 4.1 Admin-Mediated Arbitration

Once a transaction reaches `FUNDS_FROZEN_FOR_DISPUTE` or `ARBITRATION`:

1. Platform admin reviews `arbitration_evidence` from both parties.
2. Admin records a decision in `arbitration_decisions`:

| `decision_type` | Meaning |
|-----------------|---------|
| `full_refund_buyer` | Refund entire amount to buyer |
| `full_release_seller` | Release entire amount to seller |
| `partial_refund` | Split payout (with `partial_refund_buyer_amount`) |
| `escalate_tradesafe` | Hand off to TradeSafe's own arbitration team |

3. For `full_refund_buyer` or `full_release_seller`, admin sends a **consent request** (`arbitration_consent_requests`):
   - `expires_at = now() + 24h`
   - Both `buyer_consented_at` and `seller_consented_at` must be set within 24h

4. Consent outcomes:

| Outcome | Result |
|---------|--------|
| Both consent within 24h | Decision executed: `cancelTransaction` (refund) or `allocationAcceptDelivery` (release) |
| Either rejects or 24h expires | Automatically escalates to TradeSafe; `escrow.arbitration.timeout` event logged |

5. Worker monitors `ARBITRATION` escrows: if `last_action_at + 48h` passes, logs `escrow.arbitration.timeout` as a warning.

### 4.2 Arbitration State Progression

| Stage | Escrow Status |
|-------|--------------|
| Third dispute detected, TradeSafe freeze initiated | `FUNDS_FROZEN_FOR_DISPUTE` |
| Admin reviewing evidence | `ARBITRATION_PENDING` |
| Consent request sent, awaiting responses | `ARBITRATION` |
| Escalated to TradeSafe's own team | `ARBITRATION_ESCALATED` |

---

## Part 5 — TradeSafe Remote State Reference

| TradeSafe Remote State | Meaning |
|------------------------|---------|
| `CREATED` | Allocation exists, no checkout started |
| `PAYMENT_PENDING` | Buyer is on checkout page |
| `FUNDS_DEPOSITED` | Payment received, not yet accepted |
| `FUNDS_RECEIVED` | Funds cleared into TradeSafe |
| `INITIATED` | Delivery in progress |
| `DELIVERED` | Seller marked delivered at TradeSafe level |
| `PENDING_CONFIRMATION` | Buyer review period |
| `FUNDS_RELEASED` | Funds released to seller |
| `DISPUTED` | TradeSafe-level dispute |
| `DISPUTED_EXTENDED` | Extended dispute period |
| `DISPUTED_RENEGOTIATE` | Renegotiation in progress |
| `LEGAL` | Handed to legal — extreme terminal state |
| `CANCELED` | Cancelled at TradeSafe |
| `REFUNDED` | Refund completed |
| `DECLINED` | Allocation declined |
| `ABANDONED` | Checkout abandoned |
| `PAYMENT_FAILED` | Payment failed |
| `PAYMENT_ERROR` | Payment processing error |
| `ADMIN_CANCELED` | TradeSafe admin cancelled |
| `ADMIN_REFUNDED` | TradeSafe admin refunded |
| `ADMIN_SUSPENDED` | TradeSafe admin suspended |

**Worker protection rule (`shouldSkipPollStateSync`):** Once a local state is in the protected set (`FUNDS_RELEASED`, `PENDING_CONFIRMATION`, `DISPUTED`, `CANCELED`, `REFUNDED`, `DECLINED`, `ABANDONED`, `LEGAL`, `ADMIN_CANCELED`, `ADMIN_REFUNDED`), the worker will **not** downgrade it based on TradeSafe poll results. Only hard terminal remote states are allowed to overwrite local protected states. This prevents TradeSafe's eventual consistency from silently resetting a disputed or in-review transaction.

---

## Part 6 — Complete Email Notification Map

| Event | Trigger | Recipients | Template |
|-------|---------|------------|----------|
| User signs up | `sign-up` action | Buyer | `WelcomeSurvexEmail` |
| Service message sent | Message action | OTHER party only | `ServiceMessageEmail` |
| Quote sent | `createQuote` | Buyer | `QuoteSentEmail` |
| Quote accepted | `acceptQuote` | Buyer + Seller | `QuoteResponseEmail` (accepted) |
| Quote declined | `declineQuote` | Buyer + Seller | `QuoteResponseEmail` (declined) |
| Product order payment confirmed | Webhook / worker | Buyer + Seller | `OrderReceiptBuyerEmail` + `OrderNewSellerEmail` |
| Product order dispatched | `dispatchProductOrder` | Buyer | `notifyOrderDispatched` |
| Product delivery pending confirmation | `confirmProductOrderDelivery` | Buyer | `notifyDeliveryPendingConfirmation` |
| Milestone delivery started | Payment webhook / `allocationStartDelivery` | Buyer + Seller | `MilestoneDeliveryStartedEmail` |
| Milestone delivery marked complete | Seller marks delivered | Buyer + Seller | `MilestoneDeliveryCompletedEmail` |
| Milestone funds released | Buyer accept or auto-accept | Buyer + Seller | `MilestoneFundsReleasedEmail` |
| Milestone disputed | Buyer raises dispute | Buyer + Seller | `MilestoneDisputedEmail` |
| Dispute acknowledged (product) | Seller acknowledges | Buyer + Seller | `notifyDisputeAcknowledged` |
| Refund issued (product) | Seller refunds | Buyer + Seller | `notifyRefundIssued` |
| Product order cancelled | Cancel action | Buyer + Seller | `notifyOrderCancelled` |
| Milestone cancelled | Auto-cancel or seller concedes | Buyer + Seller | `MilestoneCancelledEmail` |
| Arbitration started (product) | `sellerEscalateOrderToArbitration` | Buyer + Seller | `notifyArbitrationStarted` |

> All email functions are **fire-and-forget** — they call `.catch(() => null)` and never block the primary action. Email failures are logged but do not cause transaction failures.

---

## Part 7 — Timeframes Summary

| Timeout | Duration | Triggered On | Outcome |
|---------|----------|-------------|---------|
| Buyer review window | **24 hours** from `delivery_confirmed_at` | `PENDING_CONFIRMATION` | Auto-accept → `COMPLETED` + `FUNDS_RELEASED` |
| Seller dispute response | **24 hours** from `last_action_at` | `DISPUTED` (dispute_count < 3) | Auto-cancel → buyer refunded |
| Seller cancel response | **24 hours** from `cancellation_requested_at` | `AWAITING_SELLER_CANCEL` | Auto-cancel → buyer refunded |
| Arbitration admin review | **48 hours** from `last_action_at` | `ARBITRATION` | Warning logged → admin alert |
| Arbitration consent window | **24 hours** from `expires_at` | `arbitration_consent_requests` | Escalate to TradeSafe if expired |
| Third dispute → freeze | **Immediate** when `dispute_count >= 3` | Worker loop | `FUNDS_FROZEN_FOR_DISPUTE` + TradeSafe freeze sequence |
| Worker poll interval | **5 seconds** (default) | Continuous | Jobs claimed in batches of 5 |
| Worker retry backoff | **10 minutes** (default) | Failed / retryable jobs | Re-enqueued with new `run_at` |
| Max job attempts | **5** | Per job | Status → `failed` after 5 tries |

---

## Part 8 — Edge Cases

**Product cart:**
- Cart is **not** cleared on checkout — only on confirmed payment. Abandoned checkouts leave the cart intact so the buyer can retry.
- Single-seller constraint is enforced server-side at checkout, not just in the UI.
- Price is re-validated at checkout against the live listing price. A price change between "add to cart" and "checkout" recalculates the total.

**Service milestones:**
- Remote TradeSafe IDs (`tradesafe_transaction_id`, `tradesafe_allocation_id`) are intentionally **not** persisted until the payment webhook confirms success. This prevents orphaned allocation references from failed checkouts.
- If payment succeeds but `allocationStartDelivery` fails, a `retry_auto_start` job is enqueued and retried with backoff — the buyer's funds are never lost.
- Milestone N+1 cannot be unlocked until milestone N is `FUNDS_RELEASED`. The unlock check is enforced server-side at the point of creating the TradeSafe checkout.
- Each milestone is a completely independent TradeSafe **transaction** (not an allocation under one transaction). Disputes and cancellations are isolated per milestone.
- Minimum milestone amount is **R50** (enforced in `createQuote`).
- Milestone amounts must reconcile exactly (integer cent comparison) to the quote subtotal.

**Worker idempotency:**
- `processTradeSafeEvent()` is the single canonical path for all state changes from TradeSafe — both webhook and poll paths route through it.
- Reconciliation job deduplication: `UNIQUE(allocation_id, job_type, status)` prevents duplicate `pending` jobs per type per allocation.
- Auto-accept and auto-cancel handlers check current local state before acting — if state has already moved (e.g., buyer accepted manually before the worker ran), the worker no-ops safely.

**Payment abandonment (service):**
- TradeSafe allocation goes to `PAYMENT_FAILED` or `ABANDONED`.
- `shouldSkipPollStateSync` prevents these states from overwriting a locally `DISPUTED` or `PENDING_CONFIRMATION` allocation.
- The allocation row reverts to `CREATED` so the buyer can retry payment for the same milestone without creating a new allocation.

**Arbitration evidence and consent:**
- Evidence is stored in Supabase's `dispute-evidence` bucket. File paths are stored in `arbitration_evidence.file_paths`.
- Consent requests have a hard 24h expiry. If either party rejects OR neither responds, the platform automatically escalates to TradeSafe.
- A `partial_refund` decision does not go through the consent flow — the admin executes it directly.

**Fee tracking:**
- Each `escrow_transactions` and `service_milestone_allocations` row stores a fee snapshot: `tradesafe_fixed_fee`, `payment_processing_fee`, `vat_on_fees`, `platform_fee`, `total_payable`, `milestone_amount`. These are captured at checkout time so fee changes do not retroactively affect recorded transactions.
- All monetary values are in ZAR. Helpers in `src/lib/money.ts` and `src/lib/fee-calculator.ts` are used for all fee calculations.
