import { and, eq } from "drizzle-orm";
import { db } from "@/src/db";
import {
  escrow_transaction_messages,
  escrow_transactions,
  orders,
  profiles,
  service_milestone_allocations,
  tradesafe_event_logs,
} from "@/src/db/schema";
import { validateCancellationPolicy } from "@/src/lib/milestone-cancellation-policy";
import { allocationAcceptDelivery } from "@/src/graphql/mutations/allocation-accept-delivery";
import { allocationCompleteDelivery } from "@/src/graphql/mutations/allocation-complete-delivery";
import { allocationDisputeDelivery } from "@/src/graphql/mutations/allocation-dispute-delivery";
import { allocationStartDelivery } from "@/src/graphql/mutations/allocation-start-delivery";
import { cancelTransaction } from "@/src/graphql/mutations/cancel-or-refund-transaction";
import {
  TRADE_SAFE_ALLOCATION_STATES,
  canCancelAllocation,
} from "@/src/lib/milestone-state";
import { updateTradeSafeAllocationState } from "@/src/lib/milestone-state-server";
import { cascadeQuoteCancellation } from "@/src/lib/quote-cancellation";
import {
  sendCancelDecisionEmail,
  sendCancelRequestEmail,
  sendDeliveryConfirmationEmail,
  sendDisputeEmail,
} from "@/src/lib/escrow-notifications";
import { notifyArbitrationOpened } from "@/src/lib/arbitration-notifications";

