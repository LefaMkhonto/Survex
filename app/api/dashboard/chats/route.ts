import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { businesses, listing, profiles, service_conversations } from "@/src/db/schema";
import { desc, eq, inArray } from "drizzle-orm";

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
      orderBy: [desc(service_conversations.latest_message_at)],
    });

    // Bulk-fetch listings and customer profiles
    const listingIds = [...new Set(conversations.map((c) => c.listing_id))];
    const customerIds = [...new Set(conversations.map((c) => c.customer_profile_id))];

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

    const rows = conversations.map((conversation) => ({
      ...conversation,
      listingTitle: listingMap.get(conversation.listing_id) || "Unknown service",
      customerName: customerMap.get(conversation.customer_profile_id) || conversation.customer_profile_id,
    }));

    return NextResponse.json({ rows });
  } catch (error) {
    console.error("Error fetching dashboard chats data:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard chats data" },
      { status: 500 },
    );
  }
}
