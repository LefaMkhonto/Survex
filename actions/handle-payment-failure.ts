"use server";

import { db } from "@/src/db";
import {
  orders,
  quotes,
  escrow_transactions,
  service_milestone_allocations,
  service_milestones,
  service_transactions,
  tradesafe_reconciliation_jobs,
} from "@/src/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { transactionDelete } from "@/src/graphql/mutations/delete-transaction";

export async function handlePaymentFailureByTransactionId(
  transactionId: string,
) {
  if (!transactionId) {
    return { error: "Missing transactionId" };
  }

  try {
    const now = new Date().toISOString();

    await transactionDelete({ id: transactionId });

    const milestoneJob = await db.query.tradesafe_reconciliation_jobs.findFirst(
      {
        where: eq(tradesafe_reconciliation_jobs.transaction_id, transactionId),
      },
    );

    if (milestoneJob) {
      const localAllocation =
        await db.query.service_milestone_allocations.findFirst({
          where: eq(
            service_milestone_allocations.id,
            milestoneJob.allocation_id,
          ),
        });

      await db.transaction(async (tx) => {
        if (localAllocation) {
          await tx
            .update(service_milestone_allocations)
            .set({
              state: "CREATED",
              tradesafe_transaction_id: "",
              tradesafe_allocation_id: "",
              started_at: null,
              completed_at: null,
              released_at: null,
              cancelled_at: null,
              updated_at: now,
              last_synced_at: now,
            })
            .where(eq(service_milestone_allocations.id, localAllocation.id));

          await tx
            .delete(escrow_transactions)
            .where(
              eq(
                escrow_transactions.milestone_id,
                localAllocation.milestone_id,
              ),
            );
        }

        await tx
          .delete(tradesafe_reconciliation_jobs)
          .where(eq(tradesafe_reconciliation_jobs.id, milestoneJob.id));
      });

      return { success: "Payment failure handled" };
    }

    // Product flow: cancel orders tied to failed/abandoned payment.
    await db
      .update(orders)
      .set({
        status: "cancelled",
        updated_at: now,
      })
      .where(
        and(
          eq(orders.tradesafe_transaction_token, transactionId),
          ne(orders.status, "cancelled"),
        ),
      );

    // Legacy service flow fallback (non-quote service transactions).
    await db
      .update(service_transactions)
      .set({
        status: "cancelled",
        updated_at: now,
      })
      .where(
        and(
          eq(service_transactions.tradesafe_transaction_token, transactionId),
          ne(service_transactions.status, "cancelled"),
        ),
      );

    const quote = await db.query.quotes.findFirst({
      where: eq(quotes.tradesafe_transaction_id, transactionId),
    });

    if (!quote) {
      return { success: "Payment failure handled" };
    }

    await db.transaction(async (tx) => {
      await tx
        .update(quotes)
        .set({
          status: "pending",
          accepted_at: null,
          tradesafe_transaction_id: "",
          tradesafe_checkout_link: "",
          updated_at: now,
        })
        .where(eq(quotes.id, quote.id));

      await tx
        .delete(escrow_transactions)
        .where(eq(escrow_transactions.quote_id, quote.id));

      await tx
        .delete(service_milestone_allocations)
        .where(eq(service_milestone_allocations.quote_id, quote.id));

      await tx
        .update(service_milestones)
        .set({
          status: "pending",
          completed_at: null,
          updated_at: now,
        })
        .where(eq(service_milestones.quote_id, quote.id));
    });

    return { success: "Payment failure handled" };
  } catch (error) {
    console.error("handlePaymentFailureByTransactionId error", error);
    return { error: "Failed to handle payment failure" };
  }
}
