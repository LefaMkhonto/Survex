import { Metadata } from "next";
import BrowsePageClient from "@/app/browse/browse-page-client";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { product_cart, profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import MarketingNav from "@/components/common/MarketingNav";

export const metadata: Metadata = {
  title: "Browse Businesses",
  description:
    "Browse South African small businesses on Survex and shop their products and services, with escrow-protected payments on every order.",
};

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const params = await searchParams;

  const profile = user?.id
    ? await db.query.profiles.findFirst({
        where: eq(profiles.id, user.id),
        columns: { customer_onboarded: true, business_onboarded: true },
      })
    : null;

  const isCustomer = Boolean(profile?.customer_onboarded);
  const isBusinessOwner = Boolean(profile?.business_onboarded);

  // Count cart items for the navbar badge (customers only)
  const cartCount =
    user?.id && isCustomer
      ? await db
          .select()
          .from(product_cart)
          .where(eq(product_cart.profile_id, user.id))
          .then((rows) => rows.length)
      : 0;

  return (
    <>
      <MarketingNav
        showCart={isCustomer}
        isAuthenticated={Boolean(user)}
        isCustomer={isCustomer}
        isBusinessOwner={isBusinessOwner}
        cartCount={cartCount}
      />
      <BrowsePageClient
        initialQuery={params.q?.trim() || ""}
        initialCategory={params.category?.trim() || ""}
        isAuthenticated={Boolean(user)}
        isCustomer={isCustomer}
        isBusinessOwner={isBusinessOwner}
        cartCount={cartCount}
      />
    </>
  );
}
