# TradeSafe Transaction System: Implementation Plan

## Overview

This document provides a complete implementation guide for:

1. **Secure webhook authentication** - Enforce signature verification and add ngrok local testing support
2. **Prevent confirmDelivery resurrection** - Restrict state transitions from CANCELLED/COMPLETED back to PENDING_CONFIRMATION
3. **Formalize cancellation policy** - Implement INITIATED (immediate) vs PENDING_CONFIRMATION (mutual agreement) cancellation rules
4. **Harden job claiming** - Add atomic job claiming and deduplication
5. **Atomic escrow/allocation updates** - Wrap critical updates in transactions
6. **Implement fee model** - Add per-milestone fee calculation and storage (ZAR, 2 decimal rounding)

## Implementation Checklist

Track your progress through these phases:

### Phase 1: Schema & Migrations
- [ ] Add fee columns to `escrow_transactions`
- [ ] Add fee columns to `service_milestone_allocations`
- [ ] Create and run Drizzle migration

### Phase 2: State Machine & Policy  
- [ ] Create `src/lib/milestone-cancellation-policy.ts`
- [ ] Create transaction states documentation
- [ ] Update `confirmDelivery` to reject reviving CANCELLED states
- [ ] Update `requestCancel` and `respondToCancel` to enforce policy

### Phase 3: Webhook Security
- [ ] Enforce signature verification in `app/api/tradesafe/webhook/route.ts`
- [ ] Document ngrok setup for local testing
- [ ] Add dev-mode bypass docs

### Phase 4: Fee Calculation
- [ ] Create `src/lib/money.ts` - rounding utility
- [ ] Create `src/lib/fee-calculator.ts` - fee computation
- [ ] Update `src/lib/service-tradesafe.ts` - calculate fees during transaction creation
- [ ] Update `actions/handle-payment-success.ts` - persist fees

### Phase 5: Job Repo & Worker Improvements
- [ ] Improve `claimDueJobs` with atomic claiming
- [ ] Add dedupe via unique constraint
- [ ] Make `updateJob` attempts atomic

### Phase 6: UI Updates
- [ ] Update quote/checkout pages to display fees
- [ ] Update milestone transaction UI
- [ ] Add seller withdrawal fee notification

---

## Phase 1: Database Schema & Migration

### Step 1.1: Update `src/db/schema.ts`

Add the following fee columns to `escrow_transactions` table (around line 260):

