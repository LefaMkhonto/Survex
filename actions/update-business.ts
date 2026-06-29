"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import {
  STORAGE_BUCKETS,
  uploadPublicImageFromDataUrl,
} from "@/src/lib/storage";

const updateBusinessSchema = z
  .object({
    name: z.string().min(2).max(100),
    categories: z.array(z.string()).min(1).max(5),
    description: z.string().min(10).max(500),
    city: z.string().max(100).optional(),
    suburb: z.string().max(100).optional(),
    province: z.string().max(100).optional(),
    delivery: z.boolean(),
    deliveryFee: z.string().optional(),
    conditional_delivery: z.boolean().optional(),
    delivery_price_threshold: z.string().optional(),
    delivery_discount_percentage: z.string().optional(),
    // Optional: empty string = keep existing, "data:..." = new upload
    logo_url: z.string().optional(),
    header_image: z.string().optional(),
  })
  .refine(
    (d) => !d.delivery || (d.deliveryFee && d.deliveryFee !== ""),
    { message: "Delivery fee required when delivery is enabled", path: ["deliveryFee"] },
  );

export const updateBusiness = async (
  values: z.infer<typeof updateBusinessSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validated = updateBusinessSchema.safeParse(values);
  if (!validated.success)
    return { error: validated.error.issues[0]?.message ?? "Invalid fields" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const business = await db.query.businesses.findFirst({
    where: eq(businesses.profiles_id, user.id),
    columns: { id: true, logo_url: true, header_image: true },
  });
  if (!business) return { error: "Business not found" };

  const {
    name,
    categories,
    description,
    city,
    suburb,
    province,
    delivery,
    deliveryFee,
    conditional_delivery,
    delivery_price_threshold,
    delivery_discount_percentage,
    logo_url,
    header_image,
  } = validated.data;

  let logoPath = business.logo_url ?? "";
  let headerPath = business.header_image ?? "";

  if (logo_url?.startsWith("data:")) {
    try {
      const { path } = await uploadPublicImageFromDataUrl({
        supabase,
        bucket: STORAGE_BUCKETS.businessImages,
        folder: "logos",
        filePrefix: user.id,
        dataUrl: logo_url,
      });
      logoPath = path;
    } catch {
      return { error: "Failed to upload logo" };
    }
  }

  if (header_image?.startsWith("data:")) {
    try {
      const { path } = await uploadPublicImageFromDataUrl({
        supabase,
        bucket: STORAGE_BUCKETS.businessImages,
        folder: "headers",
        filePrefix: user.id,
        dataUrl: header_image,
      });
      headerPath = path;
    } catch {
      return { error: "Failed to upload header image" };
    }
  }

  try {
    await db
      .update(businesses)
      .set({
        name,
        category: categories,
        description,
        city: city ?? "",
        suburb: suburb ?? "",
        province: province ?? "",
        delivery,
        delivery_fee: delivery && deliveryFee ? deliveryFee : null,
        conditional_delivery: conditional_delivery ?? false,
        delivery_price_threshold:
          conditional_delivery && delivery_price_threshold
            ? delivery_price_threshold
            : null,
        delivery_discount_percentage:
          conditional_delivery && delivery_discount_percentage
            ? delivery_discount_percentage
            : null,
        logo_url: logoPath,
        header_image: headerPath,
        updated_at: new Date().toISOString(),
      })
      .where(eq(businesses.id, business.id));

    return { success: "Business updated successfully" };
  } catch (error: any) {
    return { error: error.message || "Failed to update business" };
  }
};
