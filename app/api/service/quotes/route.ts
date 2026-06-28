import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import {
  businesses,
  quote_line_items,
  quotes,
  service_conversations,
  service_milestones,
} from "@/src/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { createQuote } from "@/actions/create-quote";
import { respondToQuote } from "@/actions/respond-to-quote";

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

    const quotesWithDetails = await Promise.all(
      quoteRows.map(async (quote) => {
        const [lineItems, milestones] = await Promise.all([
          db.query.quote_line_items.findMany({
            where: eq(quote_line_items.quote_id, quote.id),
          }),
          db.query.service_milestones.findMany({
            where: eq(service_milestones.quote_id, quote.id),
          }),
        ]);

        return {
          ...quote,
          lineItems,
          milestones,
        };
      }),
    );

    return NextResponse.json({ quotes: quotesWithDetails });
  } catch (error) {
    console.error("GET /api/service/quotes error", error);
    return NextResponse.json(
      { error: "Failed to fetch quotes" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await createQuote(body);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/service/quotes error", error);
    return NextResponse.json(
      { error: "Failed to create quote" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await respondToQuote({
      quoteId: body.quoteId,
      action: body.action,
      message: body.message,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("PATCH /api/service/quotes error", error);
    return NextResponse.json(
      { error: "Failed to update quote" },
      { status: 500 },
    );
  }
}
