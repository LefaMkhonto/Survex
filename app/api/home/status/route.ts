import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/src/db";
import { businesses, profiles } from "@/src/db/schema";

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
      return NextResponse.json({
        isAuthenticated: false,
        customerHref: "/sign-up",
        businessHref: "/sign-up",
      });
    }

    const [profile, business] = await Promise.all([
      db.query.profiles.findFirst({
        where: eq(profiles.id, user.id),
        columns: { customer_onboarded: true },
      }),
      db.query.businesses.findFirst({
        where: eq(businesses.profiles_id, user.id),
        columns: { id: true },
      }),
    ]);

    return NextResponse.json({
      isAuthenticated: true,
      customerHref: profile?.customer_onboarded
        ? "/customer-dashboard"
        : "/customer-onboarding",
      businessHref: business ? "/dashboard" : "/onboarding",
    });
  } catch (error) {
    console.error("Error fetching home status:", error);
    return NextResponse.json(
      { error: "Failed to fetch home status" },
      { status: 500 },
    );
  }
}
