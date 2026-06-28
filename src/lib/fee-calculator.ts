import { roundToCents, percentageOf, addCurrency } from "@/src/lib/money";

export interface TransactionFees {
  milestoneAmount: number; // Original amount
  tradeSafeFixedFee: number; // R5.00
  paymentProcessingFee: number; // 2.5% of milestone amount
  vatOnFees: number; // 15% of (fixed fee + payment fee)
  platformFee: number; // 7.5% of milestone amount
  totalPayable: number; // Sum of all
}

/**
 * Calculates all transaction fees for a milestone
 * 
 * Fee structure:
 * - TradeSafe fixed fee: R5.00
 * - Payment processing fee: 2.5% of milestone amount
 * - VAT on fees: 15% of (fixed fee + payment fee)
 * - Platform fee: 7.5% of milestone amount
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

  // Platform protection fee: 7.5% of milestone amount
  const platformFee = percentageOf(milestone, 7.5);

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

// ─── Delivery fee ────────────────────────────────────────────────────────────

export interface DeliveryFeeResult {
  /** Whether the business offers delivery at all */
  available: boolean;
  /** Whether the business has a minimum order threshold */
  conditional: boolean;
  /** Whether the buyer's subtotal meets the threshold (if conditional) */
  meetsThreshold: boolean;
  /** The base delivery fee (before any discount) */
  baseFee: number;
  /** Percentage discount applied (0 if none) */
  discountPct: number;
  /** Final delivery fee to charge (0 if not available / threshold not met with no delivery) */
  chargedFee: number;
  /** Threshold required (0 if not conditional) */
  threshold: number;
}

export interface BusinessDeliveryConfig {
  delivery: boolean | null;
  delivery_fee: string | number | null;
  conditional_delivery: boolean | null;
  delivery_price_threshold: string | number | null;
  delivery_discount_percentage: string | number | null;
}

/**
 * Calculate the delivery fee for a given cart subtotal given a business's delivery config.
 *
 * Rules:
 *  - If `delivery` is false/null → not available, fee = 0
 *  - If `conditional_delivery` is true and subtotal < threshold → not available, fee = 0
 *  - If `conditional_delivery` is true and subtotal >= threshold → apply discount (if any)
 *  - If `conditional_delivery` is false → always charge base delivery_fee
 */
export function calculateDeliveryFee(
  subtotal: number,
  config: BusinessDeliveryConfig,
): DeliveryFeeResult {
  const available = Boolean(config.delivery);
  const conditional = Boolean(config.conditional_delivery);
  const baseFee = roundToCents(Number(config.delivery_fee ?? 0));
  const threshold = roundToCents(Number(config.delivery_price_threshold ?? 0));
  const discountPct = Math.max(0, Math.min(100, Number(config.delivery_discount_percentage ?? 0)));

  if (!available) {
    return { available: false, conditional, meetsThreshold: false, baseFee, discountPct: 0, chargedFee: 0, threshold };
  }

  if (conditional) {
    if (subtotal < threshold) {
      return { available: true, conditional, meetsThreshold: false, baseFee, discountPct, chargedFee: 0, threshold };
    }
    const discounted = discountPct > 0
      ? roundToCents(baseFee * (1 - discountPct / 100))
      : baseFee;
    return { available: true, conditional, meetsThreshold: true, baseFee, discountPct, chargedFee: discounted, threshold };
  }

  // Flat delivery — always applies
  return { available: true, conditional: false, meetsThreshold: true, baseFee, discountPct, chargedFee: baseFee, threshold };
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
