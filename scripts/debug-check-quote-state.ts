import dotenv from "dotenv";
import { eq, asc } from "drizzle-orm";

dotenv.config({ path: ".env.local" });
dotenv.config();

async function run() {
  const [{ db }, schemaModule, transactionModule] = await Promise.all([
    import("../src/db"),
    import("../src/db/schema"),
    import("../src/graphql/queries/get-transaction"),
  ]);

  const { quotes, service_milestone_allocations } = schemaModule;
  const { getTransaction } = transactionModule;

  const quoteId = "2c7627f6-e0e2-44ec-b55d-31c8833faf91";

  const quoteRows = await db
    .select()
    .from(quotes)
    .where(eq(quotes.id, quoteId))
    .limit(1);

  const quote = quoteRows[0];
  if (!quote) {
    console.log(JSON.stringify({ error: "quote_not_found", quoteId }, null, 2));
    return;
  }

  const localAllocations = await db
    .select()
    .from(service_milestone_allocations)
    .where(eq(service_milestone_allocations.quote_id, quoteId))
    .orderBy(asc(service_milestone_allocations.sequence_number));

  const transactionId =
    (quote.tradesafe_transaction_id || "").trim() ||
    (localAllocations[0]?.tradesafe_transaction_id || "").trim();

  let remoteAllocations: Array<{ id?: string; state?: string }> = [];
  let remoteError: string | null = null;

  if (transactionId) {
    try {
      const remote = (await getTransaction({ id: transactionId })) as {
        transaction?: { allocations?: Array<{ id?: string; state?: string }> };
      };
      remoteAllocations = remote.transaction?.allocations || [];
    } catch (error) {
      remoteError = error instanceof Error ? error.message : String(error);
    }
  }

  const firstLocal = localAllocations[0];
  const firstRemote = firstLocal
    ? remoteAllocations.find(
        (allocation) =>
          (allocation.id || "") === (firstLocal.tradesafe_allocation_id || ""),
      ) || null
    : remoteAllocations[0] || null;

  console.log(
    JSON.stringify(
      {
        quoteId,
        quoteStatus: quote.status,
        quoteTransactionId: quote.tradesafe_transaction_id,
        resolvedTransactionId: transactionId,
        firstLocalAllocation: firstLocal
          ? {
              id: firstLocal.id,
              sequence: firstLocal.sequence_number,
              state: firstLocal.state,
              tradesafeAllocationId: firstLocal.tradesafe_allocation_id,
              started_at: firstLocal.started_at,
              completed_at: firstLocal.completed_at,
              released_at: firstLocal.released_at,
            }
          : null,
        firstRemoteAllocation: firstRemote,
        remoteError,
      },
      null,
      2,
    ),
  );
}

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
