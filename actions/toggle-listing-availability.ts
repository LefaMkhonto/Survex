"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { listing } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function toggleListingAvailability(
  listingId: string,
  available: boolean,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: user } = await supabase.auth.getUser();
    if (!user?.user?.id) return { error: "Not authenticated" };

    const userBusiness = await db.query.businesses.findFirst({
      where: (businesses, { eq }) => eq(businesses.profiles_id, user.user.id),
    });

    if (!userBusiness) return { error: "No business found" };

    const existing = await db.query.listing.findFirst({
      where: (row, { eq }) => eq(row.id, listingId),
    });

    if (!existing || existing.business_id !== userBusiness.id) {
      return { error: "Listing not found or access denied" };
    }

    await db
      .update(listing)
      .set({ availability: available })
      .where(eq(listing.id, listingId));

    revalidatePath("/dashboard/menu");
    return { success: true };
  } catch {
    return { error: "Failed to update availability" };
  }
}
