import dotenv from "dotenv";
import { desc, eq } from "drizzle-orm";

dotenv.config({ path: ".env.local" });
dotenv.config();

type ArgMap = {
  allocationId?: string;
  execute: boolean;
  enqueueOnly: boolean;
  force: boolean;
};

function parseArgs(argv: string[]): ArgMap {
  const args: ArgMap = {
    execute: false,
    enqueueOnly: false,
    force: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];

    if ((token === "--allocation-id" || token === "-a") && argv[i + 1]) {
      args.allocationId = argv[i + 1];
      i++;
      continue;
    }

    if (token === "--execute") {
      args.execute = true;
      continue;
    }

    if (token === "--enqueue-only") {
      args.enqueueOnly = true;
      continue;
    }

    if (token === "--force") {
      args.force = true;
      continue;
    }
  }

  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const tradeSafeAllocationId = args.allocationId;

  if (!tradeSafeAllocationId) {
    throw new Error(
      "Missing --allocation-id. Example: npx tsx scripts/test-complete-delivery-enqueue.ts --allocation-id 32z2B1btS04l1kD95AeBr",
    );
  }

  const [{ db }, schemaModule, mutationModule, schedulerModule, queryModule] =
    await Promise.all([
      import("../src/db"),
      import("../src/db/schema"),
      import("../src/graphql/mutations/allocation-complete-delivery"),
      import("../src/domains/tradesafe/services/job-scheduler"),
      import("../src/graphql/queries/get-transaction"),
    ]);

  const { service_milestone_allocations, tradesafe_reconciliation_jobs } =
    schemaModule;
  const { allocationCompleteDelivery } = mutationModule;
  const { enqueueReconciliationJob } = schedulerModule;
  const { getTransaction } = queryModule;

  const localRows = await db
    .select()
    .from(service_milestone_allocations)
    .where(
      eq(
        service_milestone_allocations.tradesafe_allocation_id,
        tradeSafeAllocationId,
      ),
    )
    .limit(1);

  const localAllocation = localRows[0];

  if (!localAllocation) {
    throw new Error(
      `No local allocation row found for TradeSafe allocation id: ${tradeSafeAllocationId}`,
    );
  }

  const existingJobs = await db
    .select()
    .from(tradesafe_reconciliation_jobs)
    .where(eq(tradesafe_reconciliation_jobs.allocation_id, localAllocation.id))
    .orderBy(desc(tradesafe_reconciliation_jobs.created_at))
    .limit(5);

  let remoteAllocationState: string | null = null;
  let remoteLookupError: string | null = null;

  try {
    if (localAllocation.tradesafe_transaction_id) {
      const txResult = (await getTransaction({
        id: localAllocation.tradesafe_transaction_id,
      })) as {
        transaction?: {
          allocations?: Array<{ id?: string; state?: string }>;
        };
      };

      const remoteMatch = (txResult.transaction?.allocations || []).find(
        (a) => a.id === tradeSafeAllocationId,
      );

      remoteAllocationState = remoteMatch?.state || null;
    }
  } catch (error) {
    remoteLookupError = error instanceof Error ? error.message : String(error);
  }

  const dryRunSummary = {
    mode: args.execute
      ? "execute"
      : args.enqueueOnly
        ? "enqueue-only"
        : "dry-run",
    tradeSafeAllocationId,
    localAllocation: {
      id: localAllocation.id,
      quote_id: localAllocation.quote_id,
      milestone_id: localAllocation.milestone_id,
      local_state: localAllocation.state,
      tradesafe_transaction_id: localAllocation.tradesafe_transaction_id,
      tradesafe_allocation_id: localAllocation.tradesafe_allocation_id,
      completed_at: localAllocation.completed_at,
      released_at: localAllocation.released_at,
      cancelled_at: localAllocation.cancelled_at,
      last_synced_at: localAllocation.last_synced_at,
    },
    remote: {
      state: remoteAllocationState,
      lookupError: remoteLookupError,
    },
    existingJobsCount: existingJobs.length,
    existingJobs,
  };

  if (!args.execute && !args.enqueueOnly) {
    console.log(JSON.stringify(dryRunSummary, null, 2));
    console.log(
      "\nDry run only. If this allocation is appropriate, run again with --execute to call allocationCompleteDelivery + enqueueReconciliationJob, or --enqueue-only to only create a worker job.",
    );
    return;
  }

  const terminalStates = new Set([
    "DELIVERED",
    "FUNDS_RELEASED",
    "DECLINED",
    "CANCELED",
    "CANCELLED",
    "REFUNDED",
    "ADMIN_CANCELED",
    "ADMIN_REFUNDED",
    "ABANDONED",
  ]);

  const localState = (localAllocation.state || "").toUpperCase();

  if (terminalStates.has(localState) && !args.force) {
    throw new Error(
      `Refusing execute: local state is terminal (${localAllocation.state}). Re-run with --force only if you intentionally want to test against this record.`,
    );
  }

  let mutationResult: unknown = null;

  if (args.execute) {
    mutationResult = await allocationCompleteDelivery({
      allocationId: tradeSafeAllocationId,
    });
  }

  const enqueueResult = await enqueueReconciliationJob({
    allocationId: localAllocation.id,
  });

  const jobsAfter = await db
    .select()
    .from(tradesafe_reconciliation_jobs)
    .where(eq(tradesafe_reconciliation_jobs.allocation_id, localAllocation.id))
    .orderBy(desc(tradesafe_reconciliation_jobs.created_at))
    .limit(5);

  console.log(
    JSON.stringify(
      {
        ...dryRunSummary,
        action: args.execute
          ? "allocationCompleteDelivery + enqueueReconciliationJob executed"
          : "enqueueReconciliationJob executed (enqueue-only mode)",
        mutationResult,
        enqueueResult,
        jobsAfterCount: jobsAfter.length,
        jobsAfter,
      },
      null,
      2,
    ),
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
