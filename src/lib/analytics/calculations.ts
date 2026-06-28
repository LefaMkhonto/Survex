/**
 * Analytics calculation utilities
 * Safe numeric calculations for KPIs and metrics
 */

/**
 * Calculate conversion rate
 * @param transactions - number of completed transactions
 * @param views - number of listing views
 * @returns conversion rate as percentage (0-100)
 */
export function calculateConversionRate(
  transactions: number,
  views: number,
): number {
  if (views === 0) return 0;
  const rate = (transactions / views) * 100;
  return Math.round(rate * 100) / 100; // 2 decimal places
}

/**
 * Calculate profit
 * @param revenue - total revenue (completed transactions)
 * @param costOfSales - total cost of sales
 * @returns profit amount
 */
export function calculateProfit(revenue: number, costOfSales: number): number {
  const profit = revenue - costOfSales;
  return Math.round(profit * 100) / 100; // 2 decimal places
}

/**
 * Calculate response rate
 * @param respondedConversations - number of conversations with business response
 * @param totalConversations - total number of conversations
 * @returns response rate as percentage (0-100)
 */
export function calculateResponseRate(
  respondedConversations: number,
  totalConversations: number,
): number {
  if (totalConversations === 0) return 0;
  const rate = (respondedConversations / totalConversations) * 100;
  return Math.round(rate * 100) / 100; // 2 decimal places
}

/**
 * Calculate average rating
 * @param totalRating - sum of all ratings
 * @param reviewCount - number of reviews
 * @returns average rating (1-5)
 */
export function calculateAverageRating(
  totalRating: number,
  reviewCount: number,
): number {
  if (reviewCount === 0) return 0;
  const average = totalRating / reviewCount;
  return Math.round(average * 100) / 100; // 2 decimal places
}

/**
 * Calculate first response time in hours
 * @param receivedAt - timestamp when first message received
 * @param repliedAt - timestamp when first reply sent
 * @returns hours between first message and first reply
 */
export function calculateFirstResponseTimeHours(
  receivedAt: Date,
  repliedAt: Date,
): number {
  const diffMs = repliedAt.getTime() - receivedAt.getTime();
  const hours = diffMs / (1000 * 60 * 60);
  return Math.round(hours * 100) / 100; // 2 decimal places
}

/**
 * Parse numeric database values safely
 * @param value - numeric value from database (could be string or number)
 * @returns parsed number, or 0 if parsing fails
 */
export function parseNumeric(value: any): number {
  if (value === null || value === undefined) return 0;
  const num = Number(value);
  return isNaN(num) ? 0 : Math.round(num * 100) / 100;
}

/**
 * Format currency for display
 * @param amount - numeric amount
 * @returns formatted string (R#,###.##)
 */
export function formatCurrency(amount: number | string): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "R0.00";
  return `R${num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`; // Add commas for thousands
}

/**
 * Safely sum an array of numeric values
 * @param values - array of values (could be numbers or strings)
 * @returns sum of all valid numbers
 */
export function sumNumericArray(
  values: (number | string | null | undefined)[],
): number {
  return values.reduce<number>((sum, val) => sum + parseNumeric(val), 0);
}

/**
 * Calculate percentage
 * @param part - the numerator
 * @param whole - the denominator
 * @param defaultValue - value to return if whole is 0
 * @returns percentage (0-100) or defaultValue if whole is 0
 */
export function calculatePercentage(
  part: number,
  whole: number,
  defaultValue: number = 0,
): number {
  if (whole === 0) return defaultValue;
  const percentage = (part / whole) * 100;
  return Math.round(percentage * 100) / 100; // 2 decimal places
}

/**
 * Get month bucket from date (YYYY-MM format)
 * @param date - JavaScript Date object
 * @returns month bucket string (YYYY-MM)
 */
export function getMonthBucket(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Parse month bucket to Date
 * @param monthBucket - YYYY-MM format string
 * @returns Date object (first day of month)
 */
export function parseMonthBucket(monthBucket: string): Date {
  const [year, month] = monthBucket.split("-").map(Number);
  return new Date(year, month - 1, 1); // Month is 0-indexed in JS
}
