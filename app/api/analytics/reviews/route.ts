import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { businesses, reviews } from "@/src/db/schema";
import { desc, eq } from "drizzle-orm";
import { submitReview } from "@/actions/submit-review";

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: { getAll: () => cookieStore.getAll(), setAll() {} },
      },
    );

    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, authData.user.id),
    });

    if (!business) {
      return NextResponse.json({ error: "No business found" }, { status: 404 });
    }

    const limit = Number(request.nextUrl.searchParams.get("limit") || "20");

    const rows = await db.query.reviews.findMany({
      where: eq(reviews.business_id, business.id),
      orderBy: [desc(reviews.created_at)],
      limit,
    });

    return NextResponse.json({ data: rows });
  } catch (error) {
    console.error("GET /api/analytics/reviews error", error);
    return NextResponse.json(
      { error: "Failed to fetch reviews" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const result = await submitReview({
      transactionType: body.transactionType,
      transactionId: body.transactionId,
      rating: Number(body.rating),
      comment: body.comment,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/analytics/reviews error", error);
    return NextResponse.json(
      { error: "Failed to submit review" },
      { status: 500 },
    );
  }
}
