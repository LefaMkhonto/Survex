"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  businesses,
  quotes,
  service_conversations,
  service_messages,
  service_milestone_allocations,
  service_milestones,
} from "@/src/db/schema";
import { and, asc, eq, gte } from "drizzle-orm";
import { allocationStartDelivery } from "@/src/graphql/mutations/allocation-start-delivery";
import { checkoutLink as createCheckoutLink } from "@/src/graphql/mutations/create-checkout-link";
import {
  canProceed,
  canCancelAllocation,
  TRADE_SAFE_ALLOCATION_STATES,
  TradeSafeAllocationState,
} from "@/src/lib/milestone-state";
import { updateTradeSafeAllocationState } from "@/src/lib/milestone-state-server";
import { cascadeQuoteCancellation } from "@/src/lib/quote-cancellation";
import {
  acknowledgeDisputeResolution,
  acceptDelivery,
  confirmDelivery,
  createEscrowTransaction,
  disputeDelivery,
  escalateToArbitration,
  ESCROW_STATUSES,
  findEscrowTransactionByMilestoneId,
  requestCancel,
} from "@/src/lib/escrow-transactions";
import { createTradeSafeTransactionForMilestone } from "@/src/lib/service-tradesafe";
import {
  sendMilestoneDeliveryStartedEmails,
  sendMilestoneDeliveryCompletedEmails,
  sendMilestoneFundsReleasedEmails,
  sendMilestoneDisputedEmails,
  sendMilestoneCancelledEmails,
} from "@/lib/email/send-email";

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

async function getAllocationContext(allocationId: string) {
  const allocation = await db.query.service_milestone_allocations.findFirst({
    where: eq(service_milestone_allocations.id, allocationId),
  });

  if (!allocation) {
    throw new Error("Allocation not found");
  }

  const quote = await db.query.quotes.findFirst({
    where: eq(quotes.id, allocation.quote_id),
  });

  if (!quote) {
    throw new Error("Quote not found");
  }

  const conversation = await db.query.service_conversations.findFirst({
    where: eq(service_conversations.id, quote.conversation_id),
  });

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  const orderedAllocations =
    await db.query.service_milestone_allocations.findMany({
      where: eq(service_milestone_allocations.quote_id, quote.id),
      orderBy: [asc(service_milestone_allocations.sequence_number)],
    });

  const orderedMilestones = orderedAllocations.map((alloc) => ({
    id: alloc.milestone_id,
    state: alloc.state || "",
  }));

  const currentIndex = orderedAllocations.findIndex(
    (row) => row.id === allocationId,
  );

  return {
    allocation,
    quote,
    conversation,
    orderedAllocations: orderedMilestones,
    currentIndex,
  };
}

