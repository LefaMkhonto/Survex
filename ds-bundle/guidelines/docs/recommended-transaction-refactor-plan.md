# Recommended Transaction Refactor Plan

## Goals

- preserve one milestone, one TradeSafe transaction, one TradeSafe allocation
- prevent incorrect fund release
- prevent incorrect cancellation or resurrection of canceled escrow
- keep reconciliation safeguards intact
- make state ownership unambiguous
- keep worker, webhook, and UI behavior aligned

## Priority 1: Security and correctness

### 1. Require signed webhook verification on the public webhook path

Current issue:

- [app/api/tradesafe/webhook/route.ts](../app/api/tradesafe/webhook/route.ts) accepts unsigned payloads.
- Signature verification exists in [app/tradesafe/callback/route.ts](../app/tradesafe/callback/route.ts), but the public webhook does not use it.

Fix:

- move all TradeSafe ingress through one verified handler
- or make the public webhook call the same signature verifier before processing
- reject unsigned or malformed callbacks in production

### 2. Block delivery confirmation from canceled or terminal cancellation states

Current issue:

- [src/lib/escrow-transactions.ts](../src/lib/escrow-transactions.ts) allows `confirmDelivery()` to accept from `CANCELLED`.
- That can resurrect a canceled escrow and produce incorrect fund release behavior.

Fix:

- restrict confirm-delivery transitions to `INITIATED` and any explicit non-terminal recovery state you intentionally support
- never allow `CANCELLED`, `COMPLETED`, `FUNDS_FROZEN_FOR_DISPUTE`, or arbitration states to re-enter the active confirmation path

### 3. Make cancellation and dispute terminal rules explicit

Current issue:

- `requestCancel()`, `respondToCancel()`, and `disputeDelivery()` each enforce partial rules, but the full terminal policy is distributed.

Fix:

- centralize terminal transition guards in one escrow policy helper
- define which states can request cancel, respond to cancel, dispute, or accept
- make worker and UI use the same guard logic

## Priority 2: Status normalization

### 4. Normalize spelling and naming

Current issue:

- both `CANCELED` and `CANCELLED` appear in the codebase
- `PENDING_CONFIRMATION` is used for both escrow state and UI countdown meaning
- `INITIATED` is overloaded across layers

Fix:

- choose one spelling per layer and document it
- keep TradeSafe allocation spelling separate from escrow spelling only if the integration requires it
- prefer clear names such as `buyer_review_pending` for UI copy, while preserving raw backend state names in code

### 5. Define canonical ownership for each table

Recommended ownership:

- `service_milestones`: milestone definition and ordering
- `service_milestone_allocations`: remote TradeSafe allocation state and sync timestamps
- `escrow_transactions`: escrow workflow and legal/financial lifecycle

Fix:

- document this in code comments and repo docs
- stop treating `service_milestones.status` as a separate source of truth
- keep it as a mirrored display/status field only

### 6. Clarify intentional divergence rules

Current issue:

- some flows intentionally allow escrow and allocation state to differ temporarily, but that intent is not consistently documented.

Fix:

- define allowed divergence windows
- example: allocation may be `INITIATED` while escrow is `AWAITING_SELLER_CANCEL`
- forbid divergence outside those windows
- add assertions in the webhook and worker code paths

## Priority 3: Worker reliability

### 7. Make job claiming truly safe under concurrency

Current issue:

- [src/domains/tradesafe/repositories/job-repo.ts](../src/domains/tradesafe/repositories/job-repo.ts) performs broad claim updates without strong row-level isolation.

Fix:

- use a proper claim pattern with row-level locking or a single atomic `UPDATE ... WHERE status = pending AND run_at <= now()` that returns claimed ids only
- ensure two workers cannot claim the same job
- store `locked_by` and `locked_at` as real ownership metadata, not just diagnostics

### 8. Add job dedupe rules

Current issue:

