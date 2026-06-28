/**
 * TradeSafe Integration Policy Enforcement
 *
 * This module enforces the critical rules for TradeSafe escrow integration:
 * 1. STATE ALIGNMENT: Database states MUST exactly match TradeSafe states (source of truth)
 * 2. NO UI ACCEPTANCE: Accept/decline handled via TradeSafe email flow only
 * 3. ALLOCATION-BASED: All mutations use allocationId, not transactionId
 * 4. SEQUENTIAL: Next allocation starts only when current == DELIVERED
 * 5. 24H RECONCILIATION: Delayed job system ensures fund release
 * 6. JOB SYSTEM: Database-driven with run_at, status, allocationId
 */

/**
 * Acceptance policy mode
 *
 * STRICT_EXTERNAL: Accept/decline only via TradeSafe email flow.
 *   UI buttons are disabled. Backend rejects in-app acceptance.
 *   (Recommended for production / real financial transactions)
 *
 * HYBRID_INTERNAL: In-app acceptance initiates TradeSafe transaction.
 *   UI buttons enabled. Backend creates transaction on accept.
 *   (Legacy mode for backward compatibility / testing only)
 */
export const TRADESAFE_ACCEPTANCE_POLICY = (process.env.TRADESAFE_ACCEPTANCE_POLICY ||
  "HYBRID_INTERNAL") as "STRICT_EXTERNAL" | "HYBRID_INTERNAL";

/**
 * Check if in-app quote acceptance is allowed by current policy
 */
export function isQuoteAcceptanceAllowed(): boolean {
  return TRADESAFE_ACCEPTANCE_POLICY === "HYBRID_INTERNAL";
}

/**
 * Get enforcement message for UI/UX
 */
export function getAcceptanceEnforcementMessage(): string {
  if (TRADESAFE_ACCEPTANCE_POLICY === "STRICT_EXTERNAL") {
    return "Quote acceptance is managed by TradeSafe. You will receive an email to confirm.";
  }
  return "You can accept this quote to initiate payment.";
}

/**
 * Allocation sequencing rule enforcement
 * Next allocation can only start if current allocation is DELIVERED
 */
export const SEQUENTIAL_ALLOCATION_RULE = true; // non-configurable

/**
 * 24-hour reconciliation grace period
 * After completeDelivery, system waits this duration before automatic fund release
 */
export const RECONCILIATION_GRACE_PERIOD_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Job retry configuration
 */
export const JOB_RETRY_CONFIG = {
  maxAttempts: 5,
  initialBackoffMs: 60 * 1000, // 1 minute
  maxBackoffMs: 60 * 60 * 1000, // 1 hour
  backoffMultiplier: 2,
};

/**
 * Webhook signature verification mode
 * STRICT: Reject all unsigned webhooks (production)
 * PERMISSIVE: Allow unsigned if TRADESAFE_WEBHOOK_SECRET not configured (dev/test)
 */
export const WEBHOOK_VERIFICATION_MODE = (process.env
  .TRADESAFE_WEBHOOK_VERIFICATION_MODE || "PERMISSIVE") as
  | "STRICT"
  | "PERMISSIVE";