async function getOrCreateAllocationContextForMilestone(milestoneId: string) {
  const milestone = await db.query.service_milestones.findFirst({
    where: eq(service_milestones.id, milestoneId),
  });

  if (!milestone) {
    throw new Error("Milestone not found");
  }

  const quote = await db.query.quotes.findFirst({
    where: eq(quotes.id, milestone.quote_id),
  });

  if (!quote) {
    throw new Error("Quote not found");
  }

  const conversation = await db.query.service_conversations.findFirst({
    where: eq(service_conversations.id, quote.conversation_id),
  });

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  const existingAllocation =
    await db.query.service_milestone_allocations.findFirst({
      where: eq(service_milestone_allocations.milestone_id, milestoneId),
    });

  const milestones = await db.query.service_milestones.findMany({
    where: eq(service_milestones.quote_id, quote.id),
    orderBy: [asc(service_milestones.display_order)],
  });

  const buildOrderedMilestones = async () => {
    const allocations = await db.query.service_milestone_allocations.findMany({
      where: eq(service_milestone_allocations.quote_id, quote.id),
      orderBy: [asc(service_milestone_allocations.sequence_number)],
    });

    return allocations.map((allocation) => {
      return {
        id: allocation.milestone_id,
        state: allocation.state,
      };
    });
  };

  if (existingAllocation) {
    const orderedMilestones = await buildOrderedMilestones();

    return {
      allocation: existingAllocation,
      quote,
      conversation,
      orderedAllocations: orderedMilestones,
      currentIndex: orderedMilestones.findIndex(
        (row) => row.id === existingAllocation.milestone_id,
      ),
    };
  }

  const business = await db.query.businesses.findFirst({
    where: eq(businesses.id, conversation.business_id),
  });

  if (!business?.profiles_id) {
    throw new Error("Business profile not found");
  }

  const allAllocations = await db.query.service_milestone_allocations.findMany({
    where: eq(service_milestone_allocations.quote_id, quote.id),
  });

  const sequenceNumber = allAllocations.length;

  const now = new Date().toISOString();

  // Create a local allocation record for the milestone. Do NOT create or
  // persist any remote TradeSafe transaction/allocation ids here — those
  // will be recorded only after the buyer completes checkout and the
  // webhook/poller confirms the remote state.
  const inserted = await db
    .insert(service_milestone_allocations)
    .values({
      milestone_id: milestoneId,
      quote_id: quote.id,
      sequence_number: sequenceNumber,
      tradesafe_transaction_id: "",
      tradesafe_allocation_id: "",
      amount: milestone.amount,
      description: milestone.description || milestone.title,
      metadata: {
        milestoneTitle: milestone.title,
        milestoneDescription: milestone.description || "",
        expectedDate: milestone.expected_date || null,
      },
      state: TRADE_SAFE_ALLOCATION_STATES.CREATED,
      last_synced_at: now,
      updated_at: now,
    })
    .returning();

  const allocation = inserted[0];
  if (!allocation) {
    throw new Error("Failed to create allocation for milestone");
  }

  await db
    .update(service_milestones)
    .set({
      status: TRADE_SAFE_ALLOCATION_STATES.CREATED,
      updated_at: now,
    })
    .where(eq(service_milestones.id, milestoneId));

  const orderedAllocations = await buildOrderedMilestones();

  return {
    allocation,
    quote,
    conversation,
    orderedAllocations,
    currentIndex: orderedAllocations.findIndex(
      (row) => row.id === allocation.id,
    ),
  };
}

async function isBusinessParticipant(
  businessId: string,
  userId: string,
): Promise<boolean> {
  const business = await db.query.businesses.findFirst({
    where: eq(businesses.id, businessId),
  });

  return business?.profiles_id === userId;
}

async function terminateQuoteLocally(input: {
  quoteId: string;
  conversationId: string;
  allocationSequence: number;
  actorId: string;
  role: "CUSTOMER" | "BUSINESS";
}) {
  await cascadeQuoteCancellation({
    quoteId: input.quoteId,
    startingSequence: input.allocationSequence,
  });

  await db.insert(service_messages).values({
    conversation_id: input.conversationId,
    sender_profile_id: input.actorId,
    sender_role: input.role,
    body: `${input.role} stopped the quote before escrow started.`,
  });
}

