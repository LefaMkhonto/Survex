import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/src/db";
import {
  businesses,
  listing,
  orders,
  product_cart,
  quotes,
  service_conversations,
  service_form_submissions,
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

    const conversations = await db.query.service_conversations.findMany({
      where: eq(service_conversations.customer_profile_id, user.id),
      orderBy: [desc(service_conversations.latest_message_at)],
    });

    const conversationIds = conversations.map((c) => c.id);

    const [submissions, quoteRows, cartItems, productOrders] = await Promise.all([
      conversationIds.length
        ? (
            await Promise.all(
              conversationIds.map((id) =>
                db.query.service_form_submissions.findMany({
                  where: eq(service_form_submissions.conversation_id, id),
                }),
              ),
            )
          ).flat()
        : [],
      conversationIds.length
        ? (
            await Promise.all(
              conversationIds.map((id) =>
                db.query.quotes.findMany({
                  where: eq(quotes.conversation_id, id),
                  orderBy: [desc(quotes.created_at)],
                }),
              ),
            )
          ).flat()
        : [],
      db.query.product_cart.findMany({
        where: eq(product_cart.profile_id, user.id),
      }),
      db.query.orders.findMany({
        where: eq(orders.profile_id, user.id),
        orderBy: [desc(orders.updated_at)],
      }),
    ]);

    // Bulk-fetch businesses and listings used by conversations
    const businessIds = [...new Set(conversations.map((c) => c.business_id))];
    const listingIds = [...new Set(conversations.map((c) => c.listing_id))];

    const [businessList, listingList] = await Promise.all([
      businessIds.length
        ? db.query.businesses.findMany({ where: inArray(businesses.id, businessIds) })
        : [],
      listingIds.length
        ? db.query.listing.findMany({ where: inArray(listing.id, listingIds) })
        : [],
    ]);

    const bizMap = new Map(businessList.map((b) => [b.id, b.name]));
    const listingMap = new Map(listingList.map((l) => [l.id, { title: l.title, type: l.type }]));
    const convMap = new Map(conversations.map((c) => [c.id, c]));

    const enrichedConversations = conversations.map((conv) => ({
      ...conv,
      businessName: bizMap.get(conv.business_id) || "Unknown business",
      listingTitle: listingMap.get(conv.listing_id)?.title || "Unknown service",
      listingType: listingMap.get(conv.listing_id)?.type ?? "service",
    }));

    const enrichedQuotes = quoteRows.map((quote) => {
      const conv = convMap.get(quote.conversation_id);
      return {
        ...quote,
        listingTitle: conv ? (listingMap.get(conv.listing_id)?.title || "Unknown service") : "Unknown service",
        businessName: conv ? (bizMap.get(conv.business_id) || "Unknown business") : "Unknown business",
      };
    });

    // Enrich product orders with business names
    const orderBusinessIds = [
      ...new Set(productOrders.map((o) => o.business_id).filter((id): id is string => Boolean(id))),
    ];
    const orderBusinessList = orderBusinessIds.length
      ? await db.query.businesses.findMany({ where: inArray(businesses.id, orderBusinessIds) })
      : [];
    const orderBizMap = new Map(orderBusinessList.map((b) => [b.id, b.name]));

    const enrichedOrders = productOrders.map((o) => ({
      id: o.id,
      status: o.status,
      businessId: o.business_id,
      businessName: o.business_id ? (orderBizMap.get(o.business_id) ?? "Unknown business") : "Unknown business",
      total_amount: o.total_amount,
      createdAt: o.createdAt,
      updatedAt: o.updated_at,
    }));

    // Cart listings
    const cartListingIds = cartItems
      .map((item) => item.listing_id)
      .filter((id): id is string => Boolean(id));

    const cartListings = cartListingIds.length
      ? await db.query.listing.findMany({
          where: inArray(listing.id, cartListingIds),
        })
      : [];

    return NextResponse.json({
      conversations: enrichedConversations,
      submissions,
      quoteRows: enrichedQuotes,
      cartItems,
      cartListings,
      productOrders: enrichedOrders,
    });
  } catch (error) {
    console.error("Error fetching customer dashboard data:", error);
    return NextResponse.json(
      { error: "Failed to fetch customer dashboard data" },
      { status: 500 },
    );
  }
}
