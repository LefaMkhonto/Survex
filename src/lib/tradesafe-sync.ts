import { and, eq, inArray, lt, ne, or } from "drizzle-orm";
import { db } from "@/src/db";
import { service_milestone_allocations } from "@/src/db/schema";
import { getTransaction } from "@/src/graphql/queries/get-transaction";
import { TRADE_SAFE_ALLOCATION_STATES } from "@/src/lib/milestone-state";
import {
  mapTradeSafeStateToMilestoneState,
  processTradeSafeEvent,
} from "@/src/lib/tradesafe-events";

export type TradeSafeSyncResult = {
  scannedTransactions: number;
  processedEvents: number;
  errors: string[];
};

type SyncInput = {
  transactionIds?: string[];
};

export async function syncTradeSafeAllocationStates(
  input: SyncInput = {},
): Promise<TradeSafeSyncResult> {
  const transactionIds = Array.from(
    new Set(
      (input.transactionIds || [])
        .map((transactionId) => transactionId.trim())
        .filter(Boolean),
    ),
  );

  const refreshCutoff = new Date(
    Date.now() - 24 * 60 * 60 * 1000,
  ).toISOString();

  const baseWhere = and(
    or(
      eq(
        service_milestone_allocations.state,
        TRADE_SAFE_ALLOCATION_STATES.INITIATED,
      ),
      eq(
        service_milestone_allocations.state,
        TRADE_SAFE_ALLOCATION_STATES.DISPUTED,
      ),
      eq(
        service_milestone_allocations.state,
        TRADE_SAFE_ALLOCATION_STATES.DECLINED,
      ),
      lt(service_milestone_allocations.completed_at, refreshCutoff),
    ),
    ne(service_milestone_allocations.tradesafe_transaction_id, ""),
    ne(service_milestone_allocations.tradesafe_allocation_id, ""),
  );

  const whereClause =
    transactionIds.length > 0
      ? and(
          baseWhere,
          inArray(
            service_milestone_allocations.tradesafe_transaction_id,
            transactionIds,
          ),
        )
      : baseWhere;

  const allocations = await db.query.service_milestone_allocations.findMany({
    where: whereClause,
  });

  if (allocations.length === 0) {
    return {
      scannedTransactions: 0,
      processedEvents: 0,
      errors: [],
    };
  }

  const allocationsByTransaction = new Map<string, typeof allocations>();

  for (const allocation of allocations) {
    const transactionId = allocation.tradesafe_transaction_id || "";
    if (!transactionId) {
      continue;
    }

    if (!allocationsByTransaction.has(transactionId)) {
      allocationsByTransaction.set(transactionId, []);
    }

    allocationsByTransaction.get(transactionId)!.push(allocation);
  }

  const errors: string[] = [];
  let processedEvents = 0;

  for (const [transactionId, localAllocations] of allocationsByTransaction) {
    try {
      const transactionResponse = (await getTransaction({
        id: transactionId,
      })) as {
        transaction?: {
          allocations?: Array<{ id?: string; state?: string }>;
        };
      };

      const remoteAllocations =
        transactionResponse.transaction?.allocations || [];
      const localAllocationByRemoteId = new Map(
        localAllocations.map((allocation) => [
          allocation.tradesafe_allocation_id,
          allocation,
        ]),
      );

      for (const remoteAllocation of remoteAllocations) {
        const remoteId = remoteAllocation.id || "";
        if (!remoteId) {
          continue;
        }

        const localAllocation = localAllocationByRemoteId.get(remoteId);
        if (!localAllocation) {
          continue;
        }

        const mappedState = mapTradeSafeStateToMilestoneState(
          remoteAllocation.state,
        );

        if (!mappedState || mappedState === localAllocation.state) {
          continue;
        }

        await processTradeSafeEvent({
          source: "poll",
          payload: {
            id: `poll:${transactionId}:${remoteId}:${mappedState}`,
            type: `allocation.${mappedState}`,
            transaction: { id: transactionId },
            allocation: {
              id: remoteId,
              state: remoteAllocation.state || "",
            },
            polledAt: new Date().toISOString(),
          },
        });

        processedEvents += 1;
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Polling failed for transaction";
      errors.push(`${transactionId}: ${message}`);
    }
  }

  return {
    scannedTransactions: allocationsByTransaction.size,
    processedEvents,
    errors,
  };
}
