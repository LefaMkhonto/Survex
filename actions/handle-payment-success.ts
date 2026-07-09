"use server";

import { db } from "@/src/db";
import {
  businesses,
  orders,
  product_cart,
  quotes,
  service_conversations,
  service_transactions,
  service_milestone_allocations,
  escrow_transactions,
  tradesafe_reconciliation_jobs,
} from "@/src/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { allocationStartDelivery } from "@/src/graphql/mutations/allocation-start-delivery";
import { getTransaction } from "@/src/graphql/queries/get-transaction";
import {
  TRADE_SAFE_ALLOCATION_STATES,
  TradeSafeAllocationState,
} from "@/src/lib/milestone-state";
import { updateTradeSafeAllocationState } from "@/src/lib/milestone-state-server";
import { reconciliationJobRepository } from "@/src/domains/tradesafe/repositories/job-repo";
import { mapTradeSafeStateToMilestoneState } from "@/src/lib/tradesafe-events";
import {
  ESCROW_STATUSES,
  createEscrowTransaction,
} from "@/src/lib/escrow-transactions";
import { calculateTransactionFees } from "@/src/lib/fee-calculator";
import { roundToCents } from "@/src/lib/money";
import {
  sendProductOrderEmails,
  sendMilestonePaymentReceivedEmails,
} from "@/lib/email/send-email";
import { revalidatePath } from "next/cache";

function extractMutationState(response: unknown): TradeSafeAllocationState {
  const state = (response as any)?.allocationStartDelivery?.state as
    | TradeSafeAllocationState
    | undefined;

  if (!state) {
    throw new Error(
      "TradeSafe did not return a state for allocationStartDelivery",
    );
  }

  return state;
}

function isTradeSafeUnauthenticatedError(error: unknown): boolean {
  const raw =
    error instanceof Error
      ? `${error.message} ${error.stack || ""}`
      : String(error);

  return /unauthenticated/i.test(raw);
}

// States that confirm the buyer's funds have actually been captured by
// TradeSafe. An order/milestone must never be marked paid on the strength of a
// client redirect or a query param alone.
const FUNDED_TRADE_SAFE_STATES = new Set<TradeSafeAllocationState>([
  TRADE_SAFE_ALLOCATION_STATES.FUNDS_DEPOSITED,
  TRADE_SAFE_ALLOCATION_STATES.FUNDS_RECEIVED,
  TRADE_SAFE_ALLOCATION_STATES.INITIATED,
  TRADE_SAFE_ALLOCATION_STATES.DELIVERED,
  TRADE_SAFE_ALLOCATION_STATES.PENDING_CONFIRMATION,
  TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED,
]);

/**
 * Verify directly with TradeSafe that funds were deposited for this
 * transaction. `/api/payment/success` is callable without auth, so the
 * transactionId param cannot be trusted on its own — we must confirm against
 * TradeSafe before marking anything paid. Fails closed on any error.
 */
async function verifyTradeSafeFundsDeposited(
  transactionId: string,
): Promise<{ funded: boolean; observedStates: string }> {
  try {
    const txResult = (await getTransaction({ id: transactionId })) as {
      transaction?: {
        state?: string;
        allocations?: Array<{ state?: string }>;
      };
    };

    const transaction = txResult.transaction;
    if (!transaction) {
      return { funded: false, observedStates: "no_transaction" };
    }

    const rawStates: string[] = [];
    if (transaction.state) rawStates.push(transaction.state);
    for (const allocation of transaction.allocations ?? []) {
      if (allocation.state) rawStates.push(allocation.state);
    }

    const funded = rawStates.some((raw) => {
      const mapped = mapTradeSafeStateToMilestoneState(raw);
      return mapped ? FUNDED_TRADE_SAFE_STATES.has(mapped) : false;
    });

    return { funded, observedStates: rawStates.join(",") || "none" };
  } catch (error) {
    console.error("verifyTradeSafeFundsDeposited error", error);
    return { funded: false, observedStates: "verification_error" };
  }
}

