import { db } from "@/src/db";
import {
  service_milestone_allocations,
  service_milestones,
} from "@/src/db/schema";
import { asc, eq } from "drizzle-orm";
import {
  isTerminalTradeSafeAllocationState,
  type TradeSafeAllocationState,
} from "@/src/lib/milestone-state";

export async function getOrderedMilestoneAllocations(quoteId: string) {
  return db.query.service_milestone_allocations.findMany({
    where: eq(service_milestone_allocations.quote_id, quoteId),
    orderBy: [asc(service_milestone_allocations.sequence_number)],
  });
}

export async function updateTradeSafeAllocationState(input: {
  milestoneId: string;
  allocationId: string;
  state: TradeSafeAllocationState;
  startedAt?: string | null;
  completedAt?: string | null;
  releasedAt?: string | null;
  cancelledAt?: string | null;
  lastSyncedAt?: string | null;
}) {
  const now = new Date().toISOString();

  const currentAllocation = await db.query.service_milestone_allocations.findFirst(
    {
      where: eq(service_milestone_allocations.id, input.allocationId),
    },
  );

  if (
    currentAllocation &&
    isTerminalTradeSafeAllocationState(currentAllocation.state) &&
    currentAllocation.state !== input.state
  ) {
    return;
  }

  const allocationUpdate: {
    state: TradeSafeAllocationState;
    updated_at: string;
    started_at?: string;
    completed_at?: string;
    released_at?: string;
    cancelled_at?: string;
    last_synced_at?: string;
  } = {
    state: input.state,
    updated_at: now,
  };

  if (input.startedAt) {
    allocationUpdate.started_at = input.startedAt;
  }

  if (input.completedAt) {
    allocationUpdate.completed_at = input.completedAt;
  }

  if (input.releasedAt) {
    allocationUpdate.released_at = input.releasedAt;
  }

  if (input.cancelledAt) {
    allocationUpdate.cancelled_at = input.cancelledAt;
  }

  if (input.lastSyncedAt) {
    allocationUpdate.last_synced_at = input.lastSyncedAt;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(service_milestones)
      .set({
        status: input.state,
        completed_at: input.completedAt ?? undefined,
        updated_at: now,
      })
      .where(eq(service_milestones.id, input.milestoneId));

    await tx
      .update(service_milestone_allocations)
      .set(allocationUpdate)
      .where(eq(service_milestone_allocations.id, input.allocationId));
  });
}
