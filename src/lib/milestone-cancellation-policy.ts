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