export async function handlePaymentSuccessByTransactionId(
  transactionId: string,
) {
  if (!transactionId) {
    return { error: "Missing transactionId" };
  }

  try {
    const now = new Date().toISOString();

    // Legacy service flow fallback (non-quote service transactions).
    await db
      .update(service_transactions)
      .set({
        status: "completed",
        completed_at: now,
        updated_at: now,
      })
      .where(
        and(
          eq(service_transactions.tradesafe_transaction_token, transactionId),
          ne(service_transactions.status, "completed"),
        ),
      );

    const productOrders = await db.query.orders.findMany({
      where: and(
        eq(orders.tradesafe_transaction_token, transactionId),
        ne(orders.status, "funds_released"),
      ),
    });

    if (productOrders.length > 0) {
      // SECURITY: this endpoint is callable without auth, so we must not trust
      // the transactionId param. Confirm with TradeSafe that the funds were
      // actually deposited before marking any product order as paid.
      const verification = await verifyTradeSafeFundsDeposited(transactionId);
      if (!verification.funded) {
        console.warn(
          `Refusing to mark product order paid — TradeSafe funds not confirmed for ${transactionId} (states: ${verification.observedStates})`,
        );
        return {
          error:
            "Payment has not been confirmed by TradeSafe yet. The order will update automatically once payment is captured.",
        };
      }

      for (const order of productOrders) {
        if (!order.business_id || !order.profile_id) {
          return { error: "Product order is missing buyer or business data" };
        }

        const business = await db.query.businesses.findFirst({
          where: eq(businesses.id, order.business_id),
        });

        if (!business?.profiles_id) {
          return { error: "Business profile not found for product order" };
        }

        await createEscrowTransaction({
          transactionKind: "product",
          buyerId: order.profile_id,
          sellerId: business.profiles_id,
          businessId: order.business_id,
          orderId: order.id,
          tradesafeTransactionId: transactionId,
          tradesafeAllocationId: order.tradesafe_allocation_id || transactionId,
          status: ESCROW_STATUSES.INITIATED,
        });

        await db
          .update(orders)
          .set({
            status: "funds_received",
            updated_at: now,
          })
          .where(eq(orders.id, order.id));

        sendProductOrderEmails(order.id).catch(() => null);

        await db
          .delete(product_cart)
          .where(
            and(
              eq(product_cart.profile_id, order.profile_id),
              eq(product_cart.business_id, order.business_id),
            ),
          );
      }

      revalidatePath("/customer-dashboard");
      revalidatePath("/customer-dashboard/cart");
      revalidatePath(`/customer-dashboard/orders/${productOrders[0].id}`);

      return { success: "Payment captured and product order initiated" };
    }

    const job = await db.query.tradesafe_reconciliation_jobs.findFirst({
      where: eq(tradesafe_reconciliation_jobs.transaction_id, transactionId),
    });

    if (!job) {
      return { success: "Payment captured" };
    }

    const localAllocation =
      await db.query.service_milestone_allocations.findFirst({
        where: eq(service_milestone_allocations.id, job.allocation_id),
      });

    if (!localAllocation) {
      return { error: "Local allocation not found for payment success" };
    }

    // Calculate fees based on milestone amount
    const fees = calculateTransactionFees(Number(localAllocation.amount));

    const quote = await db.query.quotes.findFirst({
      where: eq(quotes.id, localAllocation.quote_id),
    });

    if (!quote) {
      return { error: "Quote not found for payment success" };
    }

    const conversation = await db.query.service_conversations.findFirst({
      where: eq(service_conversations.id, quote.conversation_id),
    });

    if (!conversation) {
      return { error: "Conversation not found for payment success" };
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, conversation.business_id),
    });

    if (!business?.profiles_id) {
      return { error: "Business profile not found for payment success" };
    }

    const txResult = (await getTransaction({ id: transactionId })) as {
      transaction?: {
        id?: string;
        allocations?: Array<{ id?: string; state?: string }>;
      };
    };

    const remoteAllocation = txResult.transaction?.allocations?.[0];
    const remoteAllocationId = remoteAllocation?.id || "";
    const remoteState =
      mapTradeSafeStateToMilestoneState(remoteAllocation?.state) ||
      TRADE_SAFE_ALLOCATION_STATES.PAYMENT_PENDING;

    if (!remoteAllocationId) {
      return { error: "TradeSafe allocation id missing after payment success" };
    }

    // Only email once, on the transition into a funded state — guards
    // against duplicate emails if this handler is invoked again for the
    // same transaction (e.g. the buyer refreshes the redirect page).
    const wasAlreadyFunded = FUNDED_TRADE_SAFE_STATES.has(
      localAllocation.state as TradeSafeAllocationState,
    );
    const isNewlyFunded =
      FUNDED_TRADE_SAFE_STATES.has(remoteState) && !wasAlreadyFunded;

    await db.transaction(async (tx) => {
      await tx
        .update(service_milestone_allocations)
        .set({
          tradesafe_transaction_id: transactionId,
          tradesafe_allocation_id: remoteAllocationId,
          state: remoteState,
          last_synced_at: now,
          updated_at: now,
          milestone_amount: roundToCents(fees.milestoneAmount).toFixed(2),
          tradesafe_fixed_fee: roundToCents(fees.tradeSafeFixedFee).toFixed(2),
          payment_processing_fee: roundToCents(
            fees.paymentProcessingFee,
          ).toFixed(2),
          vat_on_fees: roundToCents(fees.vatOnFees).toFixed(2),
          platform_fee: roundToCents(fees.platformFee).toFixed(2),
          total_payable: roundToCents(fees.totalPayable).toFixed(2),
        })
        .where(eq(service_milestone_allocations.id, localAllocation.id));

      const existingEscrow = await tx.query.escrow_transactions.findFirst({
        where: eq(
          escrow_transactions.milestone_id,
          localAllocation.milestone_id,
        ),
      });

      if (!existingEscrow) {
        // Defer escrow creation outside the TX to reuse existing helper and avoid
        // property-name typing mismatches in inline inserts.
      } else {
        await tx
          .update(escrow_transactions)
          .set({
            milestone_amount: roundToCents(fees.milestoneAmount).toFixed(2),
            tradesafe_fixed_fee: roundToCents(fees.tradeSafeFixedFee).toFixed(
              2,
            ),
            payment_processing_fee: roundToCents(
              fees.paymentProcessingFee,
            ).toFixed(2),
            vat_on_fees: roundToCents(fees.vatOnFees).toFixed(2),
            platform_fee: roundToCents(fees.platformFee).toFixed(2),
            total_payable: roundToCents(fees.totalPayable).toFixed(2),
            updated_at: now,
          })
          .where(eq(escrow_transactions.id, existingEscrow.id));
      }
    });

    // After the DB transaction, ensure an escrow row exists (create if missing).
    const existingEscrowAfter = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.milestone_id, localAllocation.milestone_id),
    });

    if (!existingEscrowAfter) {
      await createEscrowTransaction({
        transactionKind: "service_milestone",
        buyerId: conversation.customer_profile_id,
        sellerId: business.profiles_id,
        businessId: business.id,
        orderId: null,
        quoteId: quote.id,
        milestoneId: localAllocation.milestone_id,
        tradesafeTransactionId: transactionId,
        tradesafeAllocationId: remoteAllocationId,
        status: ESCROW_STATUSES.INITIATED,
      });
    }

    if (isNewlyFunded) {
      sendMilestonePaymentReceivedEmails(localAllocation.id).catch(() => null);
    }

    // Enqueue a retry job to attempt allocationStartDelivery asynchronously.
    try {
      await reconciliationJobRepository.createJobWithType({
        allocationId: localAllocation.id,
        transactionId,
        tradeSafeAllocationId: remoteAllocationId,
        quoteId: quote.id,
        delayMs: 0,
        jobType: "retry_auto_start",
      });

      return { success: "Payment success handled; start delivery enqueued" };
    } catch (enqueueErr) {
      console.error("Failed to enqueue retry_auto_start job", enqueueErr);
      return {
        success:
          "Payment captured and milestone linked. Failed to enqueue auto-start; seller can start delivery manually.",
      };
    }
  } catch (error) {
    console.error("handlePaymentSuccessByTransactionId error", error);
    return { error: "Failed to handle payment success" };
  }
}
