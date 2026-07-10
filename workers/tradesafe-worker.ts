import dotenv from "dotenv";

// Load environment variables BEFORE any other module loads
dotenv.config({ path: ".env" });
dotenv.config();

// Now that env vars are loaded, we can use require for modules that depend on them
const { and, eq, inArray } = require("drizzle-orm");

const allocationAcceptDeliveryModule = require("@/src/graphql/mutations/allocation-accept-delivery");
const allocationAcceptDelivery =
  allocationAcceptDeliveryModule.allocationAcceptDelivery;

const allocationStartDeliveryModule = require("@/src/graphql/mutations/allocation-start-delivery");
const allocationStartDelivery =
  allocationStartDeliveryModule.allocationStartDelivery;

const cancelTransactionModule = require("@/src/graphql/mutations/cancel-or-refund-transaction");
const cancelTransaction = cancelTransactionModule.cancelTransaction;

const escrowTransactionsModule = require("@/src/lib/escrow-transactions");

const arbitrationNotificationsModule = require("@/src/lib/arbitration-notifications");
const notifyArbitrationOpened = arbitrationNotificationsModule.notifyArbitrationOpened;

const milestoneStateModule = require("@/src/lib/milestone-state-server");
const updateTradeSafeAllocationState =
  milestoneStateModule.updateTradeSafeAllocationState;
const isTerminalTradeSafeAllocationState =
  require("@/src/lib/milestone-state").isTerminalTradeSafeAllocationState;

const TRADE_SAFE_ALLOCATION_STATES = {
  CREATED: "CREATED",
  INVITATION_SENT: "INVITATION_SENT",
  NEGOTIATION: "NEGOTIATION",
  ACCEPTED: "ACCEPTED",
  PAYMENT_PENDING: "PAYMENT_PENDING",
  FUNDS_DEPOSITED: "FUNDS_DEPOSITED",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  PAYMENT_ERROR: "PAYMENT_ERROR",
  FUNDS_RECEIVED: "FUNDS_RECEIVED",
  PENDING_CONFIRMATION: "PENDING_CONFIRMATION",
  INITIATED: "INITIATED",
  DELIVERED: "DELIVERED",
  FUNDS_RELEASED: "FUNDS_RELEASED",
  CANCELED: "CANCELED",
  REFUNDED: "REFUNDED",
  DECLINED: "DECLINED",
  DISPUTED: "DISPUTED",
  ABANDONED: "ABANDONED",
  LEGAL: "LEGAL",
  ADMIN_SUSPENDED: "ADMIN_SUSPENDED",
  ADMIN_CANCELED: "ADMIN_CANCELED",
  ADMIN_REFUNDED: "ADMIN_REFUNDED",
  DISPUTED_EXTENDED: "DISPUTED_EXTENDED",
  DISPUTED_RENEGOTIATE: "DISPUTED_RENEGOTIATE",
} as const;

const WORKER_ID =
  process.env.TRADESAFE_WORKER_ID || `tradesafe-worker-${process.pid}`;
const BATCH_SIZE = Number(process.env.TRADESAFE_WORKER_BATCH_SIZE || 5);
const SLEEP_MS = Number(process.env.TRADESAFE_WORKER_SLEEP_MS || 5000);
const RETRY_BACKOFF_MS = Number(
  process.env.TRADESAFE_WORKER_RETRY_BACKOFF_MS || 10 * 60 * 1000,
);
const ESCROW_AUTO_ACCEPT_MS = 24 * 60 * 60 * 1000;
const ESCROW_AUTO_CANCEL_MS = 24 * 60 * 60 * 1000;
const ESCROW_ARBITRATION_TIMEOUT_MS = 48 * 60 * 60 * 1000;

