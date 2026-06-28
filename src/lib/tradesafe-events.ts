import crypto from "crypto";
import { db } from "@/src/db";
import {
  businesses,
  service_milestone_allocations,
  tradesafe_event_logs,
  escrow_transactions,
  service_conversations,
  quotes,
  tradesafe_reconciliation_jobs,
} from "@/src/db/schema";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import {
  TRADE_SAFE_ALLOCATION_STATES,
  isTerminalTradeSafeAllocationState,
  TradeSafeAllocationState,
} from "@/src/lib/milestone-state";
import { updateTradeSafeAllocationState } from "@/src/lib/milestone-state-server";
import { ESCROW_STATUSES } from "@/src/lib/escrow-transactions";
import { allocationStartDelivery } from "@/src/graphql/mutations/allocation-start-delivery";
import { reconciliationJobRepository } from "@/src/domains/tradesafe/repositories/job-repo";

type EventSource = "webhook" | "poll";

type EventInput = {
  payload: unknown;
  source: EventSource;
};

type TradeSafeEventProcessingResult = {
  status: "processed" | "ignored" | "duplicate";
  eventId: string;
  eventType: string;
  allocationId?: string;
  state?: TradeSafeAllocationState;
  nextAllocationStarted?: string;
};

const LOCAL_PROTECTED_ESCROW_STATUSES = new Set<string>([
  ESCROW_STATUSES.DISPUTED,
  ESCROW_STATUSES.AWAITING_SELLER_CANCEL,
  ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE,
  ESCROW_STATUSES.PENDING_CONFIRMATION,
  ESCROW_STATUSES.CANCELLED,
  ESCROW_STATUSES.COMPLETED,
]);