export const ESCROW_STATUSES = {
  INITIATED: "INITIATED",
  IN_TRANSIT: "IN_TRANSIT",
  PENDING_CONFIRMATION: "PENDING_CONFIRMATION",
  DISPUTED: "DISPUTED",
  // Stage 1 arbitration — handled internally by Survex (funds frozen, awaiting
  // a two-party consent decision: full refund or full payout).
  FUNDS_FROZEN_FOR_DISPUTE: "FUNDS_FROZEN_FOR_DISPUTE",
  AWAITING_SELLER_CANCEL: "AWAITING_SELLER_CANCEL",
  CANCELLATION_REJECTED: "CANCELLATION_REJECTED",
  // @deprecated — no longer written. The two arbitration stages are
  // FUNDS_FROZEN_FOR_DISPUTE (Survex-internal) and ARBITRATION_ESCALATED
  // (handed to TradeSafe). Kept only so legacy rows/UI references still resolve.
  ARBITRATION: "ARBITRATION",
  /** @deprecated use FUNDS_FROZEN_FOR_DISPUTE */
  ARBITRATION_PENDING: "ARBITRATION_PENDING",
  // Stage 2 arbitration — handed to TradeSafe (allocationDisputeDelivery called).
  ARBITRATION_ESCALATED: "ARBITRATION_ESCALATED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const;

export type EscrowStatus =
  (typeof ESCROW_STATUSES)[keyof typeof ESCROW_STATUSES];

type EscrowTransactionRow = typeof escrow_transactions.$inferSelect;

export async function findEscrowTransactionByOrderId(orderId: string) {
  return db.query.escrow_transactions.findFirst({
    where: eq(escrow_transactions.order_id, orderId),
  });
}

export async function findEscrowTransactionByMilestoneId(milestoneId: string) {
  return db.query.escrow_transactions.findFirst({
    where: eq(escrow_transactions.milestone_id, milestoneId),
  });
}

export async function createEscrowTransaction(input: {
  transactionKind: "product" | "service_milestone";
  buyerId: string;
  sellerId: string;
  businessId?: string | null;
  orderId?: string | null;
  quoteId?: string | null;
  milestoneId?: string | null;
  tradesafeTransactionId: string;
  tradesafeAllocationId: string;
  status?: EscrowStatus;
}) {
  const existing = await db.query.escrow_transactions.findFirst({
    where: eq(
      escrow_transactions.tradesafe_allocation_id,
      input.tradesafeAllocationId,
    ),
  });

  if (existing) {
    return existing;
  }

  const inserted = await db
    .insert(escrow_transactions)
    .values({
      transaction_kind: input.transactionKind,
      buyer_id: input.buyerId,
      seller_id: input.sellerId,
      business_id: input.businessId ?? null,
      order_id: input.orderId ?? null,
      quote_id: input.quoteId ?? null,
      milestone_id: input.milestoneId ?? null,
      tradesafe_transaction_id: input.tradesafeTransactionId,
      tradesafe_allocation_id: input.tradesafeAllocationId,
      status: input.status ?? ESCROW_STATUSES.INITIATED,
      last_action_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .returning();

  return inserted[0] ?? null;
}

async function logEscrowAction(input: {
  action: string;
  transactionId: string;
  actorId?: string;
  payload?: Record<string, unknown>;
}) {
  await db.insert(tradesafe_event_logs).values({
    event_id: `escrow:${input.action}:${input.transactionId}:${Date.now()}`,
    event_type: `escrow.${input.action}`,
    source: "escrow-api",
    payload: {
      transactionId: input.transactionId,
      actorId: input.actorId ?? null,
      ...input.payload,
    },
    processing_status: "processed",
    error: "",
    processed_at: new Date().toISOString(),
  });
}

async function getTransactionOrThrow(transactionId: string) {
  const transaction = await db.query.escrow_transactions.findFirst({
    where: eq(escrow_transactions.id, transactionId),
  });

  if (!transaction) {
    throw new Error("Escrow transaction not found");
  }

  return transaction;
}

export async function getParticipantEmails(transaction: EscrowTransactionRow) {
  const [buyer, seller] = await Promise.all([
    db.query.profiles.findFirst({
      where: eq(profiles.id, transaction.buyer_id),
    }),
    db.query.profiles.findFirst({
      where: eq(profiles.id, transaction.seller_id),
    }),
  ]);

  return {
    buyerEmail: buyer?.email ?? null,
    sellerEmail: seller?.email ?? null,
  };
}

async function addMessage(input: {
  transactionId: string;
  senderId: string;
  message?: string | null;
  messageType?: string;
}) {
  if (!input.message?.trim()) {
    return;
  }

  await db.insert(escrow_transaction_messages).values({
    transaction_id: input.transactionId,
    sender_id: input.senderId,
    message: input.message.trim(),
    message_type: input.messageType ?? "system",
  });
}

export async function addOrderChatMessage(input: {
  transactionId: string;
  senderId: string;
  message: string;
}) {
  return addMessage({ ...input, messageType: "chat" });
}

async function setTransactionStatus(input: {
  transactionId: string;
  status: EscrowStatus;
  actorId?: string;
  patch?: Partial<
    Pick<
      EscrowTransactionRow,
      | "dispute_count"
      | "dispute_attempt_number"
      | "last_action_at"
      | "delivery_confirmed_at"
      | "cancellation_requested_at"
      | "completed_at"
      | "cancelled_at"
      | "arbitration_at"
    >
  >;
}) {
  const updated = await db
    .update(escrow_transactions)
    .set({
      status: input.status,
      last_action_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...input.patch,
    })
    .where(eq(escrow_transactions.id, input.transactionId))
    .returning();

  if (!updated[0]) {
    throw new Error("Failed to update escrow transaction");
  }

  await logEscrowAction({
    action: `status.${input.status.toLowerCase()}`,
    transactionId: input.transactionId,
    actorId: input.actorId,
  });

  return updated[0];
}

async function syncAllocationStateFromEscrow(input: {
  milestoneId: string | null;
  allocationState: string;
  metadataPatch?: Record<string, unknown>;
  startedAt?: string | null;
  completedAt?: string | null;
  releasedAt?: string | null;
  cancelledAt?: string | null;
}) {
  if (!input.milestoneId) {
    return;
  }

  const allocation = await db.query.service_milestone_allocations.findFirst({
    where: eq(service_milestone_allocations.milestone_id, input.milestoneId),
  });

  if (!allocation) {
    return;
  }

  await updateTradeSafeAllocationState({
    milestoneId: allocation.milestone_id,
    allocationId: allocation.id,
    state: input.allocationState as never,
    startedAt: input.startedAt ?? undefined,
    completedAt: input.completedAt ?? undefined,
    releasedAt: input.releasedAt ?? undefined,
    cancelledAt: input.cancelledAt ?? undefined,
    lastSyncedAt: new Date().toISOString(),
  });

  if (input.metadataPatch && Object.keys(input.metadataPatch).length > 0) {
    await db
      .update(service_milestone_allocations)
      .set({
        metadata: {
          ...(allocation.metadata || {}),
          ...input.metadataPatch,
        },
        updated_at: new Date().toISOString(),
      })
      .where(eq(service_milestone_allocations.id, allocation.id));
  }
}

export async function confirmDelivery(input: {
  transactionId: string;
  actorId: string;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  // Load the local allocation for this transaction's milestone so we can
  // determine sequence_number for cascading cancellation.
  const allocation = await db.query.service_milestone_allocations.findFirst({
    where: eq(
      service_milestone_allocations.milestone_id,
      transaction.milestone_id!,
    ),
  });

  if (transaction.seller_id !== input.actorId) {
    throw new Error("Only the seller can mark delivery as confirmed");
  }

  if (
    transaction.status === ESCROW_STATUSES.PENDING_CONFIRMATION ||
    transaction.status === ESCROW_STATUSES.COMPLETED
  ) {
    if (transaction.status === ESCROW_STATUSES.PENDING_CONFIRMATION) {
      try {
        await syncAllocationStateFromEscrow({
          milestoneId: transaction.milestone_id,
          allocationState: TRADE_SAFE_ALLOCATION_STATES.PENDING_CONFIRMATION,
          startedAt:
            transaction.delivery_confirmed_at || transaction.last_action_at,
        });
      } catch (err) {
        console.error("Failed to sync allocation PENDING_CONFIRMATION", err);
      }
    }

    return transaction;
  }

  // Allow transition to PENDING_CONFIRMATION from the normal delivery state
  // (INITIATED) and from an active DISPUTED state where the seller is
  // re-confirming delivery as part of resolving the dispute.
  // CANCELLED is terminal — once cancelled, funds are considered refunded and
  // the transaction must never be resurrected into PENDING_CONFIRMATION.
  if (
    transaction.status !== ESCROW_STATUSES.INITIATED &&
    transaction.status !== ESCROW_STATUSES.DISPUTED &&
    transaction.status !== ESCROW_STATUSES.AWAITING_SELLER_CANCEL
  ) {
    throw new Error(
      `Cannot confirm delivery: transaction is in ${transaction.status} state`,
    );
  }

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.PENDING_CONFIRMATION,
    actorId: input.actorId,
    patch: {
      delivery_confirmed_at: new Date().toISOString(),
    },
  });

  const { buyerEmail } = await getParticipantEmails(transaction);
  if (buyerEmail) {
    await sendDeliveryConfirmationEmail({
      to: buyerEmail,
      transactionId: transaction.id,
    });
  }

  // Persist PENDING_CONFIRMATION on the local allocation so UI can show countdown
  try {
    if (!transaction.milestone_id) {
      throw new Error("Escrow transaction is missing milestone_id");
    }

    const schemaModule = await import("@/src/db/schema");
    const allocation = await db.query.service_milestone_allocations.findFirst({
      where: eq(
        schemaModule.service_milestone_allocations.milestone_id,
        transaction.milestone_id,
      ),
    });

    if (allocation) {
      await updateTradeSafeAllocationState({
        milestoneId: allocation.milestone_id,
        allocationId: allocation.id,
        state: TRADE_SAFE_ALLOCATION_STATES.PENDING_CONFIRMATION,
        startedAt: updated.delivery_confirmed_at || new Date().toISOString(),
        lastSyncedAt: new Date().toISOString(),
      });
    }
  } catch (err) {
    console.error("Failed to mark allocation PENDING_CONFIRMATION", err);
  }

  return updated;
}

export async function acceptDelivery(input: {
  transactionId: string;
  actorId: string;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  if (transaction.buyer_id !== input.actorId) {
    throw new Error("Only the buyer can accept delivery");
  }

  if (transaction.status === ESCROW_STATUSES.COMPLETED) {
    return transaction;
  }

  if (transaction.status !== ESCROW_STATUSES.PENDING_CONFIRMATION) {
    throw new Error(
      "Delivery can only be accepted after it is marked complete",
    );
  }

  await allocationAcceptDelivery({ id: transaction.tradesafe_allocation_id });

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.COMPLETED,
    actorId: input.actorId,
    patch: {
      completed_at: new Date().toISOString(),
    },
  });

  if (transaction.transaction_kind === "product" && transaction.order_id) {
    await db
      .update(orders)
      .set({
        status: "funds_released",
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .where(eq(orders.id, transaction.order_id));
  }

  return updated;
}

export async function disputeDelivery(input: {
  transactionId: string;
  actorId: string;
  message?: string | null;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  if (transaction.buyer_id !== input.actorId) {
    throw new Error("Only the buyer can dispute delivery");
  }

  if (
    transaction.status !== ESCROW_STATUSES.PENDING_CONFIRMATION &&
    transaction.status !== ESCROW_STATUSES.INITIATED
  ) {
    throw new Error(
      "Disputes are only allowed while delivery is in review or just initiated",
    );
  }

  await addMessage({
    transactionId: transaction.id,
    senderId: input.actorId,
    message: input.message,
    messageType: "dispute_comment",
  });

  const disputeCount = transaction.dispute_count + 1;
  const disputeAttemptNumber =
    ((transaction as any).dispute_attempt_number || 0) + 1;
  const nextStatus =
    disputeCount >= 3
      ? ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE
      : ESCROW_STATUSES.DISPUTED;

  if (disputeCount >= 3) {
    // Fetch all dispute messages and compile them into a single comment
    const allMessages = await db.query.escrow_transaction_messages.findMany({
      where: eq(escrow_transaction_messages.transaction_id, transaction.id),
      orderBy: (msg) => msg.created_at,
    });

    const compiledComment = allMessages
      .map((msg, index) => `Dispute ${index + 1}: ${msg.message}`)
      .join("\n\n");

    // No TradeSafe mutation is called on escalation for any transaction type.
    // The platform mediates internally first; TradeSafe is only involved if the
    // admin explicitly escalates via the arbitration dashboard.
  }

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: nextStatus,
    actorId: input.actorId,
    patch: {
      dispute_count: disputeCount,
      dispute_attempt_number: disputeAttemptNumber,
      arbitration_at:
        nextStatus === ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE
          ? new Date().toISOString()
          : transaction.arbitration_at,
    },
  });

  await syncAllocationStateFromEscrow({
    milestoneId: transaction.milestone_id,
    allocationState: TRADE_SAFE_ALLOCATION_STATES.DISPUTED,
    startedAt: transaction.delivery_confirmed_at,
    metadataPatch: {
      disputeCount,
      disputeAttemptNumber,
      disputeWindowStartedAt: new Date().toISOString(),
      disputeResponseDeadline: new Date(
        Date.now() + 24 * 60 * 60 * 1000,
      ).toISOString(),
      lastDisputeReason: input.message?.trim() || "",
      arbitrationRequired:
        nextStatus === ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE,
    },
  });

  if (transaction.transaction_kind === "product" && transaction.order_id) {
    await db
      .update(orders)
      .set({
        status: "disputed",
        updated_at: new Date().toISOString(),
      })
      .where(eq(orders.id, transaction.order_id));
  }


  const { sellerEmail } = await getParticipantEmails(transaction);
  if (sellerEmail) {
    await sendDisputeEmail({
      to: sellerEmail,
      transactionId: transaction.id,
    });
  }

  if (nextStatus === ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE) {
    await notifyArbitrationOpened(transaction.id);
  }

  return updated;
}

export async function acknowledgeDisputeResolution(input: {
  transactionId: string;
  actorId: string;
  message: string;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  if (transaction.seller_id !== input.actorId) {
    throw new Error("Only the seller can acknowledge a dispute");
  }

  if (transaction.status !== ESCROW_STATUSES.DISPUTED) {
    throw new Error("No dispute is currently awaiting seller response");
  }

  const lastActionAt = new Date(transaction.last_action_at).getTime();
  const responseWindowMs = 24 * 60 * 60 * 1000;

  if (
    Number.isNaN(lastActionAt) ||
    Date.now() - lastActionAt > responseWindowMs
  ) {
    throw new Error("Seller response window has expired");
  }

  if (!input.message?.trim()) {
    throw new Error("A response message is required to acknowledge dispute");
  }

  await addMessage({
    transactionId: transaction.id,
    senderId: input.actorId,
    message: input.message,
    messageType: "dispute_response",
  });

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.INITIATED,
    actorId: input.actorId,
    patch: {
      delivery_confirmed_at: null,
    },
  });

  await syncAllocationStateFromEscrow({
    milestoneId: transaction.milestone_id,
    allocationState: TRADE_SAFE_ALLOCATION_STATES.INITIATED,
    startedAt: new Date().toISOString(),
    metadataPatch: {
      postDisputeRetry: true,
      lastSellerDisputeResponse: input.message.trim(),
      lastSellerDisputeResponseAt: new Date().toISOString(),
    },
  });

  return updated;
}

export async function requestCancel(input: {
  transactionId: string;
  actorId: string;
  message?: string | null;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  // Find the specific allocation for this milestone
  const allocation = await db.query.service_milestone_allocations.findFirst({
    where: eq(
      service_milestone_allocations.milestone_id,
      transaction.milestone_id!,
    ),
  });

  const cancellationValidation = validateCancellationPolicy({
    allocationState: (allocation?.state as any) || null,
    actorId: input.actorId,
    sellerId: transaction.seller_id,
    buyerId: transaction.buyer_id,
  });

  if (!cancellationValidation.allowed) {
    throw new Error(
      cancellationValidation.reason || "Cancellation not allowed",
    );
  }

  // Handle immediate cancellation (INITIATED state)
  const isImmediate =
    (allocation?.state as any) === TRADE_SAFE_ALLOCATION_STATES.INITIATED;

  if (isImmediate) {
    const updated = await setTransactionStatus({
      transactionId: transaction.id,
      status: ESCROW_STATUSES.CANCELLED,
      actorId: input.actorId,
      patch: {
        cancelled_at: new Date().toISOString(),
      },
    });

    await cancelTransaction({
      id: transaction.tradesafe_transaction_id,
      comment: input.message || "Cancelled by user",
    });

    if (transaction.quote_id && allocation?.sequence_number !== undefined) {
      await cascadeQuoteCancellation({
        quoteId: transaction.quote_id,
        startingSequence: allocation.sequence_number,
      });
    }

    return updated;
  }

  if (
    transaction.status === ESCROW_STATUSES.COMPLETED ||
    transaction.status === ESCROW_STATUSES.CANCELLED ||
    transaction.status === ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE ||
    transaction.status === ESCROW_STATUSES.ARBITRATION ||
    transaction.status === ESCROW_STATUSES.ARBITRATION_PENDING ||
    transaction.status === ESCROW_STATUSES.ARBITRATION_ESCALATED
  ) {
    throw new Error("Completed or cancelled transactions cannot be cancelled");
  }

  if (!canCancelAllocation({ state: transaction.status, role: "CUSTOMER" })) {
    throw new Error("This transaction can no longer be cancelled");
  }

  await addMessage({
    transactionId: transaction.id,
    senderId: input.actorId,
    message: input.message,
    messageType: "cancel_request",
  });

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.AWAITING_SELLER_CANCEL,
    actorId: input.actorId,
    patch: {
      cancellation_requested_at: new Date().toISOString(),
    },
  });

  const { sellerEmail } = await getParticipantEmails(transaction);
  if (sellerEmail) {
    await sendCancelRequestEmail({
      to: sellerEmail,
      transactionId: transaction.id,
    });
  }

  return updated;
}