const RETRYABLE_STATES: Set<string> = new Set([
  TRADE_SAFE_ALLOCATION_STATES.CREATED,
  TRADE_SAFE_ALLOCATION_STATES.INVITATION_SENT,
  TRADE_SAFE_ALLOCATION_STATES.NEGOTIATION,
  TRADE_SAFE_ALLOCATION_STATES.ACCEPTED,
  TRADE_SAFE_ALLOCATION_STATES.PAYMENT_PENDING,
  TRADE_SAFE_ALLOCATION_STATES.FUNDS_DEPOSITED,
  TRADE_SAFE_ALLOCATION_STATES.PAYMENT_FAILED,
  TRADE_SAFE_ALLOCATION_STATES.PAYMENT_ERROR,
  TRADE_SAFE_ALLOCATION_STATES.FUNDS_RECEIVED,
  TRADE_SAFE_ALLOCATION_STATES.INITIATED,
  TRADE_SAFE_ALLOCATION_STATES.DELIVERED,
]);

const LOCAL_PROTECTED_ALLOCATION_STATES: Set<string> = new Set([
  TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED,
  TRADE_SAFE_ALLOCATION_STATES.PENDING_CONFIRMATION,
  TRADE_SAFE_ALLOCATION_STATES.DISPUTED,
  TRADE_SAFE_ALLOCATION_STATES.CANCELED,
  TRADE_SAFE_ALLOCATION_STATES.REFUNDED,
  TRADE_SAFE_ALLOCATION_STATES.DECLINED,
  TRADE_SAFE_ALLOCATION_STATES.ABANDONED,
  TRADE_SAFE_ALLOCATION_STATES.LEGAL,
  TRADE_SAFE_ALLOCATION_STATES.ADMIN_CANCELED,
  TRADE_SAFE_ALLOCATION_STATES.ADMIN_REFUNDED,
]);

const LOCAL_PROTECTED_ESCROW_STATUSES: Set<string> = new Set([
  "DISPUTED",
  "AWAITING_SELLER_CANCEL",
  "FUNDS_FROZEN_FOR_DISPUTE",
  "ARBITRATION",
  "ARBITRATION_PENDING",
  "ARBITRATION_ESCALATED",
  "CANCELLED",
  "COMPLETED",
]);

function shouldSkipPollStateSync(input: {
  localAllocationState: string;
  localEscrowStatus?: string;
  remoteState: string;
}) {
  // Keep local negative lifecycle authoritative; poll should not downgrade
  // DISPUTED/PENDING_CONFIRMATION/CANCELLED style states back to INITIATED.
  const localProtected =
    LOCAL_PROTECTED_ALLOCATION_STATES.has(input.localAllocationState) ||
    (input.localEscrowStatus
      ? LOCAL_PROTECTED_ESCROW_STATUSES.has(input.localEscrowStatus)
      : false);

  if (!localProtected) {
    return false;
  }

  // Allow hard terminal remote outcomes to pass through.
  const remoteTerminal: Set<string> = new Set([
    TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED,
    TRADE_SAFE_ALLOCATION_STATES.CANCELED,
    TRADE_SAFE_ALLOCATION_STATES.REFUNDED,
    TRADE_SAFE_ALLOCATION_STATES.DECLINED,
    TRADE_SAFE_ALLOCATION_STATES.ADMIN_CANCELED,
    TRADE_SAFE_ALLOCATION_STATES.ADMIN_REFUNDED,
    TRADE_SAFE_ALLOCATION_STATES.ABANDONED,
    TRADE_SAFE_ALLOCATION_STATES.LEGAL,
  ]);

  return !remoteTerminal.has(input.remoteState);
}

type WorkerDeps = {
  db: typeof import("@/src/db").db;
  escrowTransactions: typeof import("@/src/db/schema").escrow_transactions;
  tradesafeEventLogs: typeof import("@/src/db/schema").tradesafe_event_logs;
  serviceMilestoneAllocations: typeof import("@/src/db/schema").service_milestone_allocations;
  tradesafeReconciliationJobs: typeof import("@/src/db/schema").tradesafe_reconciliation_jobs;
  reconciliationJobRepository: typeof import("@/src/domains/tradesafe/repositories/job-repo").reconciliationJobRepository;
  getTransaction: typeof import("@/src/graphql/queries/get-transaction").getTransaction;
  processTradeSafeEvent: typeof import("@/src/lib/tradesafe-events").processTradeSafeEvent;
};

