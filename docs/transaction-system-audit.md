# TradeSafe Transaction System Audit

## Scope

This audit traces the full escrow lifecycle across:

- [src/db/schema.ts](../src/db/schema.ts)
- [actions/respond-to-quote.ts](../actions/respond-to-quote.ts)
- [actions/milestone-actions.ts](../actions/milestone-actions.ts)
- [actions/handle-payment-success.ts](../actions/handle-payment-success.ts)
- [actions/handle-payment-failure.ts](../actions/handle-payment-failure.ts)
- [app/api/tradesafe/webhook/route.ts](../app/api/tradesafe/webhook/route.ts)
- [app/tradesafe/callback/route.ts](../app/tradesafe/callback/route.ts)
- [app/api/tradesafe/poll/route.ts](../app/api/tradesafe/poll/route.ts)
- [workers/tradesafe-worker.ts](../workers/tradesafe-worker.ts)
- [src/lib/tradesafe-events.ts](../src/lib/tradesafe-events.ts)
- [src/lib/tradesafe-sync.ts](../src/lib/tradesafe-sync.ts)
- [src/lib/escrow-transactions.ts](../src/lib/escrow-transactions.ts)
- [src/lib/milestone-state.ts](../src/lib/milestone-state.ts)
- [src/lib/milestone-state-server.ts](../src/lib/milestone-state-server.ts)
- [components/common/allocation-progress.tsx](../components/common/allocation-progress.tsx)

The system is now structured around one milestone, one TradeSafe transaction, and one TradeSafe allocation per milestone. Quotes group milestone transactions; they do not own all future allocations directly.

## Data Model and Ownership

### Core tables

#### `escrow_transactions`

This is the platform escrow ledger. It stores the canonical escrow lifecycle for each milestone transaction, including:

- buyer and seller identity
- quote, milestone, and business links
- remote TradeSafe transaction and allocation ids
- escrow status
- dispute count
- timestamps for delivery confirmation, cancellation request, completion, cancellation, and arbitration

This table is the best source of truth for the platform-level escrow lifecycle.

#### `service_milestones`

This is the quote milestone definition table. It owns the business-facing milestone definition, display order, amount, description, and scheduling metadata.

The `status` column here is a mirrored display/status field, not the only lifecycle source. It is updated together with allocation state in [src/lib/milestone-state-server.ts](../src/lib/milestone-state-server.ts).

#### `service_milestone_allocations`

This is the operational per-milestone TradeSafe mirror. It stores:

- one row per milestone
- one remote TradeSafe transaction id
- one remote TradeSafe allocation id
- current TradeSafe allocation state
- attempt count and lifecycle timestamps

This is the most important table for sequencing and remote reconciliation.

### Supporting tables

#### `tradesafe_event_logs`

Webhook and poll event audit log. Also acts as a weak idempotency layer.

#### `tradesafe_reconciliation_jobs`

Durable delayed jobs for polling, auto-accept, auto-cancel, and retry flows.

## Relationship Map

```mermaid
erDiagram
  quotes ||--o{ service_milestones : contains
  quotes ||--o{ service_milestone_allocations : groups
  service_milestones ||--o| service_milestone_allocations : maps_to
  service_milestones ||--o{ escrow_transactions : tracked_by
  service_milestone_allocations ||--o{ escrow_transactions : mirrored_by
  escrow_transactions ||--o{ escrow_transaction_messages : has
  service_milestone_allocations ||--o{ tradesafe_reconciliation_jobs : drives
  tradesafe_event_logs }o--|| service_milestone_allocations : reconciles
```

## Source of Truth Rules

### What each table should own

- `service_milestones`: milestone definition and ordering
- `service_milestone_allocations`: remote TradeSafe allocation state and sync timestamps
- `escrow_transactions`: escrow workflow state, dispute/cancel authority, and legal/operational status

### Intentional divergence

The system does allow internal escrow status and TradeSafe allocation state to diverge temporarily.

