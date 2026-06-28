import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { desc, eq } from "drizzle-orm";
import { db } from "@/src/db";
import {
  businesses,
  listing,
  profiles,
  quotes,
  service_conversations,
  service_milestones,
} from "@/src/db/schema";

export async function GET() {
  try {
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

    if (!user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, user.id),
    });

    if (!business) {
      return NextResponse.json(
        { error: "Business profile not found" },
        { status: 404 },
      );
    }

    const conversations = await db.query.service_conversations.findMany({
      where: eq(service_conversations.business_id, business.id),
      orderBy: [desc(service_conversations.updated_at)],
    });

    const events = [] as Array<{
      id: string;
      title: string;
      amount: string;
      status: string;
      expectedDate: string | null;
      quoteId: string;
      conversationId: string;
      listingTitle: string;
      customerId: string;
      customerName: string;
    }>;

    for (const conversation of conversations) {
      const listingRecord = await db.query.listing.findFirst({
        where: eq(listing.id, conversation.listing_id),
      });

      const customerProfile = await db.query.profiles.findFirst({
        where: eq(profiles.id, conversation.customer_profile_id),
      });

      const quoteRows = await db.query.quotes.findMany({
        where: eq(quotes.conversation_id, conversation.id),
      });

      for (const quote of quoteRows) {
        const quoteMilestones = await db.query.service_milestones.findMany({
          where: eq(service_milestones.quote_id, quote.id),
        });

        events.push(
          ...quoteMilestones.map((milestone) => ({
            id: milestone.id,
            title: milestone.title,
            amount: milestone.amount,
            status: milestone.status,
            expectedDate: milestone.expected_date || null,
            quoteId: quote.id,
            conversationId: conversation.id,
            listingTitle: listingRecord?.title || "Unknown service",
            customerId: conversation.customer_profile_id,
            customerName:
              customerProfile?.name || conversation.customer_profile_id,
          })),
        );
      }
    }

    return NextResponse.json({ events });
  } catch (error) {
    console.error("Error fetching dashboard milestones data:", error);
    return NextResponse.json(
      { error: "Failed to fetch milestones data" },
      { status: 500 },
    );
  }
}