type ReconciliationJob =
  import("@/src/domains/tradesafe/repositories/job-repo").ReconciliationJob;
type TradeSafeTransactionResponse = {
  transaction?: {
    id?: string;
    state?: string;
    allocations?: Array<{
      id?: string;
      state?: string;
    }>;
  };
};

async function loadWorkerDeps(): Promise<WorkerDeps> {
  const [
    dbModule,
    schemaModule,
    jobRepoModule,
    transactionModule,
    eventsModule,
  ] = await Promise.all([
    import("@/src/db"),
    import("@/src/db/schema"),
    import("@/src/domains/tradesafe/repositories/job-repo"),
    import("@/src/graphql/queries/get-transaction"),
    import("@/src/lib/tradesafe-events"),
  ]);

  return {
    db: dbModule.db,
    escrowTransactions: schemaModule.escrow_transactions,
    tradesafeEventLogs: schemaModule.tradesafe_event_logs,
    serviceMilestoneAllocations: schemaModule.service_milestone_allocations,
    tradesafeReconciliationJobs: schemaModule.tradesafe_reconciliation_jobs,
    reconciliationJobRepository: jobRepoModule.reconciliationJobRepository,
    getTransaction: transactionModule.getTransaction,
    processTradeSafeEvent: eventsModule.processTradeSafeEvent,
  };
}

async function workerLoop(deps: WorkerDeps) {
  console.log("[Worker] Started");

  while (true) {
    try {
      const jobs = await deps.reconciliationJobRepository.claimDueJobs({
        workerId: WORKER_ID,
        batchSize: BATCH_SIZE,
      });

      if (jobs.length > 0) {
        console.log(`[Worker] Processing ${jobs.length} jobs`);

        for (const job of jobs) {
          await processJob(deps, job);
        }
      }

      // Runs every tick regardless of whether any reconciliation job was
      // due — this is the only trigger for the 3-strike arbitration freeze,
      // the 48h stale-arbitration admin alert, and the AWAITING_SELLER_CANCEL
      // 24h auto-cancel, none of which have a separately-scheduled job as a
      // backup. Previously this was skipped whenever claimDueJobs() returned
      // zero jobs, which is the normal quiet-system state.
      await processEscrowTimeouts(deps);
    } catch (error) {
      console.error("[Worker] Loop error:", error);
    }

    await sleep(SLEEP_MS);
  }
}