export async function respondToCancel(input: {
  transactionId: string;
  actorId: string;
  accept: boolean;
  message?: string | null;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  if (transaction.seller_id !== input.actorId) {
    throw new Error("Only the seller can respond to a cancellation request");
  }

  if (transaction.status !== ESCROW_STATUSES.AWAITING_SELLER_CANCEL) {
    throw new Error("No cancellation request is pending");
  }

  if (!input.accept) {
    await addMessage({
      transactionId: transaction.id,
      senderId: input.actorId,
      message: input.message,
      messageType: "cancel_response",
    });

    await syncAllocationStateFromEscrow({
      milestoneId: transaction.milestone_id,
      allocationState: TRADE_SAFE_ALLOCATION_STATES.DISPUTED,
      startedAt: transaction.delivery_confirmed_at,
    });

    return setTransactionStatus({
      transactionId: transaction.id,
      status: ESCROW_STATUSES.DISPUTED,
      actorId: input.actorId,
    });
  }

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.CANCELLED,
    actorId: input.actorId,
    patch: {
      cancelled_at: new Date().toISOString(),
    },
  });

  await syncAllocationStateFromEscrow({
    milestoneId: transaction.milestone_id,
    allocationState: TRADE_SAFE_ALLOCATION_STATES.CANCELED,
    cancelledAt: updated.cancelled_at,
  });

  if (transaction.quote_id) {
    const serviceAllocation =
      await db.query.service_milestone_allocations.findFirst({
        where: eq(
          service_milestone_allocations.milestone_id,
          transaction.milestone_id!,
        ),
      });
    if (serviceAllocation?.sequence_number !== undefined) {
      await cascadeQuoteCancellation({
        quoteId: transaction.quote_id,
        startingSequence: serviceAllocation.sequence_number,
        cancelledAt: updated.cancelled_at ?? undefined,
      });
    }
  }

  await cancelTransaction({
    id: transaction.tradesafe_transaction_id,
    comment: input.message || null,
  });

  const { buyerEmail } = await getParticipantEmails(transaction);
  if (buyerEmail) {
    await sendCancelDecisionEmail({
      to: buyerEmail,
      transactionId: transaction.id,
      accepted: true,
    });
  }

  return updated;
}

