# Service Milestone — Dispute & Arbitration Lifecycle

This document is the single source of truth for how a **service milestone**
transaction moves through delivery, disputes, and arbitration. It consolidates
what used to be three divergent code paths (the escrow helper, the TradeSafe
event poller, and the background worker) into one consistent model.

The platform owns the lifecycle. **TradeSafe only holds funds.** The real
TradeSafe dispute mutation (`allocationDisputeDelivery`) is called in exactly
**one** place: when a Survex admin escalates an unresolved internal arbitration
case to TradeSafe.

Related: [custom-escrow-architecture.md](custom-escrow-architecture.md),
[dispute-and-cancellation-architecture.md](dispute-and-cancellation-architecture.md).

---

## Escrow statuses (standardised)

| Status | Meaning |
| --- | --- |
| `INITIATED` | Milestone funded; seller working / delivering. |
| `PENDING_CONFIRMATION` | Seller marked delivered; buyer reviewing (24h auto-accept window). |
| `DISPUTED` | Buyer (or seller) raised a dispute; negotiation in progress. |
| `AWAITING_SELLER_CANCEL` | Buyer requested cancellation; seller has 24h to respond. |
| `FUNDS_FROZEN_FOR_DISPUTE` | **Stage 1 arbitration — handled internally by Survex.** Funds frozen, awaiting a Survex decision (refund or payout) via two-party consent. |
| `ARBITRATION_ESCALATED` | **Stage 2 arbitration — handed to TradeSafe.** `allocationDisputeDelivery` has been called; TradeSafe now owns the outcome. |
| `COMPLETED` | Funds released to the seller. Terminal. |
| `CANCELLED` | Funds refunded to the buyer. Terminal. |

> **Deprecated:** `ARBITRATION` and `ARBITRATION_PENDING` are no longer written.
> The two arbitration stages are `FUNDS_FROZEN_FOR_DISPUTE` (Survex-internal)
> and `ARBITRATION_ESCALATED` (handed to TradeSafe). Legacy rows may still carry
> the old values; treat them as equivalent to `FUNDS_FROZEN_FOR_DISPUTE` for
> read/UI purposes only.

`COMPLETED` and `CANCELLED` are terminal. Nothing — not a seller re-confirming
delivery, not a poll sync — may move a transaction out of a terminal state.

---

## Lifecycle

### 1. Delivery & buyer review

1. Milestone is funded → `INITIATED`.
2. Seller marks delivery complete → `PENDING_CONFIRMATION`.
3. Buyer accepts → `COMPLETED` (funds released, next milestone unlocks), or the
   24h auto-accept worker accepts on the buyer's behalf.

### 2. Dispute & negotiation (the "3-strike" rule)

1. Buyer disputes during `PENDING_CONFIRMATION` → `DISPUTED`
   (`dispute_count += 1`).
2. **Seller chooses to resolve** (not escalate): seller acknowledges the dispute
   → `DISPUTED → INITIATED`. The seller addresses the buyer's concerns and
   re-confirms delivery → `INITIATED → PENDING_CONFIRMATION`. The buyer can
   accept or dispute again.
3. If the seller stays silent for **24h** while `DISPUTED`, the worker
   auto-refunds the buyer → `CANCELLED`.
4. This negotiation loop repeats. On the **3rd dispute** (`dispute_count >= 3`),
   the transaction freezes for internal arbitration → `FUNDS_FROZEN_FOR_DISPUTE`
   (no TradeSafe call).

### 3. Straight escalation to Survex arbitration

At any point during an active `DISPUTED` state, **either party** may skip the
negotiation loop and escalate directly to Survex arbitration →
`FUNDS_FROZEN_FOR_DISPUTE`.

Both the 3-strike rule and a straight escalation converge on the **same** state:
`FUNDS_FROZEN_FOR_DISPUTE`, which opens an admin case in `/admin/disputes`.

### 4. Internal Survex arbitration (Stage 1)

1. While `FUNDS_FROZEN_FOR_DISPUTE`, **both parties submit evidence/documents**
   (`arbitration_evidence` + the `dispute-evidence` storage bucket) — the same
   mechanism used for product disputes.
2. The admin reviews evidence and chat, then proposes a resolution:
   - **Full refund to buyer** (`full_refund_buyer`), or
   - **Full payout to seller** (`full_release_seller`).
3. A two-party **consent request** (`arbitration_consent_requests`) is sent;
   both parties have **24h** to consent or reject.

### 5. Resolution

- **Both consent →** the platform executes internally:
  - `full_refund_buyer`: `cancelTransaction` → escrow `CANCELLED`, allocation
    `CANCELED`, and later milestones are cascade-cancelled.
  - `full_release_seller`: `allocationAcceptDelivery` → escrow `COMPLETED`,
    allocation `FUNDS_RELEASED`, and the next milestone unlocks.
- **Either rejects, or 24h expires →** escalate to TradeSafe (Stage 2).

### 6. TradeSafe arbitration (Stage 2)

When an internal case cannot be resolved, the admin (or the consent-rejection
path) calls **`allocationDisputeDelivery`** — the only place this mutation runs.
Delivery was already started at funding, so neither `startDelivery` nor
`completeDelivery` is called. Escrow → `ARBITRATION_ESCALATED`. TradeSafe now
owns the final ruling.

---

## Worker responsibilities (timeouts)

| Trigger | Condition | Action |
| --- | --- | --- |
| Auto-accept delivery | `PENDING_CONFIRMATION`, 24h since `delivery_confirmed_at` | Accept → `COMPLETED`, release funds. |
| Auto-cancel dispute | `DISPUTED`, `dispute_count < 3`, 24h since `last_action_at` | `cancelTransaction` → `CANCELLED` (refund buyer). |
| 3rd-dispute freeze | `DISPUTED`, `dispute_count >= 3` | Freeze locally → `FUNDS_FROZEN_FOR_DISPUTE`. **No TradeSafe call.** |
| Arbitration admin alert | `FUNDS_FROZEN_FOR_DISPUTE` (internal), 48h since `arbitration_at` | Log `escrow.arbitration.timeout` once for admin review. |

The worker **never** calls `allocationDisputeDelivery`. That belongs to the
admin escalation / consent-rejection path only.

---

## Invariants

- The real TradeSafe dispute mutation (`allocationDisputeDelivery`) is called in
  exactly one logical place: admin escalation of an unresolved internal case
  (including the consent-rejection auto-escalate).
- Terminal states (`COMPLETED`, `CANCELLED`) and the frozen/escalated states are
  authoritative locally; polling never downgrades them.
- A milestone's funds are frozen across both arbitration stages; only the
  *decider* changes (Survex in Stage 1, TradeSafe in Stage 2).