async function processJob(deps: WorkerDeps, job: ReconciliationJob) {
  try {
    // Route by job_type when present so specialized handlers run instead
    const jobType = (job as any).job_type || "poll_state_sync";

    if (jobType === "auto_accept_delivery") {
      await handleAutoAcceptDelivery(deps, job);
      return;
    }

    if (jobType === "auto_cancel_disputed") {
      await handleAutoCancelDisputed(deps, job);
      return;
    }

    if (jobType === "retry_auto_start") {
      await handleRetryAutoStart(deps, job);
      return;
    }

    // default: continue to poll/state-sync logic
    const localAllocation =
      await deps.db.query.service_milestone_allocations.findFirst({
        where: eq(deps.serviceMilestoneAllocations.id, job.allocation_id),
      });

    if (!localAllocation) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "failed",
        error: `Local allocation not found: ${job.allocation_id}`,
        incrementAttempts: true,
      });
      return;
    }

    const localEscrow = await deps.db.query.escrow_transactions.findFirst({
      where: eq(
        deps.escrowTransactions.tradesafe_allocation_id,
        job.tradesafe_allocation_id,
      ),
    });

    if (
      localAllocation.state === TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED ||
      localEscrow?.status === "COMPLETED"
    ) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "completed",
        result: {
          state: TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED,
          transactionId: job.transaction_id,
          note: "Local escrow already completed",
        },
      });
      return;
    }

    const transactionId =
      localAllocation.tradesafe_transaction_id || job.transaction_id;

    if (!transactionId) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "failed",
        error: `Missing transaction_id for allocation ${job.allocation_id}`,
        incrementAttempts: true,
      });
      return;
    }

    const transactionResponse = (await deps.getTransaction({
      id: transactionId,
    })) as TradeSafeTransactionResponse;

    const transaction = transactionResponse.transaction;
    const remoteAllocation =
      transaction?.allocations?.find(
        (allocation) => allocation.id === job.tradesafe_allocation_id,
      ) || transaction?.allocations?.[0];

    if (!transaction || !remoteAllocation || !remoteAllocation.state) {
      await postponeJob(deps, job, "Remote allocation/state not found");
      return;
    }

    const remoteState = remoteAllocation.state.trim().toUpperCase();
    const now = new Date().toISOString();
    const eventType = `allocation.${remoteState}`;

    if (
      shouldSkipPollStateSync({
        localAllocationState: localAllocation.state || "",
        localEscrowStatus: localEscrow?.status,
        remoteState,
      })
    ) {
      console.log(
        `[Worker] Job ${job.id} skip poll-sync local=${localAllocation.state} escrow=${localEscrow?.status || "n/a"} remote=${remoteState}`,
      );
    } else {
      await deps.processTradeSafeEvent({
        source: "poll",
        payload: {
          id: `worker:${job.id}:${job.tradesafe_allocation_id}:${remoteState}:${Date.now()}`,
          type: eventType,
          transaction: {
            id: transaction.id || transactionId,
          },
          allocation: {
            id:
              remoteAllocation.id ||
              job.tradesafe_allocation_id ||
              transactionId,
            state: remoteState,
          },
          polledAt: now,
        } as Record<string, unknown>,
      });
    }

    console.log(`[Worker] Job ${job.id} → remote state=${remoteState}`);

    if (remoteState === TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "completed",
        result: {
          state: remoteState,
          transactionId: transaction.id || transactionId,
        },
      });
      return;
    }

    if (RETRYABLE_STATES.has(remoteState)) {
      await postponeJob(
        deps,
        job,
        `Allocation still not released: ${remoteState}`,
      );
      return;
    }

    await deps.reconciliationJobRepository.updateJob({
      jobId: job.id,
      status: "completed",
      result: {
        state: remoteState,
        note: "Terminal non-retryable state reached",
        transactionId: transaction.id || transactionId,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (job.attempts + 1 >= job.max_attempts) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "failed",
        error: message,
        incrementAttempts: true,
      });
      return;
    }

    await postponeJob(deps, job, message);
  }
}

async function handleAutoAcceptDelivery(
  deps: WorkerDeps,
  job: ReconciliationJob,
) {
  try {
    const now = new Date();

    const localAllocation =
      await deps.db.query.service_milestone_allocations.findFirst({
        where: eq(deps.serviceMilestoneAllocations.id, job.allocation_id),
      });

    if (!localAllocation) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "failed",
        error: `Allocation not found for auto-accept: ${job.allocation_id}`,
        incrementAttempts: true,
      });
      return;
    }

    if (localAllocation.state !== TRADE_SAFE_ALLOCATION_STATES.PENDING_CONFIRMATION) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "completed",
        result: {
          note: `Skip auto-accept; allocation state is ${localAllocation.state}`,
        },
      });
      return;
    }

    // Call remote accept
    await allocationAcceptDelivery({ id: job.tradesafe_allocation_id });

    // Update local allocation state and escrow row
    try {
      await updateTradeSafeAllocationState({
        milestoneId: localAllocation.milestone_id,
        allocationId: localAllocation.id,
        state: TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED,
        releasedAt: now.toISOString(),
        lastSyncedAt: now.toISOString(),
      });

      await deps.db
        .update(deps.escrowTransactions)
        .set({
          status: "COMPLETED",
          completed_at: now.toISOString(),
          updated_at: now.toISOString(),
          last_action_at: now.toISOString(),
        })
        .where(
          eq(
            deps.escrowTransactions.tradesafe_allocation_id,
            job.tradesafe_allocation_id,
          ),
        );
    } catch (err) {
      console.error(
        "[Worker] Failed to update local state after auto-accept",
        err,
      );
    }

    await deps.reconciliationJobRepository.updateJob({
      jobId: job.id,
      status: "completed",
      result: { state: TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED },
    });
  } catch (error) {
    console.error("[Worker] auto-accept error:", error);
    await postponeJob(deps, job, String(error));
  }
}