// ─────────────────────────────────────────────────────────────
// PRODUCT-SPECIFIC ESCROW FUNCTIONS
// These mirror the service variants but have no dependency on
// service_milestone_allocations (which don't exist for products).
// ─────────────────────────────────────────────────────────────

export async function sendProductForDelivery(input: {
  transactionId: string;
  actorId: string;
  trackingNumber?: string | null;
  courierName?: string | null;
  trackingLink?: string | null;
  deliveryNotes?: string | null;
  estimatedDeliveryDate?: string | null;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  if (transaction.seller_id !== input.actorId) {
    throw new Error("Only the seller can dispatch the order");
  }

  if (transaction.status !== ESCROW_STATUSES.INITIATED) {
    throw new Error(
      `Cannot dispatch: escrow is in ${transaction.status} state`,
    );
  }

  // allocationStartDelivery has already been called on TradeSafe during the
  // original dispatch. For post-dispute re-dispatches (dispute_count > 0) the
  // TradeSafe allocation is already IN_TRANSIT, so we skip the call.
  if (transaction.dispute_count === 0) {
    await allocationStartDelivery({
      allocationId: transaction.tradesafe_allocation_id,
    });
  }

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.IN_TRANSIT,
    actorId: input.actorId,
  });

  if (transaction.order_id) {
    await db
      .update(orders)
      .set({
        status: "in_transit", // in_transit unchanged
        in_transit_at: new Date().toISOString(),
        tracking_number: input.trackingNumber?.trim() || "",
        courier_name: input.courierName?.trim() || "",
        tracking_link: input.trackingLink?.trim() || "",
        delivery_notes: input.deliveryNotes?.trim() || "",
        estimated_delivery_date: input.estimatedDeliveryDate ?? null,
        updated_at: new Date().toISOString(),
      })
      .where(eq(orders.id, transaction.order_id));
  }

  const { buyerEmail } = await getParticipantEmails(transaction);
  if (buyerEmail) {
    try {
      const { sendInTransitEmail } = await import(
        "@/src/lib/escrow-notifications"
      );
      await sendInTransitEmail({
        to: buyerEmail,
        transactionId: transaction.id,
      });
    } catch (err) {
      console.error("Failed to send in-transit email", err);
    }
  }

  await logEscrowAction({
    action: "product.in_transit",
    transactionId: transaction.id,
    actorId: input.actorId,
    payload: {
      trackingNumber: input.trackingNumber ?? null,
      courierName: input.courierName ?? null,
      trackingLink: input.trackingLink ?? null,
    },
  });

  return updated;
}

