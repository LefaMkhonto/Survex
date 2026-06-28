# Dispute and Cancellation Architecture

This document describes the consolidated negative lifecycle for TradeSafe-backed milestone transactions.

## Core Rules

- Each milestone owns its own TradeSafe transaction, its own allocation, and its own escrow row.
- There are never multiple allocations under one transaction.
- The platform is the source of truth for local lifecycle state.
- TradeSafe is only used for payment capture, delivery start, delivery acceptance, dispute escalation, and cancellation.
- `completeDelivery` is not used.

## Supported TradeSafe Mutations

- `startDelivery`
- `allocationAcceptDelivery`
- `disputeDelivery`
- `cancelTransaction`

## Negative Lifecycle

### Payment failure or abandonment

- If checkout creation fails, the allocation is rolled back to `CREATED` so the buyer can retry the same milestone.
- If payment succeeds but the start mutation fails, the system enqueues a `retry_auto_start` job rather than failing the payment flow.
- Failed or abandoned payment flows do not create multiple allocations; they reuse the same milestone allocation record.

### Cancellation

- Cancellation requests are only allowed while the allocation is still cancellable.
- Cancellation is blocked once the transaction has reached a terminal release or terminal cancellation state.
- The server action and the escrow helper both enforce the same cancellation rule.
- The UI hides cancel actions when cancellation is no longer allowed.

### Disputes

- When a buyer disputes a delivery, the allocation moves into dispute handling and the escrow row records the dispute count.
- On the third dispute, the escrow is escalated to a frozen state: `FUNDS_FROZEN_FOR_DISPUTE`.
- Once frozen, the transaction cannot be disputed again or cancelled through the normal buyer flow.
- The worker and escrow helper both treat escalation as terminal for the normal dispute path.

## Delayed Worker Jobs

The worker processes durable reconciliation jobs by `job_type`:

- `retry_auto_start`
- `auto_accept_delivery`
- `auto_cancel_disputed`
- fallback state sync / polling jobs

Job handling is idempotent:

- If the local allocation is already released, auto-accept completes immediately.
- If the escrow is already frozen or escalated, auto-cancel becomes a no-op.
- Retry jobs are safe to run more than once.

## State Mapping

### Local allocation states

- `CREATED`
- `PAYMENT_PENDING`
- `INITIATED`
- `PENDING_CONFIRMATION`
- `FUNDS_RELEASED`
- `CANCELED`
- `REFUNDED`
- `DECLINED`
- `DISPUTED`
- `PAYMENT_FAILED`
- `PAYMENT_ERROR`
- `ABANDONED`
- `LEGAL`
- `ADMIN_CANCELED`
- `ADMIN_REFUNDED`

### Escrow states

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

## Worker Responsibilities

- Poll TradeSafe and reconcile remote state into local state.
- Enqueue auto-accept after 24 hours of buyer review time.
- Enqueue auto-cancel after 24 hours for unresolved disputes.
- Freeze funds when dispute escalation reaches the threshold.
- Keep reconciliation jobs and event logs idempotent.

## UI Responsibilities

- Show retry actions only when the allocation is still cancellable or restartable.
- Hide cancellation controls once the allocation has reached a terminal or frozen state.
- Show buyer review countdowns during `PENDING_CONFIRMATION`.
- Route payment success and failure callbacks back to `/customer-dashboard`.

## Notes

- The current implementation intentionally favors recoverability over hard failure.
- If a remote TradeSafe mutation fails after local state has changed, the worker and reconciliation job queue are responsible for repairing the state.
- Future work should keep the cancellation and dispute rules centralized in helper functions rather than duplicating the logic in components.

Created on: 2026-05-13