async function handleAutoCancelDisputed(
  deps: WorkerDeps,
  job: ReconciliationJob,
) {
  try {
    const localAllocation = await deps.db.query.service_milestone_allocations.findFirst({
      where: eq(
        deps.serviceMilestoneAllocations.tradesafe_allocation_id,
        job.tradesafe_allocation_id,
      ),
    });

    if (!localAllocation) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "failed",
        error: `Allocation not found for auto-cancel: ${job.tradesafe_allocation_id}`,
        incrementAttempts: true,
      });
      return;
    }

    if (localAllocation.state !== TRADE_SAFE_ALLOCATION_STATES.DISPUTED) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "completed",
        result: {
          note: `Skip auto-cancel; allocation state is ${localAllocation.state}`,
        },
      });
      return;
    }

    const escrowRow = await deps.db.query.escrow_transactions.findFirst({
      where: eq(
        deps.escrowTransactions.tradesafe_allocation_id,
        job.tradesafe_allocation_id,
      ),
    });

    if (!escrowRow) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "failed",
        error: `Escrow row not found for auto-cancel: ${job.tradesafe_allocation_id}`,
        incrementAttempts: true,
      });
      return;
    }

    // If dispute_count >= 3, escalation should have handled it already
    if (escrowRow.dispute_count >= 3) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "completed",
        result: { note: "Escrow already escalated to arbitration" },
      });
      return;
    }

    if (escrowRow.status !== "DISPUTED") {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "completed",
        result: {
          note: `Skip auto-cancel; escrow state is ${escrowRow.status}`,
        },
      });
      return;
    }

    // Call cancel transaction on TradeSafe
    await cancelTransaction({
      id: job.transaction_id,
      comment: "Auto-cancel after seller no response",
    });

    const now = new Date().toISOString();
    await deps.db
      .update(deps.escrowTransactions)
      .set({
        status: "CANCELLED",
        cancelled_at: now,
        updated_at: now,
        last_action_at: now,
      })
      .where(eq(deps.escrowTransactions.id, escrowRow.id));

    if (localAllocation && localAllocation.milestone_id) {
      await updateTradeSafeAllocationState({
        milestoneId: localAllocation.milestone_id,
        allocationId: localAllocation.id,
        state: TRADE_SAFE_ALLOCATION_STATES.REFUNDED,
        cancelledAt: now,
        lastSyncedAt: now,
      });
    }

    await deps.reconciliationJobRepository.updateJob({
      jobId: job.id,
      status: "completed",
      result: { state: "CANCELLED" },
    });
  } catch (error) {
    console.error("[Worker] auto-cancel error:", error);
    await postponeJob(deps, job, String(error));
  }
}

