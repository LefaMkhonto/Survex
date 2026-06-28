import { reconciliationJobRepository } from "@/src/domains/tradesafe/repositories/job-repo";
import { RECONCILIATION_GRACE_PERIOD_MS } from "@/src/lib/tradesafe-policy";
import { db } from "@/src/db";
import { service_milestone_allocations } from "@/src/db/schema";
import { eq } from "drizzle-orm";

/**
 * Job scheduler for enqueuing TradeSafe reconciliation jobs
 *
 * Core responsibility: After a delivery is marked DELIVERED in TradeSafe,
 * enqueue a durable job to check if funds were released after 24h.
 *
 * This ensures no delivery can silently fail without reconciliation.
 */

export interface EnqueueJobOptions {
  allocationId: string;
  delayMs?: number; // default: 24h
}

export interface EnqueueJobResult {
  success: boolean;
  jobId?: string;
  error?: string;
}

/**
 * Enqueue a reconciliation job for an allocation
 *
 * Fetches allocation details, creates a job with 24h delay,
 * and logs the enqueue for audit trail.
 */
export async function enqueueReconciliationJob(
  options: EnqueueJobOptions,
): Promise<EnqueueJobResult> {
  try {
    const { allocationId, delayMs = RECONCILIATION_GRACE_PERIOD_MS } = options;

    // 1. Fetch allocation to get TradeSafe IDs
    const allocation = await db.query.service_milestone_allocations.findFirst({
      where: eq(service_milestone_allocations.id, allocationId),
    });

    if (!allocation) {
      return {
        success: false,
        error: `Allocation not found: ${allocationId}`,
      };
    }

    if (!allocation.tradesafe_transaction_id) {
      return {
        success: false,
        error: `Allocation missing tradesafe_transaction_id: ${allocationId}`,
      };
    }

    if (!allocation.quote_id) {
      return {
        success: false,
        error: `Allocation missing quote_id: ${allocationId}`,
      };
    }

    // 2. Create job
    const job = await reconciliationJobRepository.createJob({
      allocationId,
      transactionId: allocation.tradesafe_transaction_id ?? undefined,
      tradeSafeAllocationId: allocation.tradesafe_allocation_id ?? undefined,
      quoteId: allocation.quote_id ?? undefined,
      delayMs,
    });

    // 3. Log audit entry
    console.log(
      `[ReconciliationJobScheduler] Enqueued job=${job.id} for allocation=${allocationId} ` +
        `tradesafe_allocation=${allocation.tradesafe_allocation_id} run_at=${job.run_at}`,
    );

    return {
      success: true,
      jobId: job.id,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(
      `[ReconciliationJobScheduler] Failed to enqueue job for allocation=${options.allocationId}: ${errorMsg}`,
    );
    return {
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * Batch enqueue multiple allocations
 * Useful for backfill/migration scenarios
 */
export async function enqueueReconciliationJobsBatch(
  allocationIds: string[],
  delayMs?: number,
): Promise<{
  success: number;
  failed: number;
  errors: Record<string, string>;
}> {
  const results = {
    success: 0,
    failed: 0,
    errors: {} as Record<string, string>,
  };

  for (const allocationId of allocationIds) {
    const result = await enqueueReconciliationJob({ allocationId, delayMs });
    if (result.success) {
      results.success++;
    } else {
      results.failed++;
      results.errors[allocationId] = result.error || "Unknown error";
    }
  }

  return results;
}