Examples:

- `escrow_transactions.status = PENDING_CONFIRMATION` while `service_milestone_allocations.state = PENDING_CONFIRMATION` is aligned.
- `escrow_transactions.status = AWAITING_SELLER_CANCEL` while `service_milestone_allocations.state = INITIATED` can be intentional during cancellation handling.
- `escrow_transactions.status = DISPUTED` while allocation state remains a TradeSafe lifecycle state is also possible if the escrow dispute is being modeled more finely than the remote allocation.

### Where divergence becomes dangerous

- when UI assumptions depend on one table but business logic depends on the other
- when cancellation or confirmation logic mutates escrow status without mirroring the allocation state
- when the webhook or worker updates one table but not the other

## End-to-End Lifecycle

## 1. Quote acceptance

Primary entry point: [actions/respond-to-quote.ts](../actions/respond-to-quote.ts)

Flow:

1. Customer accepts the quote.
2. `createTradeSafeTransactionForQuote()` creates the first TradeSafe transaction only.
3. The first milestone allocation row is created or refreshed.
4. Subsequent milestone rows are created as placeholders.
5. Quote status becomes `accepted`.
6. Reconciliation job is created for the first allocation.

Observed behavior:

- This already matches the one-milestone-one-transaction architecture.
- Subsequent milestones are placeholders until the customer starts them.

Risk:

- quote acceptance still behaves like a bootstrap for milestone 1, so any UI that assumes one quote == one escrow transaction will be wrong.

## 2. Buyer starts a milestone transaction

Primary entry point: [actions/milestone-actions.ts](../actions/milestone-actions.ts)

Flow:

1. Customer calls `startMilestoneTransaction()`.
2. The action checks previous milestone completion through `canProceed()`.
3. It creates or refreshes the remote TradeSafe transaction checkout link.
4. Allocation state moves to `PAYMENT_PENDING`.
5. A reconciliation job is queued for immediate follow-up.

Important detail:

- This action is a bootstrap for checkout, not a payment-completion event.

## 3. Payment success

Primary entry point: [app/api/payment/success/route.ts](../app/api/payment/success/route.ts)
Handler: [actions/handle-payment-success.ts](../actions/handle-payment-success.ts)

Flow:

1. Payment success callback arrives with a `transactionId`.
2. Product orders are updated if present.
3. For milestone flows, the handler locates the reconciliation job for the transaction.
4. It fetches the remote allocation id.
5. It updates `service_milestone_allocations` with TradeSafe ids and allocation state.
6. It creates the `escrow_transactions` row if missing.
7. It enqueues a `retry_auto_start` job so the seller-side delivery start can be retried safely.

Audit conclusion:

- This is the correct place to link remote ids to local rows.
- The code currently treats payment success as a synchronization point, not the full escrow start.

## 4. Webhook processing

Primary entry point: [app/api/tradesafe/webhook/route.ts](../app/api/tradesafe/webhook/route.ts)
Main processor: [src/lib/tradesafe-events.ts](../src/lib/tradesafe-events.ts)

Flow:

1. Webhook payload is accepted.
2. An event log row is inserted.
3. The event id is checked for duplicates.
4. The event type and state are normalized.
5. The matching allocation is resolved by remote allocation id, or via transaction id and reconciliation job mapping.
6. The allocation state is mirrored into `service_milestone_allocations` and `service_milestones`.
7. If relevant, delayed jobs are queued for auto-accept or auto-cancel.

Audit conclusion:

- This is the main reconciliation path.
- The unauthenticated webhook endpoint is a major security weakness if it is publicly reachable without signature verification.

## 5. Seller marks delivered

Primary entry points:

- [app/api/service/milestones/route.ts](../app/api/service/milestones/route.ts)
- [actions/milestone-actions.ts](../actions/milestone-actions.ts)
- [src/lib/escrow-transactions.ts](../src/lib/escrow-transactions.ts)

Flow:

