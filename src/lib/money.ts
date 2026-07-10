/**
 * Rounding utility for ZAR currency calculations
 * All amounts use 2 decimal places (cents)
 */

/** Flat fee TradeSafe deducts per withdrawal, in ZAR. */
export const WITHDRAWAL_FEE_ZAR = 5.75;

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