export async function confirmProductDelivery(input: {
  transactionId: string;
  actorId: string;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  if (transaction.seller_id !== input.actorId) {
    throw new Error("Only the seller can confirm delivery");
  }

  if (
    transaction.status === ESCROW_STATUSES.PENDING_CONFIRMATION ||
    transaction.status === ESCROW_STATUSES.COMPLETED
  ) {
    return transaction;
  }

  if (transaction.status !== ESCROW_STATUSES.IN_TRANSIT) {
    throw new Error(
      `Cannot confirm delivery: escrow is in ${transaction.status} state`,
    );
  }

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.PENDING_CONFIRMATION,
    actorId: input.actorId,
    patch: {
      delivery_confirmed_at: new Date().toISOString(),
    },
  });

  if (transaction.order_id) {
    await db
      .update(orders)
      .set({
        status: "pending_confirmation",
        updated_at: new Date().toISOString(),
      })
      .where(eq(orders.id, transaction.order_id));
  }

  const { buyerEmail } = await getParticipantEmails(transaction);
  if (buyerEmail) {
    await sendDeliveryConfirmationEmail({
      to: buyerEmail,
      transactionId: transaction.id,
    });
  }

  return updated;
}

export async function requestProductCancel(input: {
  transactionId: string;
  actorId: string;
  message?: string | null;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  const isParticipant =
    transaction.buyer_id === input.actorId ||
    transaction.seller_id === input.actorId;
  if (!isParticipant) {
    throw new Error("Only the buyer or seller can cancel this transaction");
  }

  // Once the order has been dispatched, neither party can cancel — only
  // arbitration or a post-dispute seller refund can unwind the transaction.
  if (
    transaction.status === ESCROW_STATUSES.IN_TRANSIT ||
    transaction.status === ESCROW_STATUSES.PENDING_CONFIRMATION ||
    transaction.status === ESCROW_STATUSES.DISPUTED
  ) {
    throw new Error(
      "Cancellation is not allowed once the order has been dispatched",
    );
  }

  if (
    transaction.status === ESCROW_STATUSES.COMPLETED ||
    transaction.status === ESCROW_STATUSES.CANCELLED ||
    transaction.status === ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE ||
    transaction.status === ESCROW_STATUSES.ARBITRATION ||
    transaction.status === ESCROW_STATUSES.ARBITRATION_PENDING ||
    transaction.status === ESCROW_STATUSES.ARBITRATION_ESCALATED
  ) {
    throw new Error("This transaction cannot be cancelled in its current state");
  }

  // Seller can cancel immediately while INITIATED with no prior disputes;
  // buyer must request. Once a dispute has occurred, neither can cancel
  // through this path — seller must use the refund path instead.
  if (transaction.dispute_count > 0 && transaction.status === ESCROW_STATUSES.INITIATED) {
    throw new Error(
      "Cancellation is not allowed after a dispute. Use the refund option instead.",
    );
  }

  // Seller can cancel immediately while INITIATED; buyer must request
  const isSellerImmediate =
    transaction.status === ESCROW_STATUSES.INITIATED &&
    transaction.seller_id === input.actorId;

  if (isSellerImmediate) {
    const updated = await setTransactionStatus({
      transactionId: transaction.id,
      status: ESCROW_STATUSES.CANCELLED,
      actorId: input.actorId,
      patch: { cancelled_at: new Date().toISOString() },
    });

    await cancelTransaction({
      id: transaction.tradesafe_transaction_id,
      comment: input.message || "Cancelled by seller",
    });

    if (transaction.order_id) {
      await db
        .update(orders)
        .set({ status: "cancelled", updated_at: new Date().toISOString() }) // cancelled unchanged
        .where(eq(orders.id, transaction.order_id));
    }

    return updated;
  }

  await addMessage({
    transactionId: transaction.id,
    senderId: input.actorId,
    message: input.message,
    messageType: "cancel_request",
  });

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.AWAITING_SELLER_CANCEL,
    actorId: input.actorId,
    patch: { cancellation_requested_at: new Date().toISOString() },
  });

  const { sellerEmail } = await getParticipantEmails(transaction);
  if (sellerEmail) {
    await sendCancelRequestEmail({
      to: sellerEmail,
      transactionId: transaction.id,
    });
  }

  return updated;
}