async function handleRetryAutoStart(deps: WorkerDeps, job: ReconciliationJob) {
  try {
    // update local allocation if present
    const localAllocation =
      await deps.db.query.service_milestone_allocations.findFirst({
        where: eq(deps.serviceMilestoneAllocations.id, job.allocation_id),
      });

    if (
      localAllocation &&
      (LOCAL_PROTECTED_ALLOCATION_STATES.has(String(localAllocation.state || "")) ||
        isTerminalTradeSafeAllocationState(String(localAllocation.state || "")))
    ) {
      await deps.reconciliationJobRepository.updateJob({
        jobId: job.id,
        status: "completed",
        result: {
          note: `retry_auto_start skipped due to local protected state: ${localAllocation.state}`,
        },
      });
      return;
    }

    // Attempt to start delivery for the remote allocation id
    await allocationStartDelivery({
      allocationId: job.tradesafe_allocation_id,
    });

    const now = new Date().toISOString();
    if (localAllocation && localAllocation.milestone_id) {
      await updateTradeSafeAllocationState({
        milestoneId: localAllocation.milestone_id,
        allocationId: localAllocation.id,
        state: TRADE_SAFE_ALLOCATION_STATES.INITIATED,
        startedAt: now,
        lastSyncedAt: now,
      });
    }

    await deps.reconciliationJobRepository.updateJob({
      jobId: job.id,
      status: "completed",
      result: { note: "retry_auto_start succeeded" },
    });
  } catch (error) {
    console.error("[Worker] retry_auto_start error:", error);
    await postponeJob(deps, job, String(error));
  }
}

async function processEscrowTimeouts(deps: WorkerDeps) {
  const now = new Date();
  const escrowRows = await deps.db.query.escrow_transactions.findMany({
    where: inArray(deps.escrowTransactions.status, [
      "PENDING_CONFIRMATION",
      "DISPUTED",
      "AWAITING_SELLER_CANCEL",
      "FUNDS_FROZEN_FOR_DISPUTE",
      "ARBITRATION", // legacy
    ]),
  });

  for (const row of escrowRows) {
    try {
      await processEscrowRow(deps, row, now);
    } catch (error) {
      console.error(`[Worker] Escrow transaction ${row.id} error:`, error);
    }
  }
}