export async function startMilestoneTransaction(input: {
  allocationId: string;
}) {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const context = await getAllocationContext(input.allocationId);

    if (context.conversation.customer_profile_id !== userData.user.id) {
      return { error: "Only the customer can start the next transaction" };
    }

    if (
      !canProceed(
        context.currentIndex,
        context.orderedAllocations as any,
        context.quote.status,
      )
    ) {
      return { error: "Previous milestone must be released first" };
    }

    // Guard against paying the same milestone twice. canProceed only checks the
    // PREVIOUS milestone; it does not stop a buyer re-initiating checkout on a
    // milestone whose own allocation is already funded or in progress. Only
    // allow payment while the allocation is still in a pre-funding state.
    const PAYABLE_ALLOCATION_STATES = new Set<string>([
      TRADE_SAFE_ALLOCATION_STATES.CREATED,
      TRADE_SAFE_ALLOCATION_STATES.INVITATION_SENT,
      TRADE_SAFE_ALLOCATION_STATES.NEGOTIATION,
      TRADE_SAFE_ALLOCATION_STATES.ACCEPTED,
      TRADE_SAFE_ALLOCATION_STATES.PAYMENT_PENDING,
      TRADE_SAFE_ALLOCATION_STATES.PAYMENT_FAILED,
      TRADE_SAFE_ALLOCATION_STATES.PAYMENT_ERROR,
    ]);

    if (!PAYABLE_ALLOCATION_STATES.has(context.allocation.state || "")) {
      return {
        error: "This milestone has already been paid or is already in progress.",
      };
    }

    const existingTransactionId =
      context.allocation.tradesafe_transaction_id?.trim() || "";

    let checkoutLink = "";
    let pendingTransactionId = "";
    let stateWasChanged = false;

    try {
      if (!existingTransactionId) {
        // Create remote TradeSafe transaction to get a checkout link, but DO NOT
        // persist any remote IDs locally until the payment success webhook confirms them.
        const tradeSafeResult = await createTradeSafeTransactionForMilestone(
          context.allocation.milestone_id,
        );

        pendingTransactionId = tradeSafeResult.transactionId || "";
        checkoutLink = tradeSafeResult.checkoutLink || "";

        // Update local allocation state to PAYMENT_PENDING, but do NOT write
        // tradesafe_transaction_id or tradesafe_allocation_id yet.
        await db
          .update(service_milestone_allocations)
          .set({
            state: TRADE_SAFE_ALLOCATION_STATES.PAYMENT_PENDING,
            updated_at: new Date().toISOString(),
            last_synced_at: new Date().toISOString(),
          })
          .where(eq(service_milestone_allocations.id, context.allocation.id));
        stateWasChanged = true;
      } else {
        // If a transaction was already recorded (legacy), ask TradeSafe for a
        // fresh checkout link.
        const checkoutResponse = await createCheckoutLink({
          transactionId: existingTransactionId,
        });
        checkoutLink =
          (checkoutResponse as any)?.checkoutLink ||
          (checkoutResponse as any)?.transactionCheckoutLink ||
          "";
        pendingTransactionId = existingTransactionId;
      }

      if (!checkoutLink) {
        // Rollback state change if we changed it
        if (stateWasChanged) {
          await db
            .update(service_milestone_allocations)
            .set({
              state: TRADE_SAFE_ALLOCATION_STATES.CREATED,
              updated_at: new Date().toISOString(),
              last_synced_at: new Date().toISOString(),
            })
            .where(eq(service_milestone_allocations.id, context.allocation.id));
        }
        return { error: "Failed to create checkout link for this milestone" };
      }

      // Enqueue reconciliation job so worker can poll for state changes (webhook fallback).
      // We store the remote transaction id in the job's tradesafe_allocation_id field
      // as a temporary mapping key so the webhook/poller can relate the remote
      // transaction back to this local allocation when events arrive.
      try {
        const { reconciliationJobRepository } =
          await import("@/src/domains/tradesafe/repositories/job-repo");
        await reconciliationJobRepository.createJob({
          allocationId: context.allocation.id,
          transactionId: pendingTransactionId,
          tradeSafeAllocationId: "",
          quoteId: context.quote.id,
          delayMs: 0,
        });
      } catch (jobError) {
        console.error(
          "Failed to enqueue reconciliation job for allocation",
          context.allocation.id,
          jobError,
        );
        // Don't fail the action, just log the error
      }

      return {
        success: "Milestone checkout initiated",
        checkoutLink,
      };
    } catch (innerError) {
      // If we changed the allocation state but something failed, rollback the state
      if (stateWasChanged) {
        try {
          await db
            .update(service_milestone_allocations)
            .set({
              state: TRADE_SAFE_ALLOCATION_STATES.CREATED,
              updated_at: new Date().toISOString(),
              last_synced_at: new Date().toISOString(),
            })
            .where(eq(service_milestone_allocations.id, context.allocation.id));
        } catch (rollbackError) {
          console.error(
            "Failed to rollback allocation state after transaction error",
            rollbackError,
          );
        }
      }
      throw innerError;
    }
  } catch (error) {
    console.error("startMilestoneTransaction error", error);
    return { error: "Failed to start milestone transaction" };
  }
}

export async function startMilestone(input: {
  allocationId?: string;
  milestoneId?: string;
}) {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const context = input.allocationId
      ? await getAllocationContext(input.allocationId)
      : input.milestoneId
        ? await getOrCreateAllocationContextForMilestone(input.milestoneId)
        : null;

    if (!context) {
      return { error: "Either allocationId or milestoneId is required" };
    }

    const business = await db.query.businesses.findFirst({
      where: and(
        eq(businesses.id, context.conversation.business_id),
        eq(businesses.profiles_id, userData.user.id),
      ),
    });

    if (!business) {
      return { error: "Only the business can start milestone delivery" };
    }

    if (
      !canProceed(
        context.currentIndex,
        context.orderedAllocations as any,
        context.quote.status,
      )
    ) {
      return { error: "Previous milestone must be released first" };
    }

    const allocationId = context.allocation.tradesafe_allocation_id?.trim();

    if (!context.allocation.tradesafe_transaction_id?.trim() || !allocationId) {
      return {
        error:
          "This allocation has not been started by the buyer yet. Please start the transaction first.",
      };
    }

    const result = await allocationStartDelivery({
      allocationId,
    });

    const now = new Date().toISOString();
    await updateTradeSafeAllocationState({
      milestoneId: context.allocation.milestone_id,
      allocationId: context.allocation.id,
      state: extractMutationState(result),
      startedAt: now,
      lastSyncedAt: now,
    });

    sendMilestoneDeliveryStartedEmails(context.allocation.id).catch(() => null);

    return { success: "Milestone started" };
  } catch (error) {
    console.error("startMilestone error", error);
    return { error: "Failed to start milestone" };
  }
}