export async function acknowledgeProductDisputeResolution(input: {
  transactionId: string;
  actorId: string;
  message: string;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  if (transaction.seller_id !== input.actorId) {
    throw new Error("Only the seller can acknowledge a dispute");
  }

  if (transaction.status !== ESCROW_STATUSES.DISPUTED) {
    throw new Error("No dispute is currently awaiting seller response");
  }

  const lastActionAtMs = new Date(transaction.last_action_at).getTime();
  const responseWindowMs = 24 * 60 * 60 * 1000;
  if (
    !Number.isNaN(lastActionAtMs) &&
    Date.now() - lastActionAtMs > responseWindowMs
  ) {
    throw new Error("Seller response window has expired");
  }

  if (!input.message?.trim()) {
    throw new Error("A response message is required to acknowledge dispute");
  }

  await addMessage({
    transactionId: transaction.id,
    senderId: input.actorId,
    message: input.message,
    messageType: "dispute_response",
  });

  // Return to INITIATED so the seller can re-dispatch (or refund via the
  // dedicated refund path). dispute_count remains > 0 to identify post-dispute state.
  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.INITIATED,
    actorId: input.actorId,
    patch: { delivery_confirmed_at: null },
  });

  if (transaction.order_id) {
    await db
      .update(orders)
      .set({ status: "funds_received", updated_at: new Date().toISOString() })
      .where(eq(orders.id, transaction.order_id));
  }

  return updated;
}

