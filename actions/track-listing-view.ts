"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { listing_views } from "@/src/db/schema";
import * as z from "zod";

// Validation for view tracking
const trackListingViewSchema = z.object({
  listingId: z.string().uuid("Invalid listing ID"),
  businessId: z.string().uuid("Invalid business ID"),
  impressionType: z.enum(["view", "add_to_cart", "share"]).default("view"),
});

// How long a signed-in viewer's repeat visit to the same listing (e.g. a
// page refresh) is treated as the same view instead of a new one.
const DEDUPE_WINDOW_MS = 30 * 60 * 1000;

/**
 * Track a listing view for analytics
 * Called when a user visits a listing detail page
 */
export const trackListingView = async (values: {
  listingId: string;
  businessId: string;
  impressionType?: "view" | "add_to_cart" | "share";
}): Promise<{ success?: string; error?: string }> => {
  const validatedFields = trackListingViewSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid listing view data" };
  }

  const { listingId, businessId, impressionType } = validatedFields.data;

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    const viewerId = authData?.user?.id || null;

    if (viewerId) {
      // Don't count the business owner viewing their own listing — that
      // inflates their Views and deflates their Conversion Rate on the
      // analytics dashboard.
      const ownedBusiness = await db.query.businesses.findFirst({
        where: (businesses, { eq, and }) =>
          and(
            eq(businesses.id, businessId),
            eq(businesses.profiles_id, viewerId),
          ),
        columns: { id: true },
      });

      if (ownedBusiness) {
        return { success: "View not tracked (owner)" };
      }

      // Deduplicate: a signed-in viewer refreshing/revisiting the same
      // listing within the window counts as one view, not several.
      // Anonymous views (profile_id null) can't be distinguished from one
      // another without a visitor identifier, so they are intentionally
      // not deduplicated here — every anonymous page load still counts.
      const dedupeWindowStart = new Date(
        Date.now() - DEDUPE_WINDOW_MS,
      ).toISOString();

      const recentView = await db.query.listing_views.findFirst({
        where: (views, { eq, and, gte }) =>
          and(
            eq(views.listing_id, listingId),
            eq(views.profile_id, viewerId),
            gte(views.created_at, dedupeWindowStart),
          ),
        columns: { id: true },
      });

      if (recentView) {
        return { success: "View already tracked" };
      }
    }

    // Insert view record (profile_id can be null for anonymous views)
    await db.insert(listing_views).values({
      listing_id: listingId,
      business_id: businessId,
      profile_id: viewerId,
      impression_type: impressionType,
      created_at: new Date().toISOString(),
    });

    return { success: "View tracked" };
  } catch (error) {
    console.error("trackListingView error", error);
    return { error: "Failed to track view" };
  }
};
