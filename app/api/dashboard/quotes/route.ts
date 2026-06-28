import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { desc, eq, inArray } from "drizzle-orm";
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

    const conversationRows = await db.query.service_conversations.findMany({
      where: eq(service_conversations.business_id, business.id),
    });

    const quoteRows = await Promise.all(
      conversationRows.map((conversation) =>
        db.query.quotes.findMany({
          where: eq(quotes.conversation_id, conversation.id),
          orderBy: [desc(quotes.created_at)],
        }),
      ),
    );

    const flatQuotes = quoteRows.flat();

    // Bulk-fetch listings and customer profiles used by these conversations
    const listingIds = [...new Set(conversationRows.map((c) => c.listing_id))];
    const customerIds = [...new Set(conversationRows.map((c) => c.customer_profile_id))];

    const [listingList, customerList] = await Promise.all([
      listingIds.length
        ? db.query.listing.findMany({ where: inArray(listing.id, listingIds) })
        : [],
      customerIds.length
        ? db.query.profiles.findMany({ where: inArray(profiles.id, customerIds) })
        : [],
    ]);

    const listingMap = new Map(listingList.map((l) => [l.id, l.title]));
    const customerMap = new Map(
      customerList.map((p) => [
        p.id,
        [p.name, p.surname].filter(Boolean).join(" ") || p.email || p.id,
      ]),
    );
    const convMap = new Map(conversationRows.map((c) => [c.id, c]));

    const rows = await Promise.all(
      flatQuotes.map(async (quote) => {
        const milestones = await db.query.service_milestones.findMany({
          where: eq(service_milestones.quote_id, quote.id),
        });

        const conv = convMap.get(quote.conversation_id);
        const listingTitle = conv
          ? (listingMap.get(conv.listing_id) || "Unknown service")
          : "Unknown service";
        const customerName = conv
          ? (customerMap.get(conv.customer_profile_id) || conv.customer_profile_id)
          : "Unknown customer";

        return {
          ...quote,
          milestonesCount: milestones.length,
          listingTitle,
          customerName,
        };
      }),
    );

    return NextResponse.json({ rows });
  } catch (error) {
    console.error("Error fetching dashboard quotes data:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard quotes data" },
      { status: 500 },
    );
  }
}
