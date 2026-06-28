import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { businesses, cost_entries, cost_items } from "@/src/db/schema";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { submitCostEntry } from "@/actions/cost-management";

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

    const startMonth = request.nextUrl.searchParams.get("startMonth");
    const endMonth = request.nextUrl.searchParams.get("endMonth");

    const whereClause = [eq(cost_entries.business_id, business.id)];
    if (startMonth)
      whereClause.push(gte(cost_entries.month_bucket, startMonth));
    if (endMonth) whereClause.push(lte(cost_entries.month_bucket, endMonth));

    const entries = await db
      .select({
        id: cost_entries.id,
        costItemId: cost_entries.cost_item_id,
        itemName: cost_items.name,
        unit: cost_items.unit,
        costPerUnit: cost_entries.cost_per_unit,
        quantity: cost_entries.quantity,
        totalCost: cost_entries.total_cost,
        monthBucket: cost_entries.month_bucket,
        entryDate: cost_entries.entry_date,
        createdAt: cost_entries.created_at,
      })
      .from(cost_entries)
      .innerJoin(cost_items, eq(cost_entries.cost_item_id, cost_items.id))
      .where(and(...whereClause))
      .orderBy(desc(cost_entries.month_bucket), desc(cost_entries.created_at));

    return NextResponse.json({ data: entries });
  } catch (error) {
    console.error("GET /api/analytics/cost-entries error", error);
    return NextResponse.json(
      { error: "Failed to fetch cost entries" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await submitCostEntry({
      costItemId: body.costItemId,
      costPerUnit: Number(body.costPerUnit),
      quantity: Number(body.quantity),
      monthBucket: body.monthBucket,
      entryDate: body.entryDate,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/analytics/cost-entries error", error);
    return NextResponse.json(
      { error: "Failed to create cost entry" },
      { status: 500 },
    );
  }
}
