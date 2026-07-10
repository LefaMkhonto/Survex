# TradeSafe Transaction States

## Escrow Transaction States

### INITIATED
Initial state when transaction is created. Buyer has not yet paid.

### PENDING_CONFIRMATION  
Seller has marked delivery as confirmed. Buyer has 5 days to inspect and confirm receipt.

### COMPLETED
Both parties confirmed. Funds released to seller.

### DISPUTED
Buyer opened a dispute. Funds frozen pending resolution.

### FUNDS_FROZEN_FOR_DISPUTE
Funds have been frozen by TradeSafe for dispute.

### ARBITRATION_PENDING
Arbitration requested but not yet scheduled.

### ARBITRATION_ESCALATED
Arbitration escalated to higher authority.

### ARBITRATION
Active arbitration in progress.

### AWAITING_SELLER_CANCEL
Buyer requested cancellation; awaiting seller response.

### CANCELLED
Transaction cancelled. May be refunded depending on payment state.

### PAYMENT_ABANDONED
Payment was not completed within allowed time.

## Cancellation Rules

### INITIATED → CANCELLED (Immediate)
- **Who can initiate:** Buyer or Seller
- **Approval needed:** No
- **Refund:** Immediate (if funds were deposited)
- **Process:** Direct call to `cancelMilestone` action

### Non-INITIATED → CANCELLED (Mutual Agreement)
- **Who can initiate:** Buyer
- **Approval needed:** Seller must respond to cancellation request
- **Process:** 
  - Buyer calls `requestCancel` → creates AWAITING_SELLER_CANCEL state
  - Seller can either:
    - Accept cancellation via `respondToCancel(accept: true)` → CANCELLED
    - Reject cancellation via `respondToCancel(accept: false)` → reverts to previous state

### DISPUTED → CANCELLED (Via Arbitration/Escalation)
- Arbitration team decides on refund/resolution
- System updates via TradeSafe webhook events

## State Transition Rules

### Forbidden Transitions (Safe Guards)

These transitions must be rejected in code:

- CANCELLED → any other state (except via arbitration reversal)
- COMPLETED → PENDING_CONFIRMATION (delivery already confirmed)
- FUNDS_FROZEN_FOR_DISPUTE → PENDING_CONFIRMATION
- ARBITRATION* states → direct transitions (must go through TradeSafe)

### Key Invariant

Once a transaction reaches `COMPLETED` or `CANCELLED`, only extraordinary reversals (arbitration appeals) can undo it.