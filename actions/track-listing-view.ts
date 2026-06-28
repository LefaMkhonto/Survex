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

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    // Insert view record (profile_id can be null for anonymous views)
    await db.insert(listing_views).values({
      listing_id: validatedFields.data.listingId,
      business_id: validatedFields.data.businessId,
      profile_id: authData?.user?.id || null,
      impression_type: validatedFields.data.impressionType,
      created_at: new Date().toISOString(),
    });

    return { success: "View tracked" };
  } catch (error) {
    console.error("trackListingView error", error);
    return { error: "Failed to track view" };
  }
};