1. Seller calls `startMilestone()`.
2. The action requires a buyer-started TradeSafe transaction and remote allocation id.
3. TradeSafe mutation `allocationStartDelivery` is called.
4. Allocation and milestone states are updated to `INITIATED`.
5. If the seller later confirms completion, `completeMilestone()` calls `confirmDelivery()`.
6. `confirmDelivery()` transitions escrow to `PENDING_CONFIRMATION` and mirrors local allocation state.

Audit conclusion:

- This path is mostly coherent.
- The code correctly prevents seller start if the buyer has not already started the transaction.

## 6. Buyer accepts delivery

Primary entry points:

- [app/api/escrow/confirm-delivery/route.ts](../app/api/escrow/confirm-delivery/route.ts)
- [src/lib/escrow-transactions.ts](../src/lib/escrow-transactions.ts)

Flow:

1. Buyer calls confirm delivery API.
2. `acceptDelivery()` checks buyer ownership.
3. It only allows acceptance from `PENDING_CONFIRMATION`.
4. It calls TradeSafe allocation accept mutation.
5. Escrow status becomes `COMPLETED`.
6. Allocation state is mirrored to `FUNDS_RELEASED`.

Audit conclusion:

- This path is sound if the upstream `confirmDelivery()` step was already valid.
- It does not currently accept direct release from arbitrary states, which is good.

## 7. Cancellation

Primary entry points:

- [app/api/escrow/request-cancel/route.ts](../app/api/escrow/request-cancel/route.ts)
- [app/api/escrow/seller-cancel-response/route.ts](../app/api/escrow/seller-cancel-response/route.ts)
- [src/lib/escrow-transactions.ts](../src/lib/escrow-transactions.ts)
- [workers/tradesafe-worker.ts](../workers/tradesafe-worker.ts)

Flow:

1. Buyer requests cancellation.
2. Escrow transitions to `AWAITING_SELLER_CANCEL`.
3. Seller responds by accepting or rejecting the cancel request.
4. If accepted, TradeSafe cancel mutation runs and escrow becomes `CANCELLED`.
5. If rejected, escrow becomes `DISPUTED`.
6. Worker can auto-cancel if the seller does not respond in time.

Audit conclusion:

- The buyer-side cancel request path is clear.
- The seller-side response path is the pivot point that decides refund vs dispute.
- The current UI policy is stricter than backend permissions, which can create confusion.

## 8. Dispute and escalation

Primary entry points:

- [app/api/escrow/dispute-delivery/route.ts](../app/api/escrow/dispute-delivery/route.ts)
- [src/lib/escrow-transactions.ts](../src/lib/escrow-transactions.ts)
- [workers/tradesafe-worker.ts](../workers/tradesafe-worker.ts)

Flow:

1. Buyer disputes after seller marks delivered.
2. `disputeDelivery()` increments dispute count.
3. Below threshold, status becomes `DISPUTED`.
4. At 3 disputes, status becomes `FUNDS_FROZEN_FOR_DISPUTE`.
5. Worker escalates arbitration timeout handling for unresolved cases.

Audit conclusion:

- The escalation model is present but the meaning of `ARBITRATION`, `ARBITRATION_PENDING`, and `ARBITRATION_ESCALATED` should be documented more explicitly.
- `dispute_count` is a useful control, but it should be the only trigger for freeze escalation.

## State Mapping Review

### TradeSafe allocation states

Defined in [src/lib/milestone-state.ts](../src/lib/milestone-state.ts):

- `CREATED`
- `PAYMENT_PENDING`
- `INITIATED`
- `DELIVERED`
- `PENDING_CONFIRMATION`
- `FUNDS_RELEASED`
- `CANCELED`
- `DISPUTED`
- plus legacy or broader TradeSafe states like `ACCEPTED`, `FUNDS_DEPOSITED`, `FUNDS_RECEIVED`, `PAYMENT_FAILED`, `PAYMENT_ERROR`, `DECLINED`, `ABANDONED`, `LEGAL`, `ADMIN_CANCELED`, `ADMIN_REFUNDED`, `DISPUTED_EXTENDED`, `DISPUTED_RENEGOTIATE`

