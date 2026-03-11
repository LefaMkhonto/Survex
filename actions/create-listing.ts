"use server";

import * as z from "zod";
import { listingSchema } from "@/validation/listing";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { listing } from "@/src/db/schema";
import { revalidatePath } from "next/cache";
import {
  STORAGE_BUCKETS,
  uploadPublicImageFromDataUrl,
} from "@/src/lib/storage";

export const createListing = async (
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

    // Verify section belongs to user's business
    const section = await db.query.business_sections.findFirst({
      where: (business_sections, { eq }) =>
        eq(business_sections.id, values.business_section_id),
    });

    if (!section || section.business_id !== userBusiness.id) {
      return { error: "Section not found or access denied" };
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

    // Upload image if provided
    let imageUrl = "";
    if (image_url && image_url !== "") {
      try {
        const { publicUrl } = await uploadPublicImageFromDataUrl({
          supabase,
          bucket: STORAGE_BUCKETS.listingImages,
          folder: "listings",
          filePrefix: userBusiness.id,
          dataUrl: image_url,
        });

        imageUrl = publicUrl;
      } catch (error: any) {
        console.error("Image conversion error:", error);
        return { error: "Failed to process image" };
      }
    }

    // Get the highest display_order for this section
    const listings = await db.query.listing.findMany({
      where: (listing, { eq }) =>
        eq(listing.business_section_id, business_section_id),
      orderBy: (listing, { desc }) => [desc(listing.display_order)],
    });

    const maxOrder = listings.length > 0 ? listings[0].display_order || 0 : 0;

    // Create new listing
    await db.insert(listing).values({
      business_section_id,
      business_id: userBusiness.id,
      title,
      type,
      description,
      price: parseFloat(price).toFixed(2),
      image_url: imageUrl,
      availability: availability ?? true,
      preparation_time: preparation_time || "",
      display_order: maxOrder + 1,
    });

    revalidatePath("/dashboard/menu");
    return { success: "Item created successfully!" };
  } catch (error) {
    console.error("Error creating listing:", error);
    return { error: "Failed to create item" };
  }
};