async function processEscrowRow(
  deps: WorkerDeps,
  row: typeof import("@/src/db/schema").escrow_transactions.$inferSelect,
  now: Date,
) {
  const localAllocation = await deps.db.query.service_milestone_allocations.findFirst(
    {
      where: eq(
        deps.serviceMilestoneAllocations.tradesafe_allocation_id,
        row.tradesafe_allocation_id,
      ),
    },
  );

  if (
    localAllocation &&
    isTerminalTradeSafeAllocationState(String(localAllocation.state || ""))
  ) {
    return;
  }

  const status = row.status;

  if (status === "DISPUTED") {
    const lastActionAtMs = new Date(row.last_action_at).getTime();
    const disputeExpired =
      !Number.isNaN(lastActionAtMs) &&
      now.getTime() - lastActionAtMs >= ESCROW_AUTO_CANCEL_MS;

    if (row.dispute_count >= 3) {
      // Third dispute freezes funds for INTERNAL Survex arbitration only.
      // No TradeSafe mutation is called here: the real allocationDisputeDelivery
      // runs only when an admin escalates an unresolved internal case to
      // TradeSafe (see docs/service-dispute-arbitration-lifecycle.md).
      await deps.db
        .update(deps.escrowTransactions)
        .set({
          status:
            escrowTransactionsModule.ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE,
          arbitration_at: row.arbitration_at ?? now.toISOString(),
          updated_at: now.toISOString(),
          last_action_at: now.toISOString(),
        })
        .where(eq(deps.escrowTransactions.id, row.id));

      if (localAllocation) {
        await updateTradeSafeAllocationState({
          milestoneId: localAllocation.milestone_id,
          allocationId: localAllocation.id,
          state: TRADE_SAFE_ALLOCATION_STATES.DISPUTED,
          lastSyncedAt: now.toISOString(),
        });

        // Mirror the metadata flag that the manual "Escalate to Survex
        // Arbitration" button sets (escalateToArbitration in
        // src/lib/escrow-transactions.ts), so the UI can detect escalation
        // even though the TradeSafe-mirrored allocation state stays DISPUTED
        // here — no real TradeSafe mutation happens on this automatic path.
        await deps.db
          .update(deps.serviceMilestoneAllocations)
          .set({
            metadata: {
              ...(localAllocation.metadata || {}),
              arbitrationRequired: true,
              arbitrationEscalatedAt: now.toISOString(),
              arbitrationEscalatedBy: "system",
            },
            updated_at: now.toISOString(),
          })
          .where(eq(deps.serviceMilestoneAllocations.id, localAllocation.id));
      }

      await deps.db.insert(deps.tradesafeEventLogs).values({
        event_id: `escrow:arbitration-required:${row.id}:${Date.now()}`,
        event_type: "escrow.arbitration.required",
        source: "worker",
        payload: {
          transactionId: row.id,
          tradeSafeTransactionId: row.tradesafe_transaction_id,
          allocationId: row.tradesafe_allocation_id,
          disputeCount: row.dispute_count,
        },
        processing_status: "pending",
        error: "",
      });

      await notifyArbitrationOpened(row.id);

      console.log(`[Worker] Escrow ${row.id} escalated to arbitration freeze`);
      return;
    }

    if (disputeExpired) {
      await cancelTransaction({
        id: row.tradesafe_transaction_id,
        comment:
          "Auto-cancel/refund after seller missed dispute response window",
      });

      await deps.db
        .update(deps.escrowTransactions)
        .set({
          status: "CANCELLED",
          cancelled_at: now.toISOString(),
          updated_at: now.toISOString(),
          last_action_at: now.toISOString(),
        })
        .where(eq(deps.escrowTransactions.id, row.id));

      if (localAllocation) {
        await updateTradeSafeAllocationState({
          milestoneId: localAllocation.milestone_id,
          allocationId: localAllocation.id,
          state: TRADE_SAFE_ALLOCATION_STATES.REFUNDED,
          cancelledAt: now.toISOString(),
          lastSyncedAt: now.toISOString(),
        });
      }

      if (row.transaction_kind === "product" && row.order_id) {
        try {
          const { orders: ordersTable } = await import("@/src/db/schema");
          await deps.db
            .update(ordersTable)
            .set({ status: "cancelled", updated_at: now.toISOString() })
            .where(eq(ordersTable.id, row.order_id));
        } catch (err) {
          console.error(`[Worker] Failed to cancel order for escrow ${row.id}`, err);
        }
      }

      console.log(
        `[Worker] Escrow ${row.id} auto-cancelled after dispute timeout`,
      );
      return;
    }
  }

  if (
    status === "PENDING_CONFIRMATION" &&
    row.delivery_confirmed_at &&
    now.getTime() - new Date(row.delivery_confirmed_at).getTime() >=
      ESCROW_AUTO_ACCEPT_MS
  ) {
    await allocationAcceptDelivery({ id: row.tradesafe_allocation_id });

    // Update local allocation state immediately so UI and ordering reflect release
    try {
      const localAllocation =
        await deps.db.query.service_milestone_allocations.findFirst({
          where: eq(
            deps.serviceMilestoneAllocations.tradesafe_allocation_id,
            row.tradesafe_allocation_id,
          ),
        });

      if (localAllocation) {
        await updateTradeSafeAllocationState({
          milestoneId: localAllocation.milestone_id,
          allocationId: localAllocation.id,
          state: TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED,
          releasedAt: now.toISOString(),
          lastSyncedAt: now.toISOString(),
        });
      }
    } catch (err) {
      console.error(
        `[Worker] Failed to update local allocation state after auto-accept for escrow ${row.id}`,
        err,
      );
    }

    await deps.db
      .update(deps.escrowTransactions)
      .set({
        status: "COMPLETED",
        completed_at: now.toISOString(),
        updated_at: now.toISOString(),
        last_action_at: now.toISOString(),
      })
      .where(eq(deps.escrowTransactions.id, row.id));

    // Sync order status for product transactions
    if (row.transaction_kind === "product" && row.order_id) {
      try {
        const { orders: ordersTable } = await import("@/src/db/schema");
        await deps.db
          .update(ordersTable)
          .set({
            status: "completed",
            completed_at: now.toISOString(),
            updated_at: now.toISOString(),
          })
          .where(eq(ordersTable.id, row.order_id));
      } catch (err) {
        console.error(`[Worker] Failed to update order status for escrow ${row.id}`, err);
      }
    }

    console.log(`[Worker] Escrow ${row.id} auto-accepted after 24h`);
    return;
  }

  if (
    status === "AWAITING_SELLER_CANCEL" &&
    row.cancellation_requested_at &&
    now.getTime() - new Date(row.cancellation_requested_at).getTime() >=
      ESCROW_AUTO_CANCEL_MS
  ) {
    await cancelTransaction({
      id: row.tradesafe_transaction_id,
      comment: "Auto-cancel after seller no response",
    });

    await deps.db
      .update(deps.escrowTransactions)
      .set({
        status: "CANCELLED",
        cancelled_at: now.toISOString(),
        updated_at: now.toISOString(),
        last_action_at: now.toISOString(),
      })
      .where(eq(deps.escrowTransactions.id, row.id));

    if (row.transaction_kind === "product" && row.order_id) {
      try {
        const { orders: ordersTable } = await import("@/src/db/schema");
        await deps.db
          .update(ordersTable)
          .set({ status: "cancelled", updated_at: now.toISOString() })
          .where(eq(ordersTable.id, row.order_id));
      } catch (err) {
        console.error(`[Worker] Failed to cancel order for escrow ${row.id}`, err);
      }
    }

    console.log(`[Worker] Escrow ${row.id} auto-cancelled after 24h`);
    return;
  }

  // Fire an admin-review alert when a case sits in INTERNAL Survex arbitration
  // (funds frozen) unattended for 48h. Once escalated to TradeSafe, TradeSafe
  // owns the outcome and no admin alert is needed.
  if (
    (status === "FUNDS_FROZEN_FOR_DISPUTE" || status === "ARBITRATION") &&
    row.arbitration_at &&
    now.getTime() - new Date(row.arbitration_at).getTime() >=
      ESCROW_ARBITRATION_TIMEOUT_MS
  ) {
    // Dedupe: emit the admin-review alert only once per transaction. event_id
    // is not unique in the table, so guard with an explicit existence check.
    const stableEventId = `escrow:arbitration-timeout:${row.id}`;
    const existingAlert = await deps.db.query.tradesafe_event_logs.findFirst({
      where: eq(deps.tradesafeEventLogs.event_id, stableEventId),
    });

    if (existingAlert) {
      return;
    }

    console.warn(`[Worker] Escrow ${row.id} requires admin arbitration review`);

    await deps.db.insert(deps.tradesafeEventLogs).values({
      event_id: stableEventId,
      event_type: "escrow.arbitration.timeout",
      source: "worker",
      payload: {
        transactionId: row.id,
        tradesafeTransactionId: row.tradesafe_transaction_id,
        allocationId: row.tradesafe_allocation_id,
      },
      processing_status: "pending",
      error: "",
    });
  }
}

async function postponeJob(
  deps: WorkerDeps,
  job: ReconciliationJob,
  reason: string,
) {
  const now = new Date();
  const nextRunAt = new Date(now.getTime() + RETRY_BACKOFF_MS).toISOString();

  await deps.db
    .update(deps.tradesafeReconciliationJobs)
    .set({
      status: "pending",
      run_at: nextRunAt,
      attempts: job.attempts + 1,
      last_error: reason,
      locked_at: null,
      locked_by: null,
      updated_at: now.toISOString(),
    })
    .where(eq(deps.tradesafeReconciliationJobs.id, job.id));

  console.log(`[Worker] Job ${job.id} deferred until ${nextRunAt} (${reason})`);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const deps = await loadWorkerDeps();
  await workerLoop(deps);
}

main().catch((error) => {
  console.error("[Worker] Fatal error:", error);
  process.exit(1);
});
