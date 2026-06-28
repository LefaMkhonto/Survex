"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  businesses,
  orders,
  quotes,
  service_conversations,
  service_milestone_allocations,
  reviews,
} from "@/src/db/schema";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { reviewSchema } from "@/validation/reviews";
import { isQuoteInactiveForReview } from "@/src/lib/quote-review";

/**
 * Submit a review for a completed transaction (buyer-only in v1)
 * Enforces transaction-lock constraints:
 * - Transaction must be completed
 * - Only one review per reviewer per transaction
 */
export const submitReview = async (values: {
  transactionType: "product" | "service";
  transactionId: string;
  rating: number;
  comment?: string;
}): Promise<{ success?: string; error?: string }> => {
  const validatedFields = reviewSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid review data" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    let businessId: string | null = null;
    let isCompleted = false;

    // Check transaction and completion status
    if (validatedFields.data.transactionType === "product") {
      const order = await db.query.orders.findFirst({
        where: eq(orders.id, validatedFields.data.transactionId),
      });

      if (!order) {
        return { error: "Order not found" };
      }

      // Allow reviews once funds have been released (funds_released) or order is completed
      if (order.status !== "completed" && order.status !== "funds_released") {
        return {
          error: "Can only review orders where funds have been released",
        };
      }

      if (order.profile_id !== authData.user.id) {
        return { error: "Only the buyer can review this transaction" };
      }

      businessId = order.business_id;
      isCompleted = true;
    } else if (validatedFields.data.transactionType === "service") {
      const quote = await db.query.quotes.findFirst({
        where: eq(quotes.id, validatedFields.data.transactionId),
      });

      if (!quote) {
        return { error: "Quote not found" };
      }

      const allocations = await db.query.service_milestone_allocations.findMany(
        {
          where: eq(service_milestone_allocations.quote_id, quote.id),
        },
      );

      if (
        !isQuoteInactiveForReview({
          status: quote.status,
          allocations,
        })
      ) {
        return {
          error: "Quote must be inactive before leaving a review",
        };
      }

      // Get business_id from quote's conversation
      const conversation = await db.query.service_conversations.findFirst({
        where: eq(service_conversations.id, quote.conversation_id),
      });

      if (!conversation) {
        return { error: "Conversation not found" };
      }

      if (conversation.customer_profile_id !== authData.user.id) {
        return { error: "Only the buyer can review this transaction" };
      }

      businessId = conversation.business_id;
      isCompleted = true;
    }

    if (!isCompleted || !businessId) {
      return {
        error: "Transaction is not eligible for review",
      };
    }

    const businessRecord = await db.query.businesses.findFirst({
      where: eq(businesses.id, businessId),
    });

    if (!businessRecord?.profiles_id) {
      return { error: "Review target not found" };
    }

    const reviewData = {
      rating: validatedFields.data.rating,
      comment: validatedFields.data.comment || "",
    };

    // Update an existing review when one already exists for this transaction.
    const existingReview = await db.query.reviews.findFirst({
      where: and(
        eq(reviews.transaction_type, validatedFields.data.transactionType),
        eq(reviews.transaction_id, validatedFields.data.transactionId),
        eq(reviews.reviewer_profile_id, authData.user.id),
      ),
    });

    if (existingReview) {
      await db
        .update(reviews)
        .set(reviewData)
        .where(
          and(
            eq(reviews.id, existingReview.id),
            eq(reviews.reviewer_profile_id, authData.user.id),
          ),
        );

      revalidatePath("/dashboard/analytics");
      revalidatePath("/customer-dashboard");

      return { success: "Review updated successfully" };
    }

    await db.insert(reviews).values({
      transaction_type: validatedFields.data.transactionType,
      transaction_id: validatedFields.data.transactionId,
      business_id: businessId,
      reviewer_profile_id: authData.user.id,
      reviewee_profile_id: businessRecord.profiles_id,
      ...reviewData,
      created_at: new Date().toISOString(),
    });

    revalidatePath("/dashboard/analytics");
    revalidatePath("/customer-dashboard");

    return { success: "Review submitted successfully" };
  } catch (error) {
    console.error("submitReview error", error);
    return { error: "Failed to submit review" };
  }
};
