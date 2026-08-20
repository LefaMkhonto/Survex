"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  businesses,
  quote_line_items,
  quotes,
  service_conversations,
  service_messages,
  service_milestones,
} from "@/src/db/schema";
import { and, eq } from "drizzle-orm";
import { createQuoteSchema } from "@/validation/quote";
import { revalidatePath } from "next/cache";
import { sendQuoteSentToBuyer } from "@/lib/email/send-email";

function toFixedNumber(value: number): string {
  return value.toFixed(2);
}

function toCents(value: number): number {
  return Math.round(value * 100);
}

export const createQuote = async (values: {
  conversationId: string;
  notes?: string;
  terms?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  lineItems: Array<{
    description: string;
    amount?: number;
    quantity?: number;
    unitPrice?: number;
    displayOrder?: number;
  }>;
  milestones: Array<{
    title: string;
    description?: string;
    percentage?: number;
    amount?: number;
    expectedDate?: string;
    displayOrder?: number;
  }>;
}): Promise<{ success?: string; error?: string; quoteId?: string }> => {
  const validatedFields = createQuoteSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid quote payload" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const conversation = await db.query.service_conversations.findFirst({
      where: eq(service_conversations.id, validatedFields.data.conversationId),
    });

    if (!conversation) {
      return { error: "Conversation not found" };
    }

    const business = await db.query.businesses.findFirst({
      where: and(
        eq(businesses.id, conversation.business_id),
        eq(businesses.profiles_id, authData.user.id),
      ),
    });

    if (!business) {
      return { error: "Only the business owner can create quotes" };
    }

    const normalizedLineItems = validatedFields.data.lineItems.map((item) => {
      const hasDetailedPricing =
        typeof item.quantity === "number" && typeof item.unitPrice === "number";

      const quantity = hasDetailedPricing ? item.quantity! : 1;
      const unitPrice = hasDetailedPricing ? item.unitPrice! : item.amount || 0;
      const lineTotal = hasDetailedPricing
        ? quantity * unitPrice
        : item.amount || 0;

      return {
        ...item,
        quantity,
        unitPrice,
        lineTotal,
      };
    });

    const subtotal = normalizedLineItems.reduce(
      (sum, item) => sum + item.lineTotal,
      0,
    );

    const normalizedMilestones = validatedFields.data.milestones.map(
      (milestone) => {
        if (typeof milestone.amount === "number") {
          return {
            ...milestone,
            amount: milestone.amount,
            percentage:
              subtotal > 0
                ? Number(((milestone.amount / subtotal) * 100).toFixed(2))
                : 0,
          };
        }

        if (typeof milestone.percentage === "number") {
          const amount = Number(
            ((subtotal * milestone.percentage) / 100).toFixed(2),
          );
          return {
            ...milestone,
            amount,
            percentage: milestone.percentage,
          };
        }

        return {
          ...milestone,
          amount: 0,
          percentage: 0,
        };
      },
    );

    const subtotalCents = toCents(subtotal);
    const milestoneTotalCents = normalizedMilestones.reduce(
      (sum, milestone) => sum + toCents(milestone.amount),
      0,
    );

    const milestoneBelowMinimum = normalizedMilestones.find(
      (milestone) => milestone.amount < 50,
    );

    if (milestoneBelowMinimum) {
      return { error: "Each milestone must be at least R50" };
    }

    if (subtotalCents !== milestoneTotalCents) {
      return { error: "Milestone amounts must equal quote total" };
    }

    const quoteId = await db.transaction(async (tx) => {
      const quoteRows = await tx
        .insert(quotes)
        .values({
          conversation_id: conversation.id,
          created_by_profile_id: authData.user.id,
          status: "pending",
          subtotal: toFixedNumber(subtotal),
          total: toFixedNumber(subtotal),
          notes: validatedFields.data.notes || "",
          terms: validatedFields.data.terms || "",
          scheduled_start: validatedFields.data.scheduledStart || null,
          scheduled_end: validatedFields.data.scheduledEnd || null,
          updated_at: new Date().toISOString(),
        })
        .returning({ id: quotes.id });

      const createdQuote = quoteRows[0];

      await tx.insert(quote_line_items).values(
        normalizedLineItems.map((lineItem, index) => ({
          quote_id: createdQuote.id,
          description: lineItem.description,
          quantity: toFixedNumber(lineItem.quantity),
          unit_price: toFixedNumber(lineItem.unitPrice),
          line_total: toFixedNumber(lineItem.lineTotal),
          amount: toFixedNumber(lineItem.lineTotal),
          display_order: lineItem.displayOrder ?? index,
        })),
      );

      await tx.insert(service_milestones).values(
        normalizedMilestones.map((milestone, index) => ({
          quote_id: createdQuote.id,
          title: milestone.title,
          description: milestone.description || "",
          percentage: toFixedNumber(milestone.percentage),
          amount: toFixedNumber(milestone.amount),
          expected_date: milestone.expectedDate || null,
          status: "pending",
          display_order: milestone.displayOrder ?? index,
          updated_at: new Date().toISOString(),
        })),
      );

      await tx.insert(service_messages).values({
        conversation_id: conversation.id,
        sender_profile_id: authData.user.id,
        sender_role: "BUSINESS",
        body: "A quote has been sent. Please review and accept or decline.",
      });

      await tx
        .update(service_conversations)
        .set({
          latest_message_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .where(eq(service_conversations.id, conversation.id));

      return createdQuote.id;
    });

    revalidatePath("/dashboard/quotes");
    revalidatePath("/dashboard/chats");
    revalidatePath("/customer-dashboard");

    sendQuoteSentToBuyer(quoteId).catch(() => null);

    return { success: "Quote created", quoteId };
  } catch (error) {
    console.error("createQuote error", error);
    return { error: "Failed to create quote" };
  }
};