/**
 * Seller-initiated refund after acknowledging a dispute.
 * Only valid when escrow is INITIATED and at least one dispute has occurred.
 * This is the only path through which a refund can be issued post-dispatch.
 */
export async function sellerRefundAfterDispute(input: {
  transactionId: string;
  actorId: string;
  message?: string | null;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  if (transaction.seller_id !== input.actorId) {
    throw new Error("Only the seller can issue a refund");
  }

  if (
    transaction.status !== ESCROW_STATUSES.INITIATED ||
    transaction.dispute_count === 0
  ) {
    throw new Error(
      "Refund is only available after a dispute has been acknowledged",
    );
  }

  await addMessage({
    transactionId: transaction.id,
    senderId: input.actorId,
    message: input.message || "Seller has issued a refund to the buyer.",
    messageType: "system",
  });

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.CANCELLED,
    actorId: input.actorId,
    patch: { cancelled_at: new Date().toISOString() },
  });

  await cancelTransaction({
    id: transaction.tradesafe_transaction_id,
    comment: input.message || "Seller refund after dispute resolution",
  });

  if (transaction.order_id) {
    await db
      .update(orders)
      .set({ status: "cancelled", updated_at: new Date().toISOString() })
      .where(eq(orders.id, transaction.order_id));
  }

  return updated;
}

