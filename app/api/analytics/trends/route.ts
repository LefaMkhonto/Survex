import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import {
  getRevenueTrend,
  getViewsVsTransactionsTrend,
  getCostTrend,
  getProfitTrend,
} from "@/src/lib/analytics/queries";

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

    const period = (request.nextUrl.searchParams.get("period") || "30days") as
      | "7days"
      | "30days"
      | "90days"
      | "custom"
      | "all";
    const groupBy = (request.nextUrl.searchParams.get("groupBy") || "day") as
      | "day"
      | "week"
      | "month";
    const startDate = request.nextUrl.searchParams.get("startDate")
      ? new Date(request.nextUrl.searchParams.get("startDate") as string)
      : undefined;
    const endDate = request.nextUrl.searchParams.get("endDate")
      ? new Date(request.nextUrl.searchParams.get("endDate") as string)
      : undefined;

    const [revenue, viewsVsTransactions, costs, profit] = await Promise.all([
      getRevenueTrend(business.id, groupBy, period, startDate, endDate),
      getViewsVsTransactionsTrend(
        business.id,
        groupBy,
        period,
        startDate,
        endDate,
      ),
      getCostTrend(business.id, groupBy, period, startDate, endDate),
      getProfitTrend(business.id, groupBy, period, startDate, endDate),
    ]);

    return NextResponse.json({
      data: {
        revenue,
        viewsVsTransactions,
        costs,
        profit,
      },
    });
  } catch (error) {
    console.error("GET /api/analytics/trends error", error);
    return NextResponse.json(
      { error: "Failed to fetch trend data" },
      { status: 500 },
    );
  }
}