### Escrow states

Defined in [src/lib/escrow-transactions.ts](../src/lib/escrow-transactions.ts):

- `INITIATED`
- `PENDING_CONFIRMATION`
- `DISPUTED`
- `AWAITING_SELLER_CANCEL`
- `PAYMENT_ABANDONED`
- `FUNDS_FROZEN_FOR_DISPUTE`
- `ARBITRATION_PENDING`
- `ARBITRATION_ESCALATED`
- `ARBITRATION`
- `COMPLETED`
- `CANCELLED`

### Internal milestone status

`service_milestones.status` is currently used as a mirrored display state. It should not be treated as independent canonical truth.

### Audit finding

The current naming is close, but not perfect:

- `CANCELED` and `CANCELLED` both appear in the codebase and need a single canonical spelling per layer.
- `PENDING_CONFIRMATION` means different things in UI countdown, escrow, and worker timeout contexts.
- `INITIATED` is overloaded as both a TradeSafe allocation state and an escrow lifecycle state.

## Lifecycle Diagrams

### Positive flow

```mermaid
stateDiagram-v2
  [*] --> QuoteAccepted
  QuoteAccepted --> PaymentPending
  PaymentPending --> Initiated
  Initiated --> Delivered
  Delivered --> PendingConfirmation
  PendingConfirmation --> Completed
  Completed --> NextMilestoneUnlocked
```

### Cancellation / dispute fork

```mermaid
stateDiagram-v2
  Initiated --> AwaitingSellerCancel
  AwaitingSellerCancel --> Cancelled
  AwaitingSellerCancel --> Disputed
  Delivered --> Disputed
  Disputed --> FundsFrozen
  FundsFrozen --> ArbitrationPending
  ArbitrationPending --> ArbitrationEscalated
```

## Worker and Retry Review

### Worker architecture

The worker processes:

- due reconciliation jobs
- auto-accept delivery after confirmation windows
- auto-cancel disputed transactions after seller timeout
- retry auto-start for milestone delivery start
- arbitration timeout logging

### Current weaknesses

- job claiming is not strongly isolated against concurrent workers
- job creation has no dedupe key
- retries can duplicate work if the same transaction is enqueued multiple times
- the worker and webhook can both process the same event stream, which is correct only if idempotency is strong

### Delayed job risks

- duplicate `auto_accept_delivery` jobs can be created if the same webhook or retry path fires twice
- duplicate `retry_auto_start` jobs can race each other
- `claimDueJobs()` is broad and should be treated as advisory, not strict locking

## UI Assumptions

The UI assumes:

- `PENDING_CONFIRMATION` means the buyer sees a 24h review countdown
- `INITIATED` means the seller can mark delivery complete
- `CREATED` means the next milestone is still locked
- cancellation buttons depend on current state and role

Audit finding:

- the UI and backend disagree on some cancel/confirm availability rules
- the UI should derive from the same policy helper as the server wherever possible

## High-Risk Findings

1. The public webhook route is the biggest security exposure because it does not enforce signature verification.
2. `confirmDelivery()` can transition a cancelled transaction back to `PENDING_CONFIRMATION`, which can resurrect canceled escrow.
3. Event and job deduplication are not strong enough to guarantee single execution under retries or concurrent workers.
4. The fallback poller does not cover every state that can benefit from recovery.
5. The system has overlapping status meanings between escrow, allocation, and milestone display state.
6. The UI can mislead users when backend and allocation states intentionally diverge.

## Overall Verdict

The architecture is directionally correct for a one-milestone-one-transaction model, but the escrow system is not yet fully safe under retries, webhook spoofing, or some cancellation/dispute edge cases.

The highest-priority issue is to make state ownership explicit and to prevent any path that can move a cancelled transaction back into an active confirmation flow.