/**
 * Seller-initiated escalation to arbitration during an active dispute.
 * Used when the seller believes the buyer's dispute is illegitimate.
 * Freezes funds on TradeSafe and locks the transaction for platform review.
 */
export async function sellerEscalateToArbitration(input: {
  transactionId: string;
  actorId: string;
  message?: string | null;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  if (transaction.seller_id !== input.actorId) {
    throw new Error("Only the seller can escalate to arbitration");
  }

  if (transaction.status !== ESCROW_STATUSES.DISPUTED) {
    throw new Error(
      "Arbitration can only be requested during an active dispute",
    );
  }

  const allMessages = await db.query.escrow_transaction_messages.findMany({
    where: eq(escrow_transaction_messages.transaction_id, transaction.id),
    orderBy: (msg) => msg.created_at,
  });

  const compiledComment = [
    ...(input.message ? [`Seller escalation: ${input.message}`] : []),
    ...allMessages.map((m, i) => `Message ${i + 1}: ${m.message}`),
  ].join("\n\n") || "Seller escalated to arbitration";

  // No TradeSafe mutation is called. Platform mediates internally first.
  // The admin escalates to TradeSafe explicitly via the arbitration dashboard if needed.

  await addMessage({
    transactionId: transaction.id,
    senderId: input.actorId,
    message: input.message || "Seller has escalated to arbitration. Funds are now frozen.",
    messageType: "system",
  });

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE,
    actorId: input.actorId,
    patch: { arbitration_at: new Date().toISOString() },
  });

  if (transaction.order_id) {
    await db
      .update(orders)
      .set({ status: "disputed", updated_at: new Date().toISOString() })
      .where(eq(orders.id, transaction.order_id));
  }

  await notifyArbitrationOpened(transaction.id);

  return updated;
}

/**
 * Either-party escalation to Survex (internal) arbitration during an active
 * dispute — the "straight to arbitration" path. Works for both product orders
 * and service milestones. Freezes funds (`FUNDS_FROZEN_FOR_DISPUTE`, Stage 1)
 * and opens an admin case. No TradeSafe mutation is called here; the real
 * `allocationDisputeDelivery` only runs if the admin/consent flow fails to
 * resolve the case (see docs/service-dispute-arbitration-lifecycle.md).
 */
export async function escalateToArbitration(input: {
  transactionId: string;
  actorId: string;
  message?: string | null;
}) {
  const transaction = await getTransactionOrThrow(input.transactionId);

  const isParticipant =
    transaction.buyer_id === input.actorId ||
    transaction.seller_id === input.actorId;
  if (!isParticipant) {
    throw new Error("Only the buyer or seller can escalate to arbitration");
  }

  if (transaction.status !== ESCROW_STATUSES.DISPUTED) {
    throw new Error(
      "Arbitration can only be requested during an active dispute",
    );
  }

  const escalatedByRole =
    transaction.buyer_id === input.actorId ? "buyer" : "seller";

  await addMessage({
    transactionId: transaction.id,
    senderId: input.actorId,
    message:
      input.message ||
      "This dispute has been escalated to Survex arbitration. Funds are now frozen pending review.",
    messageType: "system",
  });

  const updated = await setTransactionStatus({
    transactionId: transaction.id,
    status: ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE,
    actorId: input.actorId,
    patch: { arbitration_at: new Date().toISOString() },
  });

  // Service milestones: keep the local allocation flagged for arbitration.
  await syncAllocationStateFromEscrow({
    milestoneId: transaction.milestone_id,
    allocationState: TRADE_SAFE_ALLOCATION_STATES.DISPUTED,
    startedAt: transaction.delivery_confirmed_at,
    metadataPatch: {
      arbitrationRequired: true,
      arbitrationEscalatedAt: new Date().toISOString(),
      arbitrationEscalatedBy: escalatedByRole,
    },
  });

  if (transaction.transaction_kind === "product" && transaction.order_id) {
    await db
      .update(orders)
      .set({ status: "disputed", updated_at: new Date().toISOString() })
      .where(eq(orders.id, transaction.order_id));
  }

  await notifyArbitrationOpened(transaction.id);

  return updated;
}
