import { db } from "@/src/db";
import {
  tradesafe_reconciliation_jobs,
  service_milestone_allocations,
} from "@/src/db/schema";
import { eq, and, lt, lte, asc, inArray, sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

export type ReconciliationJob =
  typeof tradesafe_reconciliation_jobs.$inferSelect;
export type CreateJobInput = typeof tradesafe_reconciliation_jobs.$inferInsert;

/**
 * Job repository for durable TradeSafe reconciliation
 *
 * Handles:
 * - Creating delayed reconciliation jobs after completeDelivery
 * - Claiming due jobs with locking for worker processing
 * - Updating job status and results
 * - Dead-letter tracking for terminal failures
 */
export class ReconciliationJobRepository {
  /**
   * Create a new reconciliation job to be processed after a delay
   */
  async createJob(input: {
    allocationId: string;
    transactionId: string;
    tradeSafeAllocationId?: string;
    quoteId: string;
    delayMs: number; // e.g., 24 * 60 * 60 * 1000 for 24h
  }): Promise<ReconciliationJob> {
    const runAt = new Date(Date.now() + input.delayMs);

    const inserted = await db
      .insert(tradesafe_reconciliation_jobs)
      .values({
        allocation_id: input.allocationId,
        transaction_id: input.transactionId,
        tradesafe_allocation_id: input.tradeSafeAllocationId || "",
        quote_id: input.quoteId,
        run_at: runAt.toISOString(),
        status: "pending",
      })
      .returning();

    return inserted[0]!;
  }

  async createJobWithType(input: {
    allocationId: string;
    transactionId: string;
    tradeSafeAllocationId?: string;
    quoteId: string;
    delayMs: number;
    jobType: string;
  }): Promise<ReconciliationJob> {
    const runAt = new Date(Date.now() + input.delayMs);

    const inserted = await db
      .insert(tradesafe_reconciliation_jobs)
      .values({
        allocation_id: input.allocationId,
        transaction_id: input.transactionId,
        tradesafe_allocation_id: input.tradeSafeAllocationId || "",
        quote_id: input.quoteId,
        run_at: runAt.toISOString(),
        status: "pending",
        job_type: input.jobType,
      })
      .returning();

    return inserted[0]!;
  }

  /**
   * Claim due jobs for processing (with row-level locking for durability)
   *
   * Returns all pending jobs where run_at <= now, locks them, and returns.
   * Lock prevents duplicate processing by multiple workers.
   *
   * Worker must call updateJob() after processing to release lock and set status.
   */
  async claimDueJobs(input: {
    workerId: string;
    batchSize?: number;
  }): Promise<ReconciliationJob[]> {
    const batchSize = input.batchSize || 10;
    const now = new Date().toISOString();

    const dueJobs = await db.query.tradesafe_reconciliation_jobs.findMany({
      where: and(
        eq(tradesafe_reconciliation_jobs.status, "pending"),
        lte(tradesafe_reconciliation_jobs.run_at, now),
      ),
      orderBy: [asc(tradesafe_reconciliation_jobs.run_at)],
      limit: batchSize,
    });

    if (dueJobs.length === 0) {
      return [];
    }

    const claimed = await db.transaction(async (tx) => {
      const jobIds = dueJobs.map((job) => job.id);

      return tx
        .update(tradesafe_reconciliation_jobs)
        .set({
          status: "processing",
          locked_at: now,
          locked_by: input.workerId,
        })
        .where(
          and(
            eq(tradesafe_reconciliation_jobs.status, "pending"),
            inArray(tradesafe_reconciliation_jobs.id, jobIds),
          ),
        )
        .returning();
    });

    return claimed;
  }

  /**
   * Update job status after processing
   */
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

    return updated[0] ?? null;
  }

  /**
   * Get job by ID
   */
  async getJob(jobId: string): Promise<ReconciliationJob | null> {
    const job = await db.query.tradesafe_reconciliation_jobs.findFirst({
      where: eq(tradesafe_reconciliation_jobs.id, jobId),
    });
    return job ?? null;
  }

  /**
   * Get all jobs for an allocation (for monitoring/audit)
   */
  async getJobsForAllocation(
    allocationId: string,
  ): Promise<ReconciliationJob[]> {
    return db.query.tradesafe_reconciliation_jobs.findMany({
      where: eq(tradesafe_reconciliation_jobs.allocation_id, allocationId),
    });
  }

  /**
   * Get failed jobs (dead-letter entries)
   */
  async getFailedJobs(input?: {
    limit?: number;
  }): Promise<ReconciliationJob[]> {
    return db.query.tradesafe_reconciliation_jobs.findMany({
      where: eq(tradesafe_reconciliation_jobs.status, "failed"),
      limit: input?.limit || 100,
    });
  }

  /**
   * Rescue a failed job (manual intervention / manual retry)
   */
  async rescueFailedJob(jobId: string): Promise<ReconciliationJob | null> {
    const updated = await db
      .update(tradesafe_reconciliation_jobs)
      .set({
        status: "pending",
        attempts: 0,
        last_error: "",
        locked_at: null,
        locked_by: null,
        updated_at: new Date().toISOString(),
      })
      .where(eq(tradesafe_reconciliation_jobs.id, jobId))
      .returning();

    return updated[0] ?? null;
  }

  /**
   * Clean up old completed jobs (archival/cleanup policy)
   * Deletes jobs completed more than 90 days ago
   */
  async archiveOldCompletedJobs(olderThanDays: number = 90): Promise<number> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - olderThanDays);

    const deleted = await db
      .delete(tradesafe_reconciliation_jobs)
      .where(
        and(
          eq(tradesafe_reconciliation_jobs.status, "completed"),
          lt(tradesafe_reconciliation_jobs.updated_at, cutoff.toISOString()),
        ),
      )
      .returning();

    return deleted.length;
  }
}

export const reconciliationJobRepository = new ReconciliationJobRepository();