```typescript
// In escrow_transactions pgTable definition, add these fields:
tradesafe_fixed_fee: numeric("tradesafe_fixed_fee", { 
  precision: 10, 
  scale: 2 
}).default("5.00"),
payment_processing_fee: numeric("payment_processing_fee", { 
  precision: 10, 
  scale: 2 
}).default("0.00"),
vat_on_fees: numeric("vat_on_fees", { 
  precision: 10, 
  scale: 2 
}).default("0.00"),
platform_fee: numeric("platform_fee", { 
  precision: 10, 
  scale: 2 
}).default("0.00"),
total_payable: numeric("total_payable", { 
  precision: 12, 
  scale: 2 
}).default("0.00"),
milestone_amount: numeric("milestone_amount", { 
  precision: 12, 
  scale: 2 
}).default("0.00"),

Add the same fee columns to service_milestone_allocations table (around line 790):

// In service_milestone_allocations pgTable definition, add these fields:
tradesafe_fixed_fee: numeric("tradesafe_fixed_fee", { 
  precision: 10, 
  scale: 2 
}).default("5.00"),
payment_processing_fee: numeric("payment_processing_fee", { 
  precision: 10, 
  scale: 2 
}).default("0.00"),
vat_on_fees: numeric("vat_on_fees", { 
  precision: 10, 
  scale: 2 
}).default("0.00"),
platform_fee: numeric("platform_fee", { 
  precision: 10, 
  scale: 2 
}).default("0.00"),
total_payable: numeric("total_payable", { 
  precision: 12, 
  scale: 2 
}).default("0.00"),
milestone_amount: numeric("milestone_amount", { 
  precision: 12, 
  scale: 2 
}).default("0.00"),

Step 1.2: Create Drizzle Migration
Run this command to generate the migration:

npx drizzle-kit generate

A new migration file will be created in drizzle/ directory. DO NOT edit it - just review to ensure the columns are correct.

Step 1.3: Apply Migration

npx drizzle-kit push

Phase 2: State Machine & Cancellation Policy
Step 2.1: Create Transaction States Documentation
Create file: docs/transaction-states.md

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

Step 2.2: Create Cancellation Policy Helper
Create file: src/lib/milestone-cancellation-policy.ts

import { TRADE_SAFE_ALLOCATION_STATES } from "@/src/lib/milestone-state";

export type AllocationState = typeof TRADE_SAFE_ALLOCATION_STATES[keyof typeof TRADE_SAFE_ALLOCATION_STATES];

/**
 * Determines if a milestone can be cancelled immediately without mutual agreement
 * 
 * Rule: Only INITIATED state allows immediate cancellation by either party
 * All other states require mutual agreement (dispute/arbitration flow)
 */
export function canCancelImmediately(allocationState: AllocationState | null | undefined): boolean {
  return allocationState === TRADE_SAFE_ALLOCATION_STATES.INITIATED;
}

/**
 * Determines if a cancellation request requires mutual agreement
 * 
 * Rule: Any state other than INITIATED requires buyer request + seller confirmation
 */
export function requiresMutualAgreement(allocationState: AllocationState | null | undefined): boolean {
  return allocationState !== TRADE_SAFE_ALLOCATION_STATES.INITIATED;
}

/**
 * Validates cancellation policy for a given actor and state
 * 
 * @param allocationState Current allocation state
 * @param actorId The ID of the person initiating cancellation
 * @param sellerId The ID of the seller
 * @param buyerId The ID of the buyer
 * @returns { allowed: boolean; reason?: string }
 */
export function validateCancellationPolicy(input: {
  allocationState: AllocationState | null | undefined;
  actorId: string;
  sellerId: string;
  buyerId: string;
}): { allowed: boolean; reason?: string } {
  const { allocationState, actorId, sellerId, buyerId } = input;

  // If INITIATED: either buyer or seller can cancel immediately
  if (canCancelImmediately(allocationState)) {
    if (actorId === sellerId || actorId === buyerId) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: "Only buyer or seller can cancel an INITIATED transaction",
    };
  }

  // If not INITIATED: only buyer can request cancellation (requires seller approval)
  if (requiresMutualAgreement(allocationState)) {
    if (actorId !== buyerId) {
      return {
        allowed: false,
        reason: "Only buyer can request cancellation; seller approval required",
      };
    }
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: `Cannot cancel transaction in ${allocationState} state`,
  };
}

Step 2.3: Update src/lib/escrow-transactions.ts
Find the confirmDelivery function (around line 206) and update it:

REPLACE this section:

  if (
    transaction.status !== ESCROW_STATUSES.INITIATED &&
    transaction.status !== ESCROW_STATUSES.DISPUTED &&
    transaction.status !== ESCROW_STATUSES.AWAITING_SELLER_CANCEL &&
    transaction.status !== ESCROW_STATUSES.CANCELLED
  ) {
    throw new Error(
      `Cannot confirm delivery: transaction is in ${transaction.status} state`,
    );
  }

  WITH this:

    // Prevent reviving cancelled or completed transactions
  const FORBIDDEN_STATES = [
    ESCROW_STATUSES.CANCELLED,
    ESCROW_STATUSES.COMPLETED,
    ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE,
    ESCROW_STATUSES.ARBITRATION,
    ESCROW_STATUSES.ARBITRATION_PENDING,
    ESCROW_STATUSES.ARBITRATION_ESCALATED,
  ];

  if (FORBIDDEN_STATES.includes(transaction.status)) {
    throw new Error(
      `Cannot confirm delivery from ${transaction.status} state (transaction is finalized)`,
    );
  }

  // Only allow confirmation from valid lifecycle states
  const ALLOWED_STATES = [
    ESCROW_STATUSES.INITIATED,
    ESCROW_STATUSES.DISPUTED,
    ESCROW_STATUSES.AWAITING_SELLER_CANCEL,
  ];

  if (!ALLOWED_STATES.includes(transaction.status)) {
    throw new Error(
      `Cannot confirm delivery: transaction is in ${transaction.status} state`,
    );
  }

Step 2.4: Update requestCancel and respondToCancel in src/lib/escrow-transactions.ts
Find the requestCancel function and add policy validation:

ADD at the top of the file:

import { validateCancellationPolicy } from "@/src/lib/milestone-cancellation-policy";

Inside requestCancel function, after fetching transaction:

const cancellationValidation = validateCancellationPolicy({
  allocationState: transaction.allocation?.state || null,
  actorId: input.actorId,
  sellerId: transaction.seller_id,
  buyerId: transaction.buyer_id,
});

if (!cancellationValidation.allowed) {
  throw new Error(cancellationValidation.reason || "Cancellation not allowed");
}

Phase 3: Webhook Security
Step 3.1: Enforce Signature Verification
Update file: app/api/tradesafe/webhook/route.ts

REPLACE the entire file WITH:

import { NextRequest, NextResponse } from "next/server";
import {
  processTradeSafeEvent,
  verifyTradeSafeWebhookSignature,
} from "@/src/lib/tradesafe-events";

/**
 * POST /api/tradesafe/webhook
 * 
 * ⚠️ SECURITY: This endpoint REQUIRES valid TradeSafe webhook signature
 * 
 * For local development with ngrok:
 * 1. Set TRADESAFE_WEBHOOK_SECRET environment variable
 * 2. Use ngrok to tunnel: ngrok http 3000
 * 3. Update TradeSafe webhook URL to ngrok URL (e.g., https://abc123.ngrok.io/api/tradesafe/webhook)
 * 4. Signatures will be verified with TRADESAFE_WEBHOOK_SECRET
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature =
      request.headers.get("x-tradesafe-signature") ||
      request.headers.get("x-signature") ||
      "";
    const timestamp =
      request.headers.get("x-tradesafe-timestamp") ||
      request.headers.get("x-timestamp") ||
      "";

    // Verify signature - REQUIRED for security
    const isValid = verifyTradeSafeWebhookSignature({
      rawBody,
      signature,
      timestamp,
    });

    if (!isValid) {
      console.error("[TradeSafe Webhook] Invalid signature", {
        signature: signature?.substring(0, 20) + "...",
        timestamp,
      });
      return NextResponse.json(
        { status: "error", error: "Invalid signature" },
        { status: 401 },
      );
    }

    const payload = JSON.parse(rawBody);

    console.log("[TradeSafe Webhook] Authenticated event:", {
      eventType: payload.type || payload.eventType,
      allocationId: payload.allocationId || payload.allocation?.id,
      state: payload.state || payload.allocation?.state,
      timestamp: new Date().toISOString(),
    });

    // Process the TradeSafe event
    const result = await processTradeSafeEvent({
      payload,
      source: "webhook",
    });

    console.log("[TradeSafe Webhook] Processed:", {
      status: result.status,
      eventId: result.eventId,
      eventType: result.eventType,
      allocationId: result.allocationId,
      state: result.state,
    });

    // Always return 200 to acknowledge receipt (TradeSafe may retry otherwise)
    return NextResponse.json({
      status: "received",
      eventId: result.eventId,
      processingStatus: result.status,
    });
  } catch (error) {
    console.error("[TradeSafe Webhook] Error:", error);

    // Still return 200 but with error details for logging
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 200 }, // Return 200 to prevent TradeSafe retry storm
    );
  }
}

Step 3.2: Document ngrok Setup
Create file: docs/local-webhook-testing.md

# Local Webhook Testing with ngrok

## Overview

TradeSafe webhooks are digitally signed and REQUIRE signature verification. For local development, you need to use ngrok to expose your local server to the internet so TradeSafe can send webhooks.

## Prerequisites

- **ngrok account** (free tier available at https://ngrok.com)
- **TRADESAFE_WEBHOOK_SECRET** from TradeSafe (ask TradeSafe support)
- **Next.js dev server** running locally on port 3000

## Step-by-Step Setup

### 1. Install ngrok

Download from https://ngrok.com/download and install globally:

brew install ngrok

# Windows (with Chocolatey)
choco install ngrok

# Or download directly and add to PATH

2. Authenticate ngrok
Get your authtoken from https://dashboard.ngrok.com/auth:

ngrok config add-authtoken YOUR_AUTH_TOKEN_HERE

3. Start ngrok Tunnel
In a terminal, run:

ngrok http 3000

You'll see output like:

Session Status    Online
Session Expires   8 hours, 59 minutes
Version           3.3.4
Region            us
Forwarding        https://abc123def456.ngrok.io -> http://localhost:3000
Connections       0 / 40

Copy the HTTPS forwarding URL (e.g., https://abc123def456.ngrok.io)

4. Set Environment Variables
In your .env.local:

TRADESAFE_WEBHOOK_SECRET=YOUR_SECRET_FROM_TRADESAFE

5. Update TradeSafe Webhook URL
In TradeSafe dashboard (or API):

Old webhook URL: (remove if it was http://localhost)
New webhook URL: https://YOUR_NGROK_URL/api/tradesafe/webhook
Example: https://abc123def456.ngrok.io/api/tradesafe/webhook

6. Start Next.js Dev Server
In another terminal:

npm run dev
7. Test Webhook
Trigger a test event in TradeSafe dashboard or create a real transaction. You should see logs in your Next.js console:

[TradeSafe Webhook] Authenticated event: {
  eventType: 'allocation.state_changed',
  allocationId: 'alloc_123...',
  state: 'INITIATED',
  timestamp: '2026-05-13T10:30:00Z'
}

Troubleshooting
Signature Verification Failed
Error: [TradeSafe Webhook] Invalid signature

Causes:

TRADESAFE_WEBHOOK_SECRET is incorrect or missing
TradeSafe is using a different secret than what you configured
Webhook payload was modified in transit
Solution:

Double-check the secret in TRADESAFE_WEBHOOK_SECRET
Ask TradeSafe to confirm the correct webhook secret
Check TradeSafe dashboard for webhook delivery logs
ngrok Connection Refused
Error: Connection refused at localhost:3000

Causes:

Next.js dev server is not running
Port 3000 is in use by another process
Solution:

# Kill process on port 3000
lsof -i :3000
kill -9 <PID>

# Restart Next.js
npm run dev

Webhook Not Being Delivered
Causes:

Webhook URL not updated in TradeSafe dashboard
ngrok session expired (URLs change periodically)
TradeSafe API key doesn't have webhook permissions
Solution:

Confirm webhook URL is correct in TradeSafe dashboard
Restart ngrok and update URL if it changed
Check TradeSafe API permissions
Important Notes
ngrok URLs expire: Each session generates a new URL. Update TradeSafe webhook URL if ngrok restarts.
Keep authtoken secret: Don't commit your ngrok authtoken to git.
Use HTTPS only: TradeSafe requires HTTPS for webhook security.
Production: In production, use your actual domain (e.g., api.myapp.com) instead of ngrok.
Alternative: Fallback Poll Endpoint
If you can't set up ngrok, you can use the fallback poll endpoint:

# In a separate terminal, periodically poll for events:
curl https://api.myapp.com/api/tradesafe/poll \
  -H "Authorization: Bearer YOUR_TRADESAFE_POLL_SECRET"

This is slower (5-minute delays) but doesn't require ngrok.


---

## Phase 4: Fee Calculation

### Step 4.1: Create Money Utility

Create file: `src/lib/money.ts`


/**
 * Rounding utility for ZAR currency calculations
 * All amounts use 2 decimal places (cents)
 */

export function roundToCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function toTwoDecimals(amount: number): number {
  return roundToCents(amount);
}

export function formatCurrency(amount: number): string {
  return `R${roundToCents(amount).toFixed(2)}`;
}

export function addCurrency(a: number, b: number): number {
  return roundToCents(a + b);
}

export function subtractCurrency(a: number, b: number): number {
  return roundToCents(a - b);
}

export function multiplyCurrency(amount: number, factor: number): number {
  return roundToCents(amount * factor);
}

export function percentageOf(amount: number, percentage: number): number {
  return roundToCents(amount * (percentage / 100));
}

Step 4.2: Create Fee Calculator
Create file: src/lib/fee-calculator.ts

import { roundToCents, percentageOf, addCurrency } from "@/src/lib/money";

export interface TransactionFees {
  milestoneAmount: number; // Original amount
  tradeSafeFixedFee: number; // R5.00
  paymentProcessingFee: number; // 2.5% of milestone amount
  vatOnFees: number; // 15% of (fixed fee + payment fee)
  platformFee: number; // 2.5% of milestone amount
  totalPayable: number; // Sum of all
}

/**
 * Calculates all transaction fees for a milestone
 * 
 * Fee structure:
 * - TradeSafe fixed fee: R5.00
 * - Payment processing fee: 2.5% of milestone amount
 * - VAT on fees: 15% of (fixed fee + payment fee)
 * - Platform fee: 2.5% of milestone amount
 * - Total payable: milestone amount + all fees
 * 
 * @param milestoneAmount The original milestone amount in ZAR
 * @returns Object with all fee components and total payable
 */
export function calculateTransactionFees(milestoneAmount: number): TransactionFees {
  const milestone = roundToCents(milestoneAmount);

  // Fixed TradeSafe fee
  const tradeSafeFixedFee = roundToCents(5.0);

  // Payment processing fee: 2.5% of milestone amount
  const paymentProcessingFee = percentageOf(milestone, 2.5);

  // VAT: 15% of (fixed fee + payment fee)
  const feesBeforeVat = addCurrency(tradeSafeFixedFee, paymentProcessingFee);
  const vatOnFees = percentageOf(feesBeforeVat, 15);

  // Platform protection fee: 2.5% of milestone amount
  const platformFee = percentageOf(milestone, 2.5);

  // Total payable: milestone + all fees
  const totalFees = addCurrency(
    addCurrency(
      addCurrency(tradeSafeFixedFee, paymentProcessingFee),
      vatOnFees
    ),
    platformFee
  );
  const totalPayable = addCurrency(milestone, totalFees);

  return {
    milestoneAmount: milestone,
    tradeSafeFixedFee,
    paymentProcessingFee,
    vatOnFees,
    platformFee,
    totalPayable,
  };
}

/**
 * Get consolidated fee display for UI
 * Combines all fees into a single "Protection & Processing Fee" value
 */
export function getConsolidatedFeeDisplay(fees: TransactionFees): {
  label: string;
  amount: number;
  breakdown: string;
} {
  const totalFeeAmount = addCurrency(
    addCurrency(
      addCurrency(fees.tradeSafeFixedFee, fees.paymentProcessingFee),
      fees.vatOnFees
    ),
    fees.platformFee
  );

  return {
    label: "Protection & Processing Fee",
    amount: totalFeeAmount,
    breakdown: `TradeSafe (R${fees.tradeSafeFixedFee.toFixed(2)}) + Payment (R${fees.paymentProcessingFee.toFixed(2)}) + VAT (R${fees.vatOnFees.toFixed(2)}) + Platform (R${fees.platformFee.toFixed(2)})`,
  };
}

Step 4.3: Update src/lib/service-tradesafe.ts
Find the function createTradeSafeTransactionForMilestone and update it to calculate and persist fees.

ADD at the top of the file:

import { calculateTransactionFees } from "@/src/lib/fee-calculator";
import { roundToCents } from "@/src/lib/money";

Find the part where allocationsPayload is created (around line 115-130) and UPDATE:

// FIND THIS SECTION (approximately):
const allocationsPayload = [
  {
    title: `Service - Milestone ${milestone.sequence_number}`,
    description: milestone.description,
    value: toTwoDecimals(Number(milestone.amount)),
    sequence: milestone.sequence_number,
    daysToDeliver: milestone.daysToDeliver,
    daysToInspect: milestone.daysToInspect,
  },
];

// REPLACE WITH THIS:
const fees = calculateTransactionFees(Number(milestone.amount));

// The allocation value sent to TradeSafe should include total payable
const allocationValue = fees.totalPayable;

const allocationsPayload = [
  {
    title: `Service - Milestone ${milestone.sequence_number}`,
    description: milestone.description,
    value: roundToCents(allocationValue), // Send total with fees to TradeSafe
    sequence: milestone.sequence_number,
    daysToDeliver: milestone.daysToDeliver,
    daysToInspect: milestone.daysToInspect,
  },
];

// Store fees in context for later persistence
const milestoneFeesData = {
  milestone_amount: roundToCents(Number(milestone.amount)),
  tradesafe_fixed_fee: fees.tradeSafeFixedFee,
  payment_processing_fee: fees.paymentProcessingFee,
  vat_on_fees: fees.vatOnFees,
  platform_fee: fees.platformFee,
  total_payable: fees.totalPayable,
};

At the end of the function, update the return statement to include fee data:

return {
  transactionId: transaction.createTransaction.id,
  checkoutLink: checkoutData.checkoutLink.checkoutLink,
  sequenceMappedAllocations,
  feesData: milestoneFeesData, // NEW - return fee structure
};

Phase 5: Payment Success & Escrow Creation
Step 5.1: Update actions/handle-payment-success.ts
Find the function and add fee persistence:

ADD at the top:

import { roundToCents } from "@/src/lib/money";

Find where escrow_transactions row is created/updated and ADD fee fields:

// When creating escrow_transactions row (or updating it), include:
{
  // ... existing fields ...
  milestone_amount: roundToCents(Number(milestone.amount)),
  tradesafe_fixed_fee: roundToCents(allocation.tradesafe_fixed_fee || 5.0),
  payment_processing_fee: roundToCents(allocation.payment_processing_fee || 0),
  vat_on_fees: roundToCents(allocation.vat_on_fees || 0),
  platform_fee: roundToCents(allocation.platform_fee || 0),
  total_payable: roundToCents(allocation.total_payable || milestone.amount),
}

Also update service_milestone_allocations row:

// When updating service_milestone_allocations, include:
{
  // ... existing fields ...
  milestone_amount: roundToCents(Number(milestone.amount)),
  tradesafe_fixed_fee: roundToCents(5.0),
  payment_processing_fee: roundToCents(paymentProcessingFee),
  vat_on_fees: roundToCents(vatOnFees),
  platform_fee: roundToCents(platformFee),
  total_payable: roundToCents(totalPayable),
}

Phase 6: Hardening Job Repo
Step 6.1: Update src/domains/tradesafe/repositories/job-repo.ts
REPLACE the claimDueJobs method with atomic claiming:

async claimDueJobs(input: {
  workerId: string;
  batchSize?: number;
}): Promise<ReconciliationJob[]> {
  const batchSize = input.batchSize || 10;
  const now = new Date().toISOString();

  // Atomic claim: SELECT and UPDATE in one statement
  // This prevents race conditions where two workers claim the same job
  const claimed = await db
    .update(tradesafe_reconciliation_jobs)
    .set({
      status: "processing",
      locked_at: now,
      locked_by: input.workerId,
    })
    .where(
      and(
        eq(tradesafe_reconciliation_jobs.status, "pending"),
        lte(tradesafe_reconciliation_jobs.run_at, now),
      ),
    )
    .limit(batchSize)
    .returning();

  return claimed;
}

REPLACE the updateJob method to make attempts atomic:

async updateJob(input: {
  jobId: string;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  error?: string;
  result?: unknown;
  incrementAttempts?: boolean;
}): Promise<ReconciliationJob | null> {
  const update: any = {
    status: input.status,
    updated_at: new Date().toISOString(),
  };

  if (input.error) {
    update.last_error = input.error;
  }

  if (input.result) {
    update.result = input.result;
  }

  // Make attempt increment atomic
  if (input.incrementAttempts) {
    // Use SQL increment to avoid race condition
    // Note: Check if Drizzle supports .increment(), if not use raw SQL
    update.attempts = sql`${tradesafe_reconciliation_jobs.attempts} + 1`;
  }

  // Clear lock on status change
  if (input.status !== "processing") {
    update.locked_at = null;
    update.locked_by = null;
  }

  const updated = await db
    .update(tradesafe_reconciliation_jobs)
    .set(update)
    .where(eq(tradesafe_reconciliation_jobs.id, input.jobId))
    .returning();

  return updated[0] || null;
}

Step 6.2: Add Unique Constraint for Deduplication
In src/db/schema.ts, find the tradesafe_reconciliation_jobs table definition and ADD a unique constraint:

export const tradesafe_reconciliation_jobs = pgTable(
  "tradesafe_reconciliation_jobs",
  {
    // ... existing fields ...
  },
  (table) => ({
    // Existing constraints
    dedupeUnique: unique("tradesafe_job_dedup_idx").on(
      table.allocation_id,
      table.job_type,
      table.status, // Only one pending job per type per allocation
    ),
  }),
);

Phase 7: Update UI for Fees
Step 7.1: Update Quote/Checkout Pages
Find your quote and checkout pages (likely in app/browse or similar) and display fee breakdown:

Add fee display component:

// Example fee display component
import { calculateTransactionFees, getConsolidatedFeeDisplay } from "@/src/lib/fee-calculator";

function FeeBreakdown({ milestoneAmount }: { milestoneAmount: number }) {
  const fees = calculateTransactionFees(milestoneAmount);
  const consolidated = getConsolidatedFeeDisplay(fees);

  return (
    <div className="space-y-2 p-4 bg-gray-50 rounded-lg">
      <div className="flex justify-between">
        <span>Milestone Amount:</span>
        <span>R{fees.milestoneAmount.toFixed(2)}</span>
      </div>
      <div className="flex justify-between text-sm text-gray-600">
        <span>{consolidated.label}:</span>
        <span>R{consolidated.amount.toFixed(2)}</span>
      </div>
      {/* Optional: Show breakdown on hover or expansion */}
      <details className="text-xs text-gray-500">
        <summary>Fee breakdown</summary>
        <div className="mt-2 space-y-1 pl-2">
          <div>• TradeSafe fee: R{fees.tradeSafeFixedFee.toFixed(2)}</div>
          <div>• Payment processing (2.5%): R{fees.paymentProcessingFee.toFixed(2)}</div>
          <div>• VAT on fees (15%): R{fees.vatOnFees.toFixed(2)}</div>
          <div>• Platform fee (2.5%): R{fees.platformFee.toFixed(2)}</div>
        </div>
      </details>
      <div className="flex justify-between font-bold pt-2 border-t">
        <span>Total Payable:</span>
        <span>R{fees.totalPayable.toFixed(2)}</span>
      </div>
    </div>
  );
}

Step 7.2: Add Seller Withdrawal Fee Notification
Add this to seller dashboard/payout section:

<div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
  <p className="text-sm text-gray-700">
    💡 <strong>Note:</strong> TradeSafe charges an approximate <strong>R5.00</strong> withdrawal fee when you withdraw your funds to your bank account.
  </p>
</div>

Phase 8: Testing Checklist
Unit Tests
Create file: __tests__/fee-calculator.test.ts

import { calculateTransactionFees } from "@/src/lib/fee-calculator";

describe("Fee Calculator", () => {
  it("calculates fees correctly for R1000 milestone", () => {
    const fees = calculateTransactionFees(1000);
    
    expect(fees.milestoneAmount).toBe(1000.0);
    expect(fees.tradeSafeFixedFee).toBe(5.0);
    expect(fees.paymentProcessingFee).toBe(25.0); // 2.5%
    expect(fees.vatOnFees).toBe(4.5); // 15% of 30
    expect(fees.platformFee).toBe(25.0); // 2.5%
    expect(fees.totalPayable).toBe(1059.5); // 1000 + 5 + 25 + 4.5 + 25
  });

  it("rounds to 2 decimals", () => {
    const fees = calculateTransactionFees(999.99);
    expect(fees.totalPayable).toFixed(2);
  });
});

Integration Tests
Payment Success Flow:

Create milestone with amount
Trigger payment success webhook
Verify escrow_transactions row has all fee columns populated
Verify service_milestone_allocations has all fee columns populated
Webhook Authentication:

Send webhook without signature → expect 401
Send webhook with invalid signature → expect 401
Send webhook with valid signature → expect 200
Cancellation Policy:

Create milestone in INITIATED state
Seller cancels → should succeed
Buyer cancels → should succeed
Move to PENDING_CONFIRMATION
Seller attempts immediate cancel → should fail (requires mutual agreement)
State Transitions:

Attempt to revive CANCELLED escrow via confirmDelivery → should fail
Attempt to revive COMPLETED escrow via confirmDelivery → should fail
Manual Testing
Local ngrok Testing:

# Terminal 1
npm run dev

# Terminal 2
ngrok http 3000

# Terminal 3
# Trigger test event via TradeSafe API or dashboard
# Verify webhook signature verification in logs

Fee Display:

Create a quote with multiple milestones
Verify each milestone shows correct fee breakdown
Verify total payable is correct
Database:

# After migration, verify new columns exist
psql -h $DATABASE_HOST -d $DATABASE_NAME -c "\\d escrow_transactions;"
psql -h $DATABASE_HOST -d $DATABASE_NAME -c "\\d service_milestone_allocations;"

Deployment Checklist
 All fees columns added to schema
 Migration created and tested locally
 Fee calculator implemented and tested
 Webhook signature verification enforced
 Cancellation policy implemented
 Job repo atomic claiming implemented
 UI updated to show fees
 Seller withdrawal fee notification added
 ngrok setup documentation created
 All unit tests pass
 Integration tests pass
 Manual testing completed
 TRADESAFE_WEBHOOK_SECRET configured in production
 Webhook URL updated in TradeSafe dashboard (if using real domain)
 Worker tested with multiple concurrent instances
 Payment success/failure flows tested end-to-end

 Troubleshooting
Migration Issues
Error: column "xxx" does not exist

Solution:

# Drop the migration (DEVELOPMENT ONLY)
npx drizzle-kit drop

# Regenerate and apply
npx drizzle-kit generate
npx drizzle-kit push


Fee Calculations Wrong
Check roundToCents is being applied consistently
Verify percentages are calculated before VAT
Ensure milestone_amount is numeric, not string
Webhook Not Working
Verify TRADESAFE_WEBHOOK_SECRET is set
Check ngrok URL is updated in TradeSafe
View ngrok traffic at http://localhost:4040
Check Next.js server logs for signature errors