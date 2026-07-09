# Arbitration lifecycle emails — design

## Problem

Survex's escrow model has a two-stage arbitration process, shared by both
product orders and service milestones (both live as rows in
`escrow_transactions`):

- **Stage 1 — local, Survex-mediated** (`FUNDS_FROZEN_FOR_DISPUTE`): reached
  either automatically once a transaction accumulates 3 disputes, or by one
  party manually escalating.
- **Stage 2 — external, TradeSafe** (`ARBITRATION_ESCALATED`): reached either
  by an admin choosing "Escalate to TradeSafe" directly from the admin
  disputes portal, or automatically when either party rejects an admin's
  proposed resolution (full refund or full release).

Today, email coverage across these triggers is inconsistent:

| Trigger | Current email |
|---|---|
| Seller manually escalates a **product** order to Stage 1 | `notifyArbitrationStarted` (product-only, seller-only) |
| Either party manually escalates a **milestone** to Stage 1 | Generic "dispute opened" email (`sendMilestoneDisputedEmails`) — never mentions arbitration |
| 3-dispute auto-freeze into Stage 1 (product or milestone, via `disputeDelivery` or the worker's redundant path) | **None** |
| Admin chooses "Escalate to TradeSafe" (Stage 2) | **None** |
| A party rejects the admin's proposed resolution, auto-escalating to Stage 2 | **None** |
| Admin proposes a refund or release (consent request) | `ArbitrationConsentRequestEmail` (already shipped, Task 8) |
| Both parties consent to the proposed resolution | `ArbitrationResolvedEmail` (already shipped, Task 8) |

Additionally, while designing this, a latent bug was found in the two
already-shipped Task 8 send-points: they unconditionally build
`/customer-dashboard/orders/${transaction.order_id}` as the dashboard link.
`escrow_transactions.order_id` is only populated for `transaction_kind =
"product"` — for `"service_milestone"` rows it's null, and the link should
instead resolve through `quote_id` → `quotes.conversation_id` → a chat URL.
Any milestone dispute reaching the admin consent/resolution flow currently
gets a broken link in its email.

## Goal

Every arbitration-lifecycle transition — for both product orders and service
milestones — sends an email to both parties, with a working dashboard link,
using the shared email theme/layout from the prior styling-consolidation work.

## New templates

### `lib/email/templates/arbitration-opened.tsx`

Sent when a transaction first reaches Stage 1. Props:
`{ role: "buyer" | "seller"; dashboardHref: string }`. Accent `destructive`,
eyebrow `"Survex Arbitration"`. Copy is identical regardless of what
triggered the transition (3-dispute threshold vs. manual escalation) — the
resulting state and the recipient's next action are the same either way:
funds are frozen, the case is now under Survex's review, they'll be in touch.
No promised timeframe (nothing in the codebase backs a specific SLA).

### `lib/email/templates/arbitration-escalated.tsx`

Sent when a transaction reaches Stage 2. Props:
`{ reason: "admin_escalated" | "party_rejected"; role: "buyer" | "seller";
dashboardHref: string }`. Same shell as above; body text branches on
`reason`:
- `admin_escalated`: "An administrator has escalated this case to TradeSafe
  for external arbitration. TradeSafe's team will review the case directly."
- `party_rejected`: "The proposed resolution was not accepted by both
  parties, so this case has been escalated to TradeSafe for external
  arbitration." (Deliberately neutral — does not name which party rejected;
  both parties receive the identical email.)

## Shared sending module — `src/lib/arbitration-notifications.ts`

Two exported functions, both fire-and-forget (errors caught and logged,
never thrown — matching every other notifier in this codebase):

```ts
notifyArbitrationOpened(transactionId: string): Promise<void>
notifyArbitrationEscalated(
  transactionId: string,
  reason: "admin_escalated" | "party_rejected",
): Promise<void>
```

Both:
1. Load the `escrow_transactions` row by id.
2. Resolve buyer/seller emails via `getParticipantEmails` (currently an
   unexported helper in `src/lib/escrow-transactions.ts:147` — it is exported
   as part of this work so this module can reuse it instead of duplicating
   the lookup).
3. Resolve each party's dashboard link via a shared kind-aware helper:
   - `transaction_kind === "product"` → `/customer-dashboard/orders/${order_id}`
     (buyer) / `/dashboard/orders/${order_id}` (seller).
   - `transaction_kind === "service_milestone"` → look up
     `quotes.conversation_id` via `transaction.quote_id`, then
     `/customer-dashboard/chats/${conversation_id}` (buyer) /
     `/dashboard/chats/${conversation_id}` (seller).
4. Render the appropriate template per recipient (role-specific) and send via
   the existing `getResend()`/`FROM` pattern from `lib/email/resend.ts`.

This same link-resolution helper is also used to fix the two existing Task 8
send-points (see below), so all four arbitration email send-points share one
correct implementation.

## Wiring

**Stage 1 (`notifyArbitrationOpened`)** — called from:
- `src/lib/escrow-transactions.ts`, `disputeDelivery`, in the branch where
  `nextStatus === ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE` (3rd dispute).
- `src/lib/escrow-transactions.ts`, `sellerEscalateToArbitration`.
- `src/lib/escrow-transactions.ts`, `escalateToArbitration` (generic/either-party,
  used by the milestone escalation path).
- `workers/tradesafe-worker.ts`, `processEscrowRow`'s 3-strike auto-freeze
  branch — via a dynamic `import()` after `dotenv` runs, matching this
  worker's existing pattern for loading dependencies.

**Stage 2 (`notifyArbitrationEscalated`)** — called from:
- `app/api/admin/disputes/[transactionId]/route.ts`, the `escalate_tradesafe`
  action, with `reason: "admin_escalated"`.
- `app/api/disputes/[transactionId]/consent/route.ts`, the `eitherRejected`
  branch, with `reason: "party_rejected"`.

**Retiring dead code:** `notifyArbitrationStarted`
(`src/lib/order-notifications.tsx`) and its one call site in
`actions/product-orders.ts` (`sellerEscalateOrderToArbitration`) are removed,
since `notifyArbitrationOpened` now covers that trigger plus every other one
that used to have no email at all.

**Bug fix bundled in:** `app/api/admin/disputes/[transactionId]/route.ts`'s
`send_consent_request` action and `app/api/disputes/[transactionId]/consent/route.ts`'s
`bothConsented` branch are updated to use the same kind-aware dashboard-link
resolver instead of unconditionally building an order URL.

## Non-goals

- No change to dispute/arbitration business logic (state transitions,
  TradeSafe mutations, consent bookkeeping, dispute counting) beyond adding
  email calls at existing transition points.
- No SLA/timeframe language in any email.
- No per-cause differentiation in the Stage-1 "opened" email — one message
  regardless of what triggered the transition.

## Verification

Same approach as the prior email-styling work: no test runner exists in this
repo. Verification is a throwaway `tsx` render-and-assert script per new
template (never committed), plus `npx tsc --noEmit` and `npm run build`
clean at the end.
