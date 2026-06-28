import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { businesses, cost_items } from "@/src/db/schema";
import { eq } from "drizzle-orm";

/**
 * GET /api/analytics/cost-items
 * Get all cost item templates for the business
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

    // Fetch all cost items
    const items = await db.query.cost_items.findMany({
      where: eq(cost_items.business_id, business.id),
    });

    return NextResponse.json({ data: items });
  } catch (error) {
    console.error("GET /api/analytics/cost-items error", error);
    return NextResponse.json(
      { error: "Failed to fetch cost items" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/analytics/cost-items
 * Create a new cost item template
 */
export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { name, unit, defaultCost } = body;

    if (!name || !unit) {
      return NextResponse.json(
        { error: "Name and unit are required" },
        { status: 400 },
      );
    }

    const result = await db
      .insert(cost_items)
      .values({
        business_id: business.id,
        name,
        unit,
        default_cost: defaultCost ? defaultCost.toString() : null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .returning();

    return NextResponse.json({ data: result[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/analytics/cost-items error", error);
    return NextResponse.json(
      { error: "Failed to create cost item" },
      { status: 500 },
    );
  }
}
