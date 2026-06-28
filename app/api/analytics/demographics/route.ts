import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { getDemographicsData } from "@/src/lib/analytics/queries";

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

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, authData.user.id),
    });

    if (!business) {
      return NextResponse.json({ error: "No business found" }, { status: 404 });
    }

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

    const demographics = await getDemographicsData(
      business.id,
      period,
      startDate,
      endDate,
    );

    return NextResponse.json({ data: demographics });
  } catch (error) {
    console.error("GET /api/analytics/demographics error", error);
    return NextResponse.json(
      { error: "Failed to fetch demographics data" },
      { status: 500 },
    );
  }
}
