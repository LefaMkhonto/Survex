import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/src/db";
import {
  businesses,
  quote_line_items,
  quotes,
  reviews,
  service_conversations,
  service_milestone_allocations,
  service_milestones,
} from "@/src/db/schema";
import { syncTradeSafeAllocationStates } from "@/src/lib/tradesafe-sync";

async function getCurrentUserId() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {},
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user?.id || null;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const conversationId = request.nextUrl.searchParams.get("conversationId");

    if (!conversationId) {
      return NextResponse.json(
        { error: "conversationId is required" },
        { status: 400 },
      );
    }

    const conversation = await db.query.service_conversations.findFirst({
      where: eq(service_conversations.id, conversationId),
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, conversation.business_id),
    });

    const isAllowed =
      conversation.customer_profile_id === userId ||
      business?.profiles_id === userId;

    if (!isAllowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const quoteRows = await db.query.quotes.findMany({
      where: eq(quotes.conversation_id, conversationId),
      orderBy: [desc(quotes.created_at)],
    });

    const quoteIds = quoteRows.map((quote) => quote.id);
    const reviewRows =
      quoteIds.length > 0
        ? await db.query.reviews.findMany({
            where: and(
              eq(reviews.transaction_type, "service"),
              eq(reviews.reviewer_profile_id, userId),
              inArray(reviews.transaction_id, quoteIds),
            ),
          })
        : [];
    const reviewByQuoteId = new Map(
      reviewRows.map((review) => [review.transaction_id, review]),
    );
    const allocationRowsForSync =
      quoteIds.length > 0
        ? await db.query.service_milestone_allocations.findMany({
            where: inArray(service_milestone_allocations.quote_id, quoteIds),
          })
        : [];

    const transactionIds = Array.from(
      new Set(
        [
          ...quoteRows.map((quote) =>
            (quote.tradesafe_transaction_id || "").trim(),
          ),
          ...allocationRowsForSync.map((allocation) =>
            (allocation.tradesafe_transaction_id || "").trim(),
          ),
        ].filter(Boolean),
      ),
    );

    if (transactionIds.length > 0) {
      try {
        await syncTradeSafeAllocationStates({ transactionIds });
      } catch (error) {
        console.error("Failed to sync TradeSafe allocation states:", error);
      }
    }

    const quotesWithAllocations = await Promise.all(
      quoteRows.map(async (quote) => {
        const [lineItems, milestones, allocations] = await Promise.all([
          db.query.quote_line_items.findMany({
            where: eq(quote_line_items.quote_id, quote.id),
            orderBy: [asc(quote_line_items.display_order)],
          }),
          db.query.service_milestones.findMany({
            where: eq(service_milestones.quote_id, quote.id),
            orderBy: [asc(service_milestones.display_order)],
          }),
          db.query.service_milestone_allocations.findMany({
            where: eq(service_milestone_allocations.quote_id, quote.id),
            orderBy: [asc(service_milestone_allocations.sequence_number)],
          }),
        ]);

        const review = reviewByQuoteId.get(quote.id);

        return {
          ...quote,
          reviewSubmitted: Boolean(review),
          review: review
            ? {
                id: review.id,
                rating: review.rating,
                comment: review.comment || "",
              }
            : null,
          lineItems,
          milestones,
          allocations: allocations.map((allocation) => ({
            ...allocation,
            allocationId: allocation.tradesafe_allocation_id,
            transactionId: allocation.tradesafe_transaction_id,
            orderIndex: allocation.sequence_number,
            completedAt: allocation.completed_at,
            lastSyncedAt: allocation.last_synced_at,
            deadline: allocation.completed_at
              ? new Date(
                  new Date(allocation.completed_at).getTime() +
                    24 * 60 * 60 * 1000,
                ).toISOString()
              : null,
          })),
        };
      }),
    );

    return NextResponse.json({
      conversationId,
      quotes: quotesWithAllocations,
    });
  } catch (error) {
    console.error("GET /api/service/allocations error", error);
    return NextResponse.json(
      { error: "Failed to fetch allocations" },
      { status: 500 },
    );
  }
}
