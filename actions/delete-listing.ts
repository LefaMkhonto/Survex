"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { listing } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { deleteImageByReference, STORAGE_BUCKETS } from "@/src/lib/storage";

export const deleteListing = async (
  listingId: string,
): Promise<{ success?: string; error?: string }> => {
  try {
    const supabase = await createClient();

    // Get user profile ID
    const { data: user } = await supabase.auth.getUser();
    if (!user?.user?.id) {
      return { error: "User not authenticated" };
    }

    // Get user's business
    const userBusiness = await db.query.businesses.findFirst({
      where: (businesses, { eq }) => eq(businesses.profiles_id, user.user.id),
    });

    if (!userBusiness) {
      return { error: "No business found for this user" };
    }

    // Verify listing belongs to user's business
    const existingListing = await db.query.listing.findFirst({
      where: (listing, { eq }) => eq(listing.id, listingId),
    });

    if (!existingListing || existingListing.business_id !== userBusiness.id) {
      return { error: "Listing not found or access denied" };
    }

    if (existingListing.image_url) {
      await deleteImageByReference({
        supabase,
        bucket: STORAGE_BUCKETS.listingImages,
        filePathOrUrl: existingListing.image_url,
      });
    }

    // Delete listing
    await db.delete(listing).where(eq(listing.id, listingId));

    revalidatePath("/dashboard/menu");
    return { success: "Item deleted successfully!" };
  } catch (error) {
    console.error("Error deleting listing:", error);
    return { error: "Failed to delete item" };
  }
};