export async function completeMilestone(input: {
  allocationId?: string;
  milestoneId?: string;
}) {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const context = input.allocationId
      ? await getAllocationContext(input.allocationId)
      : input.milestoneId
        ? await getOrCreateAllocationContextForMilestone(input.milestoneId)
        : null;

    if (!context) {
      return { error: "Either allocationId or milestoneId is required" };
    }

    const business = await db.query.businesses.findFirst({
      where: and(
        eq(businesses.id, context.conversation.business_id),
        eq(businesses.profiles_id, userData.user.id),
      ),
    });

    if (!business) {
      return { error: "Only the business can complete a milestone" };
    }

    if (
      !canProceed(
        context.currentIndex,
        context.orderedAllocations as any,
        context.quote.status,
      )
    ) {
      return { error: "Previous milestone must be released first" };
    }

    let escrowTransaction = await findEscrowTransactionByMilestoneId(
      context.allocation.milestone_id,
    );

    // If escrow transaction doesn't exist, create it with INITIATED status
    if (!escrowTransaction) {
      escrowTransaction = await createEscrowTransaction({
        transactionKind: "service_milestone",
        buyerId: context.conversation.customer_profile_id,
        sellerId: "",
        businessId: context.conversation.business_id,
        quoteId: context.quote.id,
        milestoneId: context.allocation.milestone_id,
        tradesafeTransactionId:
          context.allocation.tradesafe_transaction_id || "",
        tradesafeAllocationId: context.allocation.tradesafe_allocation_id || "",
        status: "INITIATED",
      });

      if (!escrowTransaction) {
        return { error: "Failed to create escrow transaction" };
      }
    }

    await confirmDelivery({
      transactionId: escrowTransaction.id,
      actorId: userData.user.id,
    });

    const now = new Date().toISOString();
    await db
      .update(service_milestone_allocations)
      .set({
        completed_at: now,
        updated_at: now,
      })
      .where(eq(service_milestone_allocations.id, context.allocation.id));

    await db.insert(service_messages).values({
      conversation_id: context.conversation.id,
      sender_profile_id: userData.user.id,
      sender_role: "BUSINESS",
      body: "A milestone has been marked as delivered and is now awaiting buyer confirmation.",
    });

    sendMilestoneDeliveryCompletedEmails(context.allocation.id).catch(() => null);

    return { success: "Milestone marked complete" };
  } catch (error) {
    console.error("completeMilestone error", error);
    return { error: "Failed to complete milestone" };
  }
}

export async function acceptMilestone(input: { allocationId: string }) {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const context = await getAllocationContext(input.allocationId);

    if (context.conversation.customer_profile_id !== userData.user.id) {
      return { error: "Only the customer can accept a milestone" };
    }

    let escrowTransaction = await findEscrowTransactionByMilestoneId(
      context.allocation.milestone_id,
    );

    // If escrow transaction doesn't exist, create it with INITIATED status
    if (!escrowTransaction) {
      escrowTransaction = await createEscrowTransaction({
        transactionKind: "service_milestone",
        buyerId: context.conversation.customer_profile_id,
        sellerId: "",
        businessId: context.conversation.business_id,
        quoteId: context.quote.id,
        milestoneId: context.allocation.milestone_id,
        tradesafeTransactionId:
          context.allocation.tradesafe_transaction_id || "",
        tradesafeAllocationId: context.allocation.tradesafe_allocation_id || "",
        status: "INITIATED",
      });

      if (!escrowTransaction) {
        return { error: "Failed to create escrow transaction" };
      }
    }

    await acceptDelivery({
      transactionId: escrowTransaction.id,
      actorId: userData.user.id,
    });

    const now = new Date().toISOString();
    await updateTradeSafeAllocationState({
      milestoneId: context.allocation.milestone_id,
      allocationId: context.allocation.id,
      state: TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED,
      releasedAt: now,
      lastSyncedAt: now,
    });

    await db.insert(service_messages).values({
      conversation_id: context.conversation.id,
      sender_profile_id: userData.user.id,
      sender_role: "CUSTOMER",
      body: "The buyer accepted this delivery and the funds were released.",
    });

    sendMilestoneFundsReleasedEmails(context.allocation.id).catch(() => null);

    return { success: "Milestone accepted" };
  } catch (error) {
    console.error("acceptMilestone error", error);
    return { error: "Failed to accept milestone" };
  }
}

