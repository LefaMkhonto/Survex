"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  quotes,
  service_conversations,
  service_messages,
  service_milestone_allocations,
  service_milestones,
} from "@/src/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { respondToQuoteSchema } from "@/validation/quote";
import { createTradeSafeTransactionForQuote } from "@/src/lib/service-tradesafe";
import { TRADE_SAFE_ALLOCATION_STATES } from "@/src/lib/milestone-state";
import { isQuoteAcceptanceAllowed } from "@/src/lib/tradesafe-policy";
import { reconciliationJobRepository } from "@/src/domains/tradesafe/repositories/job-repo";
import { revalidatePath } from "next/cache";
import {
  sendQuoteAcceptedEmails,
  sendQuoteDeclinedEmails,
} from "@/lib/email/send-email";

export const respondToQuote = async (values: {
  quoteId: string;
  action: "ACCEPT" | "DECLINE" | "REQUEST_CHANGES";
  message?: string;
}): Promise<{ success?: string; error?: string; checkoutLink?: string }> => {
  const validatedFields = respondToQuoteSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid quote response payload" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const quote = await db.query.quotes.findFirst({
      where: eq(quotes.id, validatedFields.data.quoteId),
    });

    if (!quote) {
      return { error: "Quote not found" };
    }

    const conversation = await db.query.service_conversations.findFirst({
      where: eq(service_conversations.id, quote.conversation_id),
    });

    if (!conversation) {
      return { error: "Conversation not found" };
    }

    if (conversation.customer_profile_id !== authData.user.id) {
      return { error: "Only the customer can respond to this quote" };
    }

    if (
      validatedFields.data.action === "DECLINE" ||
      validatedFields.data.action === "REQUEST_CHANGES"
    ) {
      if (quote.status === "declined") {
        return { success: "Quote already declined" };
      }

      await db.transaction(async (tx) => {
        await tx
          .update(quotes)
          .set({
            status:
              validatedFields.data.action === "REQUEST_CHANGES"
                ? "pending"
                : "declined",
            declined_at:
              validatedFields.data.action === "REQUEST_CHANGES"
                ? null
                : new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .where(eq(quotes.id, quote.id));

        await tx.insert(service_messages).values({
          conversation_id: conversation.id,
          sender_profile_id: authData.user.id,
          sender_role: "CUSTOMER",
          body:
            validatedFields.data.action === "REQUEST_CHANGES"
              ? validatedFields.data.message ||
                "Customer requested quote changes."
              : "Quote declined.",
        });

        await tx
          .update(service_conversations)
          .set({
            latest_message_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .where(eq(service_conversations.id, conversation.id));
      });

      revalidatePath("/dashboard/quotes");
      revalidatePath("/dashboard/chats");
      revalidatePath("/customer-dashboard");

      if (validatedFields.data.action === "DECLINE") {
        sendQuoteDeclinedEmails(quote.id).catch(() => null);
      }

      return {
        success:
          validatedFields.data.action === "REQUEST_CHANGES"
            ? "Changes requested"
            : "Quote declined",
      };
    }

    if (quote.status === "accepted") {
      return {
        success: "Quote already accepted",
        checkoutLink: quote.tradesafe_checkout_link || undefined,
      };
    }

    // POLICY ENFORCEMENT: In-app acceptance only allowed in HYBRID_INTERNAL mode
    // STRICT_EXTERNAL mode requires TradeSafe email acceptance flow
    if (!isQuoteAcceptanceAllowed()) {
      return {
        error:
          "Quote acceptance must be completed via TradeSafe email. You will receive an acceptance link in your email.",
      };
    }

    const tradeSafeResult = await createTradeSafeTransactionForQuote(quote.id);

    const milestones = await db.query.service_milestones.findMany({
      where: eq(service_milestones.quote_id, quote.id),
      orderBy: [asc(service_milestones.display_order)],
    });

    if (milestones.length === 0) {
      return { error: "No milestones found for quote" };
    }

    const firstMilestone = milestones[0];
    const existingFirstAllocation =
      await db.query.service_milestone_allocations.findFirst({
        where: and(
          eq(service_milestone_allocations.quote_id, quote.id),
          eq(service_milestone_allocations.milestone_id, firstMilestone.id),
        ),
      });
    const firstAllocationState = TRADE_SAFE_ALLOCATION_STATES.PAYMENT_PENDING;

    await db.transaction(async (tx) => {
      // Update quote with checkout link only; remote TradeSafe ids are
      // intentionally deferred until success callback confirmation.
      await tx
        .update(quotes)
        .set({
          status: "accepted",
          accepted_at: new Date().toISOString(),
          tradesafe_checkout_link: tradeSafeResult.checkoutLink,
          updated_at: new Date().toISOString(),
        })
        .where(eq(quotes.id, quote.id));

      // Create or refresh the first milestone allocation entry without remote ids.
      if (existingFirstAllocation) {
        await tx
          .update(service_milestone_allocations)
          .set({
            quote_id: quote.id,
            sequence_number: 0,
            tradesafe_transaction_id: "",
            tradesafe_allocation_id: "",
            amount: firstMilestone.amount,
            description: firstMilestone.description || firstMilestone.title,
            metadata: {
              milestoneTitle: firstMilestone.title,
              milestoneDescription: firstMilestone.description || "",
              expectedDate: firstMilestone.expected_date || null,
            },
            state: firstAllocationState,
            last_synced_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .where(
            eq(service_milestone_allocations.id, existingFirstAllocation.id),
          );
      } else {
        await tx.insert(service_milestone_allocations).values({
          milestone_id: firstMilestone.id,
          quote_id: quote.id,
          sequence_number: 0,
          tradesafe_transaction_id: "",
          tradesafe_allocation_id: "",
          amount: firstMilestone.amount,
          description: firstMilestone.description || firstMilestone.title,
          metadata: {
            milestoneTitle: firstMilestone.title,
            milestoneDescription: firstMilestone.description || "",
            expectedDate: firstMilestone.expected_date || null,
          },
          state: firstAllocationState,
          last_synced_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      // Update status ONLY for the first milestone
      await tx
        .update(service_milestones)
        .set({
          status: firstAllocationState,
          updated_at: new Date().toISOString(),
        })
        .where(eq(service_milestones.id, firstMilestone.id));

      // Create placeholder allocations for remaining milestones (no transaction yet)
      const subsequentMilestones = milestones.slice(1);
      for (let i = 0; i < subsequentMilestones.length; i++) {
        const milestone = subsequentMilestones[i];
        const sequenceNumber = i + 1;

        const existingAllocation =
          await tx.query.service_milestone_allocations.findFirst({
            where: and(
              eq(service_milestone_allocations.quote_id, quote.id),
              eq(service_milestone_allocations.milestone_id, milestone.id),
            ),
          });

        if (!existingAllocation) {
          await tx.insert(service_milestone_allocations).values({
            milestone_id: milestone.id,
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
            last_synced_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }

        // Update status for subsequent milestone
        await tx
          .update(service_milestones)
          .set({
            status: TRADE_SAFE_ALLOCATION_STATES.CREATED,
            updated_at: new Date().toISOString(),
          })
          .where(eq(service_milestones.id, milestone.id));
      }

      await tx.insert(service_messages).values({
        conversation_id: conversation.id,
        sender_profile_id: authData.user.id,
        sender_role: "CUSTOMER",
        body: "Quote accepted. TradeSafe checkout has been initiated for the first milestone.",
      });

      await tx
        .update(service_conversations)
        .set({
          latest_message_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .where(eq(service_conversations.id, conversation.id));
    });

    revalidatePath("/dashboard/quotes");
    revalidatePath("/dashboard/chats");
    revalidatePath("/dashboard/milestones");
    revalidatePath("/customer-dashboard");

    sendQuoteAcceptedEmails(quote.id).catch(() => null);

    const firstAllocationRecord =
      await db.query.service_milestone_allocations.findFirst({
        where: and(
          eq(service_milestone_allocations.quote_id, quote.id),
          eq(service_milestone_allocations.milestone_id, firstMilestone.id),
        ),
      });

    if (!firstAllocationRecord?.id) {
      return { error: "Failed to create milestone allocation" };
    }

    await reconciliationJobRepository.createJob({
      allocationId: firstAllocationRecord.id,
      transactionId: tradeSafeResult.transactionId,
      tradeSafeAllocationId: "",
      quoteId: quote.id,
      delayMs: 0,
    });

    return {
      success: "Quote accepted",
      checkoutLink: tradeSafeResult.checkoutLink || undefined,
    };
  } catch (error) {
    console.error("respondToQuote error", error);
    if (error instanceof Error) {
      if (
        error.message.includes("TradeSafe") ||
        error.message.includes("token")
      ) {
        return { error: error.message };
      }
    }
    return { error: "Failed to update quote status" };
  }
};
