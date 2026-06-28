# Milestone Transaction Architecture

This document describes the consolidated TradeSafe architecture: one quote, many milestones, and each milestone owns one TradeSafe transaction and one remote allocation. Remote TradeSafe IDs are persisted only after payment success.

## Overview

- Quote contains multiple `service_milestones`.
- Each `service_milestone` has a local `service_milestone_allocations` row (one-to-one) tracking state.
- Each milestone has an independent TradeSafe transaction and a single TradeSafe allocation once the buyer completes payment.
- The only thing linking milestones is the parent `quote_id` and the sequential unlock rule.

## Key Principles

- Never pre-create remote allocation IDs in the local DB.
- Create the remote TradeSafe transaction to obtain a `checkoutLink`, but do NOT persist `tradesafe_transaction_id` or `tradesafe_allocation_id` locally until the TradeSafe success webhook confirms payment.
- Local allocation state transitions:
  - `CREATED` → `PAYMENT_PENDING` (buyer started checkout; remote IDs not yet persisted)
  - On webhook/poller detection of remote allocation: persist `tradesafe_transaction_id` and `tradesafe_allocation_id`, then call `allocationStartDelivery` to set `INITIATED` when appropriate.
  - Seller marks delivered → local status `DELIVERED`/`PENDING_CONFIRMATION`.
  - Buyer accepts → call `allocationAcceptDelivery` → `FUNDS_RELEASED`.
  - Worker auto-accepts after 24h in `PENDING_CONFIRMATION` → `FUNDS_RELEASED`.

## Flow: Milestone Checkout

1. Buyer clicks "Start Transaction" for milestone N.
2. Server calls TradeSafe to create a transaction scoped to that single milestone amount and receives a `checkoutLink` and `transactionId`.
3. Server updates local allocation state to `PAYMENT_PENDING` but does NOT store remote IDs.
4. Server enqueues a reconciliation job linking the local allocation to the remote `transactionId`.
5. Buyer completes payment at TradeSafe and TradeSafe emits a webhook (or worker polls and detects change).
6. Webhook/poller calls `processTradeSafeEvent()` which:

- Maps the event to local allocation either via remote allocation id (if present) or via the reconciliation job's dedicated `transaction_id`.
- Persists `tradesafe_transaction_id` and `tradesafe_allocation_id` into `service_milestone_allocations`.
- Creates `escrow_transactions` row for the milestone if missing.
- Advances the allocation to `INITIATED` and starts delivery flow.

## Delivery & Acceptance

- Seller marks milestone delivered: local status becomes `PENDING_CONFIRMATION` (DELIVERED). Do NOT call remote accept.
- Buyer accepts: server calls `allocationAcceptDelivery()` → TradeSafe releases funds → local status becomes `FUNDS_RELEASED`.
- If buyer does nothing within 24h, worker auto-calls `allocationAcceptDelivery()` and releases funds.
- If buyer disputes, local status becomes `DISPUTED`; funds remain locked and the dispute flow proceeds via internal messages.

## Worker Responsibilities

- Poll for reconciliation jobs created when checkout is initiated and when webhooks fail.
- When polling detects a remote transaction/allocation state change, synthesize an event and call `processTradeSafeEvent()` to persist remote IDs and update local state.
- Run auto-accept for `PENDING_CONFIRMATION` milestones older than 24 hours.

## Database Relationships

- `quotes` → `service_milestones` (1:N)
- `service_milestones` → `service_milestone_allocations` (1:1)
- `service_milestone_allocations` fields:
  - `tradesafe_transaction_id` (nullable until payment success)
  - `tradesafe_allocation_id` (nullable until payment success)
  - `state` (tracks local lifecycle)
- `escrow_transactions` (created only after remote ids are known)
- `tradesafe_reconciliation_jobs` used to map remote `transactionId` → local `allocation_id` while checkout is pending

## Implementation Notes

- The server must never assume `service_milestone_allocations.tradesafe_allocation_id` exists before webhook confirmation.
- The reconciliation job now stores the remote `transactionId` in a dedicated `transaction_id` column.
- All webhook and polling paths must route through `processTradeSafeEvent()` to avoid duplicated logic.

## QA Checklist

- [ ] Accept a quote with 3 milestones → only milestone 1 can be paid immediately.
- [ ] Start milestone 2 only after milestone 1 reaches `FUNDS_RELEASED`.
- [ ] Verify no remote ids stored in DB before payment success.
- [ ] Verify remote ids persisted after webhook and escrow row created.
- [ ] Verify seller delivery transitions to `PENDING_CONFIRMATION` and buyer accept/dispute flows operate.
- [ ] Verify worker auto-accept after 24 hours.

## Next Steps

- Run E2E tests for the entire lifecycle for milestone 1 and milestone 2.
- Optionally add a migration to store `tradesafe_transaction_id` on reconciliation jobs instead of reusing `tradesafe_allocation_id`.
- Clean up legacy webhook/callback routes and unify to `/api/tradesafe/webhook`.

Document created on: 2026-05-10
