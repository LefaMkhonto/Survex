import { and, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/src/db";
import {
  quotes,
  service_milestone_allocations,
  service_milestones,
} from "@/src/db/schema";
import { TRADE_SAFE_ALLOCATION_STATES } from "@/src/lib/milestone-state";

export async function cascadeQuoteCancellation(input: {
  quoteId: string;
  startingSequence: number;
  cancelledAt?: string;
}) {
  const now = input.cancelledAt ?? new Date().toISOString();

  await db.transaction(async (tx) => {
    await tx
      .update(quotes)
      .set({
        status: "TERMINATED",
        updated_at: now,
      })
      .where(eq(quotes.id, input.quoteId));
    // Find allocations that should be cancelled (by sequence_number)
    const affected = await tx.query.service_milestone_allocations.findMany({
      where: and(
        eq(service_milestone_allocations.quote_id, input.quoteId),
        gte(
          service_milestone_allocations.sequence_number,
          input.startingSequence,
        ),
      ),
    });

    const milestoneIds = affected.map((a) => a.milestone_id).filter(Boolean);

    if (milestoneIds.length > 0) {
      await tx
        .update(service_milestone_allocations)
        .set({
          state: TRADE_SAFE_ALLOCATION_STATES.CANCELED,
          cancelled_at: now,
          updated_at: now,
          last_synced_at: now,
        })
        .where(
          and(
            eq(service_milestone_allocations.quote_id, input.quoteId),
            gte(
              service_milestone_allocations.sequence_number,
              input.startingSequence,
            ),
          ),
        );

      await tx
        .update(service_milestones)
        .set({
          status: TRADE_SAFE_ALLOCATION_STATES.CANCELED,
          updated_at: now,
        })
        .where(inArray(service_milestones.id, milestoneIds));
    }
  });

  return { cancelledAt: now };
}