const TERMINAL_REMOTE_STATES = new Set<TradeSafeAllocationState>([
  TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED,
  TRADE_SAFE_ALLOCATION_STATES.CANCELED,
  TRADE_SAFE_ALLOCATION_STATES.REFUNDED,
  TRADE_SAFE_ALLOCATION_STATES.DECLINED,
  TRADE_SAFE_ALLOCATION_STATES.ADMIN_CANCELED,
  TRADE_SAFE_ALLOCATION_STATES.ADMIN_REFUNDED,
  TRADE_SAFE_ALLOCATION_STATES.ABANDONED,
  TRADE_SAFE_ALLOCATION_STATES.LEGAL,
]);

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object") {
    return value as Record<string, unknown>;
  }

  return {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function extractEventId(payload: Record<string, unknown>): string {
  const nestedEvent = asObject(payload.event);
  const nestedData = asObject(payload.data);

  return (
    asString(payload.eventId) ||
    asString(payload.id) ||
    asString(nestedEvent.id) ||
    asString(nestedData.id)
  );
}

function extractEventType(payload: Record<string, unknown>): string {
  const nestedEvent = asObject(payload.event);

  return (
    asString(payload.eventType) ||
    asString(payload.type) ||
    asString(nestedEvent.type) ||
    "unknown"
  );
}

function extractAllocationId(payload: Record<string, unknown>): string {
  const allocation = asObject(payload.allocation);
  const data = asObject(payload.data);
  const nestedAllocation = asObject(data.allocation);

  return (
    asString(payload.allocationId) ||
    asString(allocation["id"]) ||
    asString(nestedAllocation["id"]) ||
    asString(payload.subjectId)
  );
}

function extractTransactionId(payload: Record<string, unknown>): string {
  const tx = asObject(payload.transaction);
  const data = asObject(payload.data);
  const nestedTx = asObject(data.transaction);

  return (
    asString(payload.transactionId) ||
    asString(tx["id"]) ||
    asString(nestedTx["id"]) ||
    ""
  );
}

function extractStateHint(payload: Record<string, unknown>): string {
  const allocation = asObject(payload.allocation);
  const data = asObject(payload.data);
  const nestedAllocation = asObject(data.allocation);

  return (
    asString(payload.state) ||
    asString(payload.allocationState) ||
    asString(allocation["state"]) ||
    asString(nestedAllocation["state"])
  );
}

function normalizeTradeSafeState(
  rawState: string,
): TradeSafeAllocationState | null {
  const normalized = rawState
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_") as TradeSafeAllocationState;

  return Object.values(TRADE_SAFE_ALLOCATION_STATES).includes(normalized)
    ? normalized
    : null;
}

export function mapTradeSafeStateToMilestoneState(
  rawState: string | null | undefined,
): TradeSafeAllocationState | null {
  if (!rawState) {
    return null;
  }

  return normalizeTradeSafeState(rawState);
}

function deriveStateFromEvent(
  eventType: string,
  payload: Record<string, unknown>,
): TradeSafeAllocationState | null {
  const stateHint = extractStateHint(payload);
  const mappedFromState = mapTradeSafeStateToMilestoneState(stateHint);

  if (mappedFromState) {
    return mappedFromState;
  }

  return mapTradeSafeStateToMilestoneState(eventType);
}

async function updateEventLog(
  logId: string,
  update: {
    processingStatus: "processed" | "failed";
    error?: string;
  },
) {
  await db
    .update(tradesafe_event_logs)
    .set({
      processing_status: update.processingStatus,
      error: update.error || "",
      processed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .where(eq(tradesafe_event_logs.id, logId));
}

async function startNextAllocationIfAny(input: {
  quoteId: string;
  currentAllocationId: string;
  currentState: TradeSafeAllocationState;
}): Promise<string | undefined> {
  if (input.currentState !== TRADE_SAFE_ALLOCATION_STATES.DELIVERED) {
    return undefined;
  }

  const orderedAllocations =
    await db.query.service_milestone_allocations.findMany({
      where: eq(service_milestone_allocations.quote_id, input.quoteId),
      orderBy: [asc(service_milestone_allocations.sequence_number)],
    });

  const currentIndex = orderedAllocations.findIndex(
    (allocation) => allocation.id === input.currentAllocationId,
  );

  if (currentIndex < 0) {
    return undefined;
  }

  const next = orderedAllocations[currentIndex + 1];

  if (!next) {
    return undefined;
  }

  if (
    next.state === TRADE_SAFE_ALLOCATION_STATES.INITIATED ||
    next.state === TRADE_SAFE_ALLOCATION_STATES.DELIVERED ||
    next.state === TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED ||
    next.state === TRADE_SAFE_ALLOCATION_STATES.DISPUTED ||
    next.state === TRADE_SAFE_ALLOCATION_STATES.DECLINED ||
    next.state === TRADE_SAFE_ALLOCATION_STATES.CANCELED ||
    !next.tradesafe_allocation_id
  ) {
    return undefined;
  }

  await allocationStartDelivery({
    allocationId: next.tradesafe_allocation_id,
  });

  await updateTradeSafeAllocationState({
    milestoneId: next.milestone_id,
    allocationId: next.id,
    state: TRADE_SAFE_ALLOCATION_STATES.INITIATED,
    startedAt: new Date().toISOString(),
    lastSyncedAt: new Date().toISOString(),
  });

  return next.id;
}

export async function processTradeSafeEvent(
  input: EventInput,
): Promise<TradeSafeEventProcessingResult> {
  const payloadObject = asObject(input.payload);

  const eventType = extractEventType(payloadObject);
  const allocationId = extractAllocationId(payloadObject);
  const eventId =
    extractEventId(payloadObject) ||
    `${input.source}:${eventType}:${allocationId}:${Date.now()}`;

  const inserted = await db
    .insert(tradesafe_event_logs)
    .values({
      event_id: eventId,
      event_type: eventType,
      source: input.source,
      payload: payloadObject,
      processing_status: "pending",
      error: "",
    })
    .returning({ id: tradesafe_event_logs.id });

  const logId = inserted[0]?.id;

  if (!logId) {
    throw new Error("Failed to create TradeSafe event log row");
  }

  try {
    const duplicate = await db.query.tradesafe_event_logs.findFirst({
      where: and(
        eq(tradesafe_event_logs.event_id, eventId),
        eq(tradesafe_event_logs.processing_status, "processed"),
        eq(tradesafe_event_logs.error, ""),
        ne(tradesafe_event_logs.id, logId),
      ),
      orderBy: [desc(tradesafe_event_logs.created_at)],
    });

    if (duplicate) {
      await updateEventLog(logId, {
        processingStatus: "processed",
        error: "duplicate_ignored",
      });

      return {
        status: "duplicate",
        eventId,
        eventType,
        allocationId,
      };
    }

    const duplicateProcessed = await db.query.tradesafe_event_logs.findFirst({
      where: and(
        eq(tradesafe_event_logs.event_id, eventId),
        eq(tradesafe_event_logs.processing_status, "processed"),
        eq(tradesafe_event_logs.error, ""),
      ),
      orderBy: [desc(tradesafe_event_logs.created_at)],
    });

    if (duplicateProcessed) {
      await updateEventLog(logId, {
        processingStatus: "processed",
        error: "duplicate_ignored",
      });

      return {
        status: "duplicate",
        eventId,
        eventType,
        allocationId,
      };
    }

    const nextState = deriveStateFromEvent(eventType, payloadObject);
    const syncedAt = new Date().toISOString();

    if (!nextState || !allocationId) {
      await updateEventLog(logId, {
        processingStatus: "processed",
        error: "ignored_no_state_or_allocation",
      });

      return {
        status: "ignored",
        eventId,
        eventType,
        allocationId,
      };
    }

    let allocation = null;
    if (allocationId) {
      allocation = await db.query.service_milestone_allocations.findFirst({
        where: eq(
          service_milestone_allocations.tradesafe_allocation_id,
          allocationId,
        ),
      });
    }

    // If allocation not found by remote allocation id, attempt to map by
    // transaction id via the reconciliation job's dedicated transaction_id field.
    if (!allocation) {
      const transactionId = extractTransactionId(payloadObject);
      if (transactionId) {
        const job = await db.query.tradesafe_reconciliation_jobs.findFirst({
          where: eq(
            tradesafe_reconciliation_jobs.transaction_id,
            transactionId,
          ),
        });

        if (job) {
          allocation = await db.query.service_milestone_allocations.findFirst({
            where: eq(service_milestone_allocations.id, job.allocation_id),
          });
        }
      }
    }

    if (!allocation) {
      await updateEventLog(logId, {
        processingStatus: "processed",
        error: "ignored_allocation_not_found",
      });

      return {
        status: "ignored",
        eventId,
        eventType,
        allocationId,
        state: nextState,
      };
    }

    let nextAllocationStarted: string | undefined;

    // If this is the first time we've seen the remote ids for this allocation,
    // persist the TradeSafe transaction and allocation ids and create the escrow row.
    const remoteTransactionId = extractTransactionId(payloadObject) || "";
    const remoteAllocationId = extractAllocationId(payloadObject) || "";

    if (
      allocation &&
      (!allocation.tradesafe_transaction_id ||
        !allocation.tradesafe_allocation_id)
    ) {
      try {
        const now = new Date().toISOString();
        await db.transaction(async (tx) => {
          await tx
            .update(service_milestone_allocations)
            .set({
              tradesafe_transaction_id:
                remoteTransactionId ||
                allocation.tradesafe_transaction_id ||
                "",
              tradesafe_allocation_id:
                remoteAllocationId || allocation.tradesafe_allocation_id || "",
              last_synced_at: now,
              updated_at: now,
            })
            .where(eq(service_milestone_allocations.id, allocation.id));

          // Ensure escrow transaction exists once remote ids are known
          const existingEscrow = await tx.query.escrow_transactions.findFirst({
            where: eq(
              escrow_transactions.milestone_id,
              allocation.milestone_id,
            ),
          });

          if (!existingEscrow) {
            const relatedQuote = await tx.query.quotes.findFirst({
              where: eq(quotes.id, allocation.quote_id),
            });

            const relatedConversation = relatedQuote
              ? await tx.query.service_conversations.findFirst({
                  where: eq(
                    service_conversations.id,
                    relatedQuote.conversation_id,
                  ),
                })
              : null;

            const relatedBusiness = relatedConversation
              ? await tx.query.businesses.findFirst({
                  where: eq(businesses.id, relatedConversation.business_id),
                })
              : null;

            const buyerId = relatedConversation?.customer_profile_id || "";
            const sellerId = relatedBusiness?.profiles_id || "";
            const businessId = relatedConversation?.business_id || "";

            if (!buyerId || !sellerId || !businessId) {
              throw new Error(
                `Missing buyer or seller profile for milestone allocation ${allocation.id}`,
              );
            }

            await tx.insert(escrow_transactions).values({
              transaction_kind: "service_milestone",
              buyer_id: buyerId,
              seller_id: sellerId,
              business_id: businessId,
              quote_id: allocation.quote_id,
              milestone_id: allocation.milestone_id,
              tradesafe_transaction_id: remoteTransactionId || "",
              tradesafe_allocation_id: remoteAllocationId || "",
              status: ESCROW_STATUSES.INITIATED,
            });
          }
        });
      } catch (persistErr) {
        console.error(
          "Failed to persist remote TradeSafe ids for allocation",
          allocation.id,
          persistErr,
        );
      }
    }

    if (allocation.state !== nextState) {
      if (
        isTerminalTradeSafeAllocationState(allocation.state) &&
        !isTerminalTradeSafeAllocationState(nextState)
      ) {
        await updateEventLog(logId, {
          processingStatus: "processed",
          error: "ignored_terminal_allocation",
        });

        return {
          status: "ignored",
          eventId,
          eventType,
          allocationId,
          state: allocation.state as TradeSafeAllocationState,
          nextAllocationStarted,
        };
      }

      const escrowRow = await db.query.escrow_transactions.findFirst({
        where: eq(escrow_transactions.milestone_id, allocation.milestone_id),
      });

      if (
        escrowRow &&
        LOCAL_PROTECTED_ESCROW_STATUSES.has(escrowRow.status) &&
        !TERMINAL_REMOTE_STATES.has(nextState)
      ) {
        await updateEventLog(logId, {
          processingStatus: "processed",
          error: "",
        });

        return {
          status: "processed",
          eventId,
          eventType,
          allocationId,
          state: allocation.state as TradeSafeAllocationState,
          nextAllocationStarted,
        };
      }

      await updateTradeSafeAllocationState({
        milestoneId: allocation.milestone_id,
        allocationId: allocation.id,
        state: nextState,
        startedAt:
          nextState === TRADE_SAFE_ALLOCATION_STATES.INITIATED
            ? syncedAt
            : undefined,
        releasedAt:
          nextState === TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED
            ? syncedAt
            : undefined,
        cancelledAt:
          nextState === TRADE_SAFE_ALLOCATION_STATES.CANCELED ||
          nextState === TRADE_SAFE_ALLOCATION_STATES.REFUNDED ||
          nextState === TRADE_SAFE_ALLOCATION_STATES.DECLINED ||
          nextState === TRADE_SAFE_ALLOCATION_STATES.ADMIN_CANCELED ||
          nextState === TRADE_SAFE_ALLOCATION_STATES.ADMIN_REFUNDED ||
          nextState === TRADE_SAFE_ALLOCATION_STATES.ABANDONED
            ? syncedAt
            : undefined,
        lastSyncedAt: syncedAt,
      });
      // Enqueue reconciliation jobs for delayed actions when appropriate
      try {
        const quoteRow = await db.query.quotes.findFirst({
          where: eq(quotes.id, allocation.quote_id),
        });

        // When seller marks delivered, schedule auto-accept after 24h
        if (nextState === TRADE_SAFE_ALLOCATION_STATES.PENDING_CONFIRMATION) {
          await reconciliationJobRepository.createJobWithType({
            allocationId: allocation.id,
            transactionId: remoteTransactionId,
            tradeSafeAllocationId: remoteAllocationId,
            quoteId: allocation.quote_id,
            delayMs: 24 * 60 * 60 * 1000,
            jobType: "auto_accept_delivery",
          });
        }

        // When disputed, schedule auto-cancel after 24h (unless escalation)
        if (nextState === TRADE_SAFE_ALLOCATION_STATES.DISPUTED) {
          const escrowRow = await db.query.escrow_transactions.findFirst({
            where: eq(
              escrow_transactions.milestone_id,
              allocation.milestone_id,
            ),
          });

          if (!escrowRow || (escrowRow && escrowRow.dispute_count < 3)) {
            await reconciliationJobRepository.createJobWithType({
              allocationId: allocation.id,
              transactionId: remoteTransactionId,
              tradeSafeAllocationId: remoteAllocationId,
              quoteId: allocation.quote_id,
              delayMs: 24 * 60 * 60 * 1000,
              jobType: "auto_cancel_disputed",
            });
          } else {
            // If dispute_count >= 3 escalate immediately (freeze funds)
            await db
              .update(escrow_transactions)
              .set({
                status: "FUNDS_FROZEN_FOR_DISPUTE",
                updated_at: new Date().toISOString(),
              })
              .where(eq(escrow_transactions.id, escrowRow.id));
          }
        }
      } catch (enqueueErr) {
        console.error("Failed to enqueue reconciliation job", enqueueErr);
      }
    } else {
      await updateTradeSafeAllocationState({
        milestoneId: allocation.milestone_id,
        allocationId: allocation.id,
        state: nextState,
        lastSyncedAt: syncedAt,
      });
    }

    await updateEventLog(logId, {
      processingStatus: "processed",
      error: "",
    });

    return {
      status: "processed",
      eventId,
      eventType,
      allocationId,
      state: nextState,
      nextAllocationStarted,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to process event";

    await updateEventLog(logId, {
      processingStatus: "failed",
      error: message,
    });

    throw error;
  }
}

export function verifyTradeSafeWebhookSignature(input: {
  rawBody: string;
  signature: string;
  timestamp: string;
}) {
  const webhookSecret = process.env.TRADESAFE_WEBHOOK_SECRET || "";

  if (!webhookSecret) {
    // Fail closed: a missing secret must NEVER accept unsigned webhooks in
    // production (that would let anyone drive escrow state). Allow only in
    // non-production environments to keep local development/testing usable.
    if (process.env.NODE_ENV === "production") {
      console.error(
        "[TradeSafe] TRADESAFE_WEBHOOK_SECRET is not set — rejecting webhook in production.",
      );
      return false;
    }

    console.warn(
      "[TradeSafe] TRADESAFE_WEBHOOK_SECRET is not set — accepting webhook in non-production only. Set the secret before deploying.",
    );
    return true;
  }

  if (!input.signature || !input.timestamp) {
    return false;
  }

  const normalizedSignature = input.signature.startsWith("sha256=")
    ? input.signature.slice(7)
    : input.signature;

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${input.timestamp}.${input.rawBody}`)
    .digest("hex");

  const providedBuffer = Buffer.from(normalizedSignature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
}
