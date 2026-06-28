import { isTerminalTradeSafeAllocationState } from "@/src/lib/milestone-state";

const TERMINAL_QUOTE_STATUSES = new Set([
  "TERMINATED",
  "declined",
  "expired",
  "payment_failed",
]);

export function isQuoteInactiveForReview(input: {
  status: string;
  allocations: Array<{ state: string | null | undefined }>;
}) {
  const normalizedStatus = input.status?.trim() || "";

  if (TERMINAL_QUOTE_STATUSES.has(normalizedStatus)) {
    return true;
  }

  if (normalizedStatus !== "accepted") {
    return false;
  }

  if (input.allocations.length === 0) {
    return false;
  }

  return input.allocations.every((allocation) =>
    isTerminalTradeSafeAllocationState(allocation.state),
  );
}
