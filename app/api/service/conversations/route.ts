import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { businesses, listing, service_conversations } from "@/src/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { createServiceConversation } from "@/actions/create-service-conversation";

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

export async function GET() {
  try {
    const userId = await getCurrentUserId();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, userId),
    });

    const conversations = business
      ? await db.query.service_conversations.findMany({
          where: eq(service_conversations.business_id, business.id),
          orderBy: [desc(service_conversations.latest_message_at)],
        })
      : await db.query.service_conversations.findMany({
          where: eq(service_conversations.customer_profile_id, userId),
          orderBy: [desc(service_conversations.latest_message_at)],
        });

    return NextResponse.json({
      conversations,
      role: business ? "BUSINESS" : "CUSTOMER",
    });
  } catch (error) {
    console.error("GET /api/service/conversations error", error);
    return NextResponse.json(
      { error: "Failed to fetch conversations" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await createServiceConversation({
      listingId: body.listingId,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/service/conversations error", error);
    return NextResponse.json(
      { error: "Failed to create conversation" },
      { status: 500 },
    );
  }
}
