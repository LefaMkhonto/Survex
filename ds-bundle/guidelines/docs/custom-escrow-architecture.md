# Custom Escrow Architecture

This document defines the platform-controlled escrow flow for TradeSafe-backed transactions.

## Core Rule

TradeSafe only holds funds. The platform is the source of truth for the transaction lifecycle, disputes, delivery confirmation, and release/cancel decisions.

## Transaction Model

Each escrow transaction maps to exactly one TradeSafe allocation.

Supported transaction kinds:

- `product`
- `service_milestone`

Multi-stage services must be modeled as multiple escrow transactions, one per milestone.

## Internal States

- `INITIATED`
- `PENDING_CONFIRMATION`
- `DISPUTED`
- `AWAITING_SELLER_CANCEL`
- `ARBITRATION`
- `COMPLETED`
- `CANCELLED`

## Data Model

- `escrow_transactions`
  - buyer and seller ownership
  - TradeSafe transaction/allocation IDs
  - current state, dispute count, and last-action timestamps
  - source links for product orders and milestone-driven transactions
- `escrow_transaction_messages`
  - chat and evidence for disputes and arbitration

## TradeSafe Calls Allowed

- `startDelivery`
- `allocationAcceptDelivery`
- `cancelTransaction`

`completeDelivery` is not used.

## Next Implementation Steps

1. Add API routes for seller confirmation, buyer disputes, cancel requests, and seller cancel responses.
2. Extend the worker to auto-accept after 24h, auto-cancel after 24h, and escalate disputes after three attempts.
3. Write local state transitions before and after each TradeSafe call.
4. Add Resend email notifications for delivery, dispute, and cancellation events.