export async function disputeMilestone(input: {
  allocationId?: string;
  milestoneId?: string;
  message?: string;
}) {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const context = input.allocationId
      ? await getAllocationContext(input.allocationId)
      : input.milestoneId
        ? await getOrCreateAllocationContextForMilestone(input.milestoneId)
        : null;

    if (!context) {
      return { error: "Either allocationId or milestoneId is required" };
    }

    const isCustomer =
      context.conversation.customer_profile_id === userData.user.id;
    const isBusiness = await isBusinessParticipant(
      context.conversation.business_id,
      userData.user.id,
    );

    if (!isCustomer && !isBusiness) {
      return { error: "Only participants in this conversation can dispute" };
    }

    const escrowTransaction = await findEscrowTransactionByMilestoneId(
      context.allocation.milestone_id,
    );

    if (!escrowTransaction) {
      return { error: "Escrow transaction not found for milestone" };
    }

    const role = isCustomer ? "CUSTOMER" : "BUSINESS";

    await disputeDelivery({
      transactionId: escrowTransaction.id,
      actorId: userData.user.id,
      message: input.message,
    });

    await db.insert(service_messages).values({
      conversation_id: context.conversation.id,
      sender_profile_id: userData.user.id,
      sender_role: role,
      body: `${role} has disputed this milestone delivery. Reason: ${
        input.message?.trim() || "No reason provided"
      }`,
    });

    sendMilestoneDisputedEmails({
      allocationId: context.allocation.id,
      message: input.message,
    }).catch(() => null);

    return { success: "Milestone disputed" };
  } catch (error) {
    console.error("disputeMilestone error", error);
    return { error: "Failed to dispute milestone" };
  }
}

export async function acknowledgeDisputeMilestone(input: {
  allocationId?: string;
  milestoneId?: string;
  message?: string;
}) {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const context = input.allocationId
      ? await getAllocationContext(input.allocationId)
      : input.milestoneId
        ? await getOrCreateAllocationContextForMilestone(input.milestoneId)
        : null;

    if (!context) {
      return { error: "Either allocationId or milestoneId is required" };
    }

    const isBusiness = await isBusinessParticipant(
      context.conversation.business_id,
      userData.user.id,
    );

    if (!isBusiness) {
      return { error: "Only the business can acknowledge a dispute" };
    }

    const escrowTransaction = await findEscrowTransactionByMilestoneId(
      context.allocation.milestone_id,
    );

    if (!escrowTransaction) {
      return { error: "Escrow transaction not found for milestone" };
    }

    if (escrowTransaction.dispute_count >= 3) {
      return {
        error:
          "This dispute has already escalated and can no longer be acknowledged",
      };
    }

    if (!input.message?.trim()) {
      return { error: "A response comment is required" };
    }

    const responseWindowMs = 24 * 60 * 60 * 1000;
    const lastActionAt = new Date(escrowTransaction.last_action_at).getTime();

    if (
      Number.isNaN(lastActionAt) ||
      Date.now() - lastActionAt > responseWindowMs
    ) {
      return {
        error: "The 24 hour dispute response window has expired",
      };
    }

    await db.insert(service_messages).values({
      conversation_id: context.conversation.id,
      sender_profile_id: userData.user.id,
      sender_role: "BUSINESS",
      body: `Seller dispute response: ${input.message.trim()}`,
    });

    await acknowledgeDisputeResolution({
      transactionId: escrowTransaction.id,
      actorId: userData.user.id,
      message: input.message.trim(),
    });

    return {
      success: "Dispute acknowledged and milestone moved to retry",
    };
  } catch (error) {
    console.error("acknowledgeDisputeMilestone error", error);
    return { error: "Failed to acknowledge dispute" };
  }
}

