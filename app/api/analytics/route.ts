import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import {
  getTotalViews,
  getTotalTransactions,
  getTotalRevenue,
  getConversionRate,
  getTotalCostOfSales,
  getProfit,
  getResponseRate,
  getAverageRating,
  getRatingDistribution,
  getRecentReviews,
  getCancelledOrdersCount,
  getDisputedOrdersCount,
} from "@/src/lib/analytics/queries";

/**
 * GET /api/analytics
 * Fetch comprehensive analytics dashboard data for a business
 * Query params: period (7days|30days|90days|custom), startDate, endDate
 */
export async function GET(request: NextRequest) {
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

    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user's business
    const business = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, authData.user.id),
    });

    if (!business) {
      return NextResponse.json({ error: "No business found" }, { status: 404 });
    }

    // Parse query parameters
    const searchParams = request.nextUrl.searchParams;
    const period =
      (searchParams.get("period") as
        | "7days"
        | "30days"
        | "90days"
        | "custom"
        | "all") || "30days";
    const startDate = searchParams.get("startDate")
      ? new Date(searchParams.get("startDate")!)
      : undefined;
    const endDate = searchParams.get("endDate")
      ? new Date(searchParams.get("endDate")!)
      : undefined;

    // Fetch all analytics data in parallel
    const [
      views,
      transactions,
      revenue,
      conversionRate,
      costOfSales,
      profit,
      responseRate,
      averageRating,
      ratingDistribution,
      recentReviews,
      cancelledCount,
      disputedCount,
    ] = await Promise.all([
      getTotalViews(business.id, period, startDate, endDate),
      getTotalTransactions(business.id, period, startDate, endDate),
      getTotalRevenue(business.id, period, startDate, endDate),
      getConversionRate(business.id, period, startDate, endDate),
      getTotalCostOfSales(business.id, period, startDate, endDate),
      getProfit(business.id, period, startDate, endDate),
      getResponseRate(business.id, period, startDate, endDate),
      getAverageRating(business.id, period, startDate, endDate),
      getRatingDistribution(business.id, period, startDate, endDate),
      getRecentReviews(business.id, 5),
      getCancelledOrdersCount(business.id, period, startDate, endDate),
      getDisputedOrdersCount(business.id, period, startDate, endDate),
    ]);

    return NextResponse.json({
      data: {
        kpis: {
          totalViews: views,
          totalTransactions: transactions.total,
          transactionsByType: {
            products: transactions.products,
            services: transactions.services,
          },
          revenue: revenue.total,
          revenueByType: {
            products: revenue.products,
            services: revenue.services,
          },
          conversionRate: conversionRate,
          costOfSales: costOfSales,
          profit: profit.profit,
          responseRate: responseRate.rate,
          enquiriesTotal: responseRate.total,
          enquiriesResponded: responseRate.responded,
          averageRating: averageRating.average,
          reviewCount: averageRating.count,
          ratingDistribution: ratingDistribution,
          cancelledCount: cancelledCount.total,
          cancelledByType: { products: cancelledCount.products, services: cancelledCount.services },
          disputedCount: disputedCount.total,
          disputedByType: { products: disputedCount.products, services: disputedCount.services },
        },
        reviews: recentReviews,
        period: period,
        businessId: business.id,
      },
    });
  } catch (error) {
    console.error("GET /api/analytics error", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics data" },
      { status: 500 },
    );
  }
}