- delayed jobs can be created repeatedly for the same allocation and purpose.

Fix:

- add a dedupe key or uniqueness rule for job type + allocation + scheduled action
- prevent duplicate `auto_accept_delivery`, `auto_cancel_disputed`, and `retry_auto_start` jobs

### 9. Expand retry coverage carefully

Current issue:

- the poll fallback does not cover every state where recovery might be needed.
- the worker can miss cases if the event stream was lost or if a state moved outside the narrow retry set.

Fix:

- include only states that are safe to re-poll
- add explicit coverage for payment and acceptance recovery windows if they are meant to be recoverable
- keep terminal states out of retry loops

## Priority 4: Lifecycle simplification

### 10. Make lifecycle entry points explicit

Current issue:

- lifecycle orchestration is spread across quote response, milestone actions, payment success/failure handlers, webhook processing, polling, and worker jobs.

Fix:

- document each transition owner
- `respondToQuote()` owns quote acceptance bootstrap
- `handlePaymentSuccessByTransactionId()` owns remote-id attachment after payment capture
- `processTradeSafeEvent()` owns remote event mirroring
- `startMilestone()` owns seller start
- `completeMilestone()` owns seller completion request
- `confirmDelivery()` owns seller confirmation
- `acceptDelivery()` owns buyer acceptance and release
- `requestCancel()` / `respondToCancel()` own cancellation workflow
- `disputeDelivery()` owns dispute escalation

### 11. Clarify automatic next-milestone unlock

Current issue:

- milestone sequencing relies on `canProceed()` and state mirroring, but automatic unlock behavior is not clearly documented and some helper logic appears unused.

Fix:

- define the unlock rule as: the next milestone may only start after the previous milestone is released
- ensure UI and server both read from the same sequence rule
- add a test for the next-milestone unlock after funds release

### 12. Separate UI labels from backend states

Current issue:

- UI uses raw backend state names directly in several places.

Fix:

- derive display text and countdown labels from a presentation helper
- preserve raw state for logic only
- avoid showing the user both escrow and allocation status if they are intentionally different unless the distinction is meaningful

## Priority 5: Missing safeguards and tests

### 13. Add tests for dangerous edge cases

Required tests:

- canceled escrow cannot be confirmed again
- duplicate webhook event is ignored
- duplicate worker job does not double-release funds
- seller cancel request cannot release funds by mistake
- buyer dispute at count 3 freezes funds
- failed payment clears remote ids and local milestone state safely
- abandoned payment leaves the quote and allocation in a recoverable state
- next milestone does not unlock until previous one is released

### 14. Add tests for mismatch scenarios

Required scenarios:

- allocation `INITIATED`, escrow `AWAITING_SELLER_CANCEL`
- allocation `PENDING_CONFIRMATION`, escrow `COMPLETED`
- webhook arrives before payment success callback
- worker polls after webhook already processed the event
- seller and webhook both try to update the same transition at the same time

## Recommended architectural simplifications

### Keep

- one local allocation row per milestone
- one escrow row per milestone transaction
- separate webhook and worker recovery paths
- delayed reconciliation jobs

### Change

- collapse duplicate status vocabulary where possible
- centralize transition policy logic
- make job claiming and idempotency stricter
- make public webhook verification mandatory in production

## Migration / rollout order

1. lock down webhook signature verification
2. forbid confirm from terminal canceled states
3. normalize status naming in code and docs
4. harden worker job claiming
5. add job dedupe and retry tests
6. document intentional divergence rules
7. unify UI state presentation helpers

## Practical outcome

After these changes, the system should be able to answer these questions deterministically:

- Which table owns the current state?
- Is this state recoverable or terminal?
- Can the worker safely retry?
- Can the seller or buyer act again?
- Can funds be released from this state?
- Is this a UI label, a TradeSafe state, or an escrow terminal state?

That is the level of clarity needed before the escrow flow can be considered production-safe.