export async function escalateMilestoneToArbitration(input: {
  allocationId?: string;
  milestoneId?: string;
  message?: string;
}) {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const context = input.allocationId
      ? await getAllocationContext(input.allocationId)
      : input.milestoneId
        ? await getOrCreateAllocationContextForMilestone(input.milestoneId)
        : null;

    if (!context) {
      return { error: "Either allocationId or milestoneId is required" };
    }

    const isCustomer =
      context.conversation.customer_profile_id === userData.user.id;
    const isBusiness = await isBusinessParticipant(
      context.conversation.business_id,
      userData.user.id,
    );

    if (!isCustomer && !isBusiness) {
      return { error: "Only participants in this conversation can escalate" };
    }

    const escrowTransaction = await findEscrowTransactionByMilestoneId(
      context.allocation.milestone_id,
    );

    if (!escrowTransaction) {
      return { error: "Escrow transaction not found for milestone" };
    }

    await escalateToArbitration({
      transactionId: escrowTransaction.id,
      actorId: userData.user.id,
      message: input.message,
    });

    const role = isCustomer ? "CUSTOMER" : "BUSINESS";
    await db.insert(service_messages).values({
      conversation_id: context.conversation.id,
      sender_profile_id: userData.user.id,
      sender_role: role,
      body: `${role} escalated this milestone to Survex arbitration.${
        input.message?.trim() ? ` Reason: ${input.message.trim()}` : ""
      }`,
    });

    sendMilestoneDisputedEmails({
      allocationId: context.allocation.id,
      message: input.message,
    }).catch(() => null);

    return { success: "Milestone escalated to Survex arbitration" };
  } catch (error) {
    console.error("escalateMilestoneToArbitration error", error);
    return { error: "Failed to escalate to arbitration" };
  }
}

export async function cancelMilestone(input: {
  allocationId?: string;
  milestoneId?: string;
}) {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const context = input.allocationId
      ? await getAllocationContext(input.allocationId)
      : input.milestoneId
        ? await getOrCreateAllocationContextForMilestone(input.milestoneId)
        : null;

    if (!context) {
      return { error: "Either allocationId or milestoneId is required" };
    }

    const isCustomer =
      context.conversation.customer_profile_id === userData.user.id;
    const isBusiness = await isBusinessParticipant(
      context.conversation.business_id,
      userData.user.id,
    );

    if (!isCustomer && !isBusiness) {
      return { error: "Only participants in this conversation can cancel" };
    }

    const role = isCustomer ? "CUSTOMER" : "BUSINESS";

    if (context.allocation.state === TRADE_SAFE_ALLOCATION_STATES.CREATED) {
      await terminateQuoteLocally({
        quoteId: context.quote.id,
        conversationId: context.conversation.id,
        allocationSequence: context.allocation.sequence_number,
        actorId: userData.user.id,
        role,
      });

      sendMilestoneCancelledEmails(context.allocation.id).catch(() => null);

      return { success: "Quote stopped" };
    }

    const canCancel = canCancelAllocation({
      state: context.allocation.state || "",
      role,
    });

    if (!canCancel) {
      return {
        error: `Cannot cancel milestone in state: ${context.allocation.state}`,
      };
    }

    const escrowTransaction = await findEscrowTransactionByMilestoneId(
      context.allocation.milestone_id,
    );

    if (escrowTransaction) {
      await requestCancel({
        transactionId: escrowTransaction.id,
        actorId: userData.user.id,
      });
    }

    const now = new Date().toISOString();
    await updateTradeSafeAllocationState({
      milestoneId: context.allocation.milestone_id,
      allocationId: context.allocation.id,
      state: TRADE_SAFE_ALLOCATION_STATES.CANCELED,
      cancelledAt: now,
      lastSyncedAt: now,
    });

    await db.insert(service_messages).values({
      conversation_id: context.conversation.id,
      sender_profile_id: userData.user.id,
      sender_role: role,
      body: `${role} has cancelled this milestone.`,
    });

    sendMilestoneCancelledEmails(context.allocation.id).catch(() => null);

    return { success: "Milestone cancelled" };
  } catch (error) {
    console.error("cancelMilestone error", error);
    return { error: "Failed to cancel milestone" };
  }
}
