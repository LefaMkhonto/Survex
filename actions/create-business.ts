"use server";

import * as z from "zod";
import { businessOnboardingSchema } from "@/validation/business-onboarding";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses, profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import {
  STORAGE_BUCKETS,
  uploadPublicImageFromDataUrl,
} from "@/src/lib/storage";

export const createBusiness = async (
  values: z.infer<typeof businessOnboardingSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = businessOnboardingSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields!" };
  }

  try {
    const supabase = await createClient();

    // Get user profile ID from email
    const { data: user } = await supabase.auth.getUser();
    if (!user?.user?.id) {
      return { error: "User not authenticated" };
    }

    // Check if business already exists for this user
    const existingBusiness = await db.query.businesses.findFirst({
      where: (businesses, { eq }) => eq(businesses.profiles_id, user.user.id),
    });

    if (existingBusiness) {
      return { error: "Business already exists for this user" };
    }

    const {
      name,
      categories,
      description,
      logo_url,
      header_image,
      city,
      suburb,
      province,
      delivery,
      deliveryFee,
      conditional_delivery,
      delivery_price_threshold,
      delivery_discount_percentage,
    } = validatedFields.data;

    // Upload logo image to Supabase Storage
    let logoPath = "";
    if (logo_url && logo_url !== "") {
      try {
        const { path } = await uploadPublicImageFromDataUrl({
          supabase,
          bucket: STORAGE_BUCKETS.businessImages,
          folder: "logos",
          filePrefix: user.user.id,
          dataUrl: logo_url,
        });

        logoPath = path;
      } catch (error: any) {
        console.error("Logo conversion error:", error);
        return { error: "Failed to process logo image" };
      }
    }

    // Upload header image to Supabase Storage
    let headerPath = "";
    if (header_image && header_image !== "") {
      try {
        const { path } = await uploadPublicImageFromDataUrl({
          supabase,
          bucket: STORAGE_BUCKETS.businessImages,
          folder: "headers",
          filePrefix: user.user.id,
          dataUrl: header_image,
        });

        headerPath = path;
      } catch (error: any) {
        console.error("Header conversion error:", error);
        return { error: "Failed to process header image" };
      }
    }

    // Create business in database
    await db.insert(businesses).values({
      name,
      category: categories,
      description,
      logo_url: logoPath,
      header_image: headerPath,
      city: city || "",
      suburb: suburb || "",
      province: province || "",
      delivery,
      delivery_fee: delivery && deliveryFee ? deliveryFee : undefined,
      conditional_delivery,
      delivery_price_threshold:
        conditional_delivery && delivery_price_threshold
          ? delivery_price_threshold
          : undefined,
      delivery_discount_percentage:
        conditional_delivery && delivery_discount_percentage
          ? delivery_discount_percentage
          : undefined,
      profiles_id: user.user.id,
    });

    await db
      .update(profiles)
      .set({
        business_owner: true,
        business_onboarded: true,
        updated_at: new Date().toISOString(),
      })
      .where(eq(profiles.id, user.user.id));

    return {
      success: "Business created successfully! Redirecting to dashboard...",
    };
  } catch (error: any) {
    console.error("Create business error:", error);
    return {
      error: error.message || "An error occurred while creating business",
    };
  }
};
