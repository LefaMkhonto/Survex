"use server";

import * as z from "zod";
import { listingSchema } from "@/validation/listing";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { listing } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  deletePublicImageByUrl,
  STORAGE_BUCKETS,
  uploadPublicImageFromDataUrl,
} from "@/src/lib/storage";

export const updateListing = async (
  listingId: string,
  values: z.infer<typeof listingSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = listingSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields!" };
  }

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

    const {
      business_section_id,
      title,
      type,
      description,
      price,
      image_url,
      availability,
      preparation_time,
    } = validatedFields.data;

    // Resolve image state: keep existing URL, replace with uploaded data URL, or clear
    let imageUrl = existingListing.image_url || "";
    if (image_url === "") {
      if (existingListing.image_url) {
        await deletePublicImageByUrl({
          supabase,
          bucket: STORAGE_BUCKETS.listingImages,
          publicUrl: existingListing.image_url,
        });
      }

      imageUrl = "";
    } else if (image_url.startsWith("data:")) {
      try {
        const { publicUrl } = await uploadPublicImageFromDataUrl({
          supabase,
          bucket: STORAGE_BUCKETS.listingImages,
          folder: "listings",
          filePrefix: userBusiness.id,
          dataUrl: image_url,
        });

        imageUrl = publicUrl;

        if (existingListing.image_url) {
          await deletePublicImageByUrl({
            supabase,
            bucket: STORAGE_BUCKETS.listingImages,
            publicUrl: existingListing.image_url,
          });
        }
      } catch (error: any) {
        console.error("Image conversion error:", error);
        return { error: "Failed to process image" };
      }
    } else {
      imageUrl = image_url;
    }

    // Update listing
    await db
      .update(listing)
      .set({
        business_section_id,
        title,
        type,
        description,
        price: parseFloat(price).toFixed(2),
        image_url: imageUrl,
        availability: availability ?? true,
        preparation_time: preparation_time || "",
      })
      .where(eq(listing.id, listingId));

    revalidatePath("/dashboard/menu");
    return { success: "Item updated successfully!" };
  } catch (error) {
    console.error("Error updating listing:", error);
    return { error: "Failed to update item" };
  }
};
