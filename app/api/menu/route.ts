import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { businesses, business_sections, listing } from "@/src/db/schema";
import { asc, eq } from "drizzle-orm";

export async function GET() {
  try {
    // Get current user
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

    // Get user's business
    const userBusiness = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, user.id),
    });

    if (!userBusiness) {
      return NextResponse.json({ error: "No business found" }, { status: 404 });
    }

    // Fetch business sections with their listings
    const sections = await db.query.business_sections.findMany({
      where: eq(business_sections.business_id, userBusiness.id),
      orderBy: [asc(business_sections.display_order)],
    });

    // Fetch all listings for this business
    const listings = await db.query.listing.findMany({
      where: eq(listing.business_id, userBusiness.id),
      orderBy: [asc(listing.display_order)],
    });

    return NextResponse.json({
      sections,
      listings,
    });
  } catch (error) {
    console.error("Error fetching menu data:", error);
    return NextResponse.json(
      { error: "Failed to fetch menu data" },
      { status: 500 },
    );
  }
}
