"use server";

import * as z from "zod";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { listing } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  deleteImageByReference,
  STORAGE_BUCKETS,
  getStoragePathFromReference,
  uploadPublicImageFromDataUrl,
} from "@/src/lib/storage";
import {
  productListingSchema,
  serviceListingSchema,
} from "@/validation/listing";

async function persistImages(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userBusinessId: string,
  imageRefs: string[],
) {
  const storedImages: string[] = [];

  for (const imageRef of imageRefs.slice(0, 10)) {
    if (!imageRef) continue;

    if (imageRef.startsWith("data:")) {
      const { path } = await uploadPublicImageFromDataUrl({
        supabase,
        bucket: STORAGE_BUCKETS.listingImages,
        folder: "listings",
        filePrefix: userBusinessId,
        dataUrl: imageRef,
      });

      storedImages.push(path);
      continue;
    }

    storedImages.push(
      getStoragePathFromReference(imageRef, STORAGE_BUCKETS.listingImages) ||
        imageRef,
    );
  }

  return storedImages;
}

export const updateListing = async (
  listingId: string,
  values: unknown,
): Promise<{ success?: string; error?: string }> => {
  try {
    const supabase = await createClient();

    const { data: user } = await supabase.auth.getUser();
    if (!user?.user?.id) {
      return { error: "User not authenticated" };
    }

    const userBusiness = await db.query.businesses.findFirst({
      where: (businesses, { eq }) => eq(businesses.profiles_id, user.user.id),
    });

    if (!userBusiness) {
      return { error: "No business found for this user" };
    }

    const existingListing = await db.query.listing.findFirst({
      where: (listingRow, { eq }) => eq(listingRow.id, listingId),
    });

    if (!existingListing || existingListing.business_id !== userBusiness.id) {
      return { error: "Listing not found or access denied" };
    }

    const sectionResult = z
      .object({ business_section_id: z.string().uuid() })
      .safeParse(values);

    if (!sectionResult.success) {
      return { error: "Please select a valid section" };
    }

    const section = await db.query.business_sections.findFirst({
      where: (business_sections, { eq }) =>
        eq(business_sections.id, sectionResult.data.business_section_id),
    });

    if (!section || section.business_id !== userBusiness.id) {
      return { error: "Section not found or access denied" };
    }

    if (section.type !== "product" && section.type !== "service") {
      return {
        error:
          "This section must be marked as either Product or Service before saving items",
      };
    }

    const isService = section.type === "service";

    if (isService) {
      const parsedValues = serviceListingSchema.safeParse(values);

      if (!parsedValues.success) {
        return {
          error: parsedValues.error.issues[0]?.message || "Invalid fields!",
        };
      }

      const storedImages = await persistImages(
        supabase,
        userBusiness.id,
        parsedValues.data.images || [],
      );

      const primaryImage = storedImages[0] || "";
      const existingImageRefs = [
        ...(existingListing.images || []),
        existingListing.image_url || "",
      ].filter(Boolean);

      const removedImageRefs = existingImageRefs.filter(
        (imageRef) => !storedImages.includes(imageRef),
      );

      for (const removedImageRef of removedImageRefs) {
        await deleteImageByReference({
          supabase,
          bucket: STORAGE_BUCKETS.listingImages,
          filePathOrUrl: removedImageRef,
        });
      }

      const rateAmount =
        parsedValues.data.pricingType === "rate"
          ? Number(parsedValues.data.rateAmount)
          : null;
      const priceFrom =
        parsedValues.data.pricingType === "from"
          ? Number(parsedValues.data.priceFrom)
          : null;
      const priceValue =
        parsedValues.data.pricingType === "rate"
          ? (rateAmount ?? 0)
          : parsedValues.data.pricingType === "from"
            ? (priceFrom ?? 0)
            : 0;

      await db
        .update(listing)
        .set({
          business_section_id: sectionResult.data.business_section_id,
          title: parsedValues.data.name,
          type: section.type,
          description: parsedValues.data.description,
          price: priceValue.toFixed(2),
          image_url: primaryImage,
          images: storedImages,
          pricing_type: parsedValues.data.pricingType,
          rate_amount: rateAmount !== null ? rateAmount.toFixed(2) : null,
          rate_unit:
            parsedValues.data.pricingType === "rate"
              ? parsedValues.data.rateUnit
              : "",
          price_from: priceFrom !== null ? priceFrom.toFixed(2) : null,
          base_price: priceValue.toFixed(2),
          customisation_groups: [],
        })
        .where(eq(listing.id, listingId));
    } else {
      const parsedValues = productListingSchema.safeParse(values);

      if (!parsedValues.success) {
        return {
          error: parsedValues.error.issues[0]?.message || "Invalid fields!",
        };
      }

      const storedImages = await persistImages(
        supabase,
        userBusiness.id,
        parsedValues.data.images || [],
      );

      const primaryImage = storedImages[0] || "";
      const existingImageRefs = [
        ...(existingListing.images || []),
        existingListing.image_url || "",
      ].filter(Boolean);

      const removedImageRefs = existingImageRefs.filter(
        (imageRef) => !storedImages.includes(imageRef),
      );

      for (const removedImageRef of removedImageRefs) {
        await deleteImageByReference({
          supabase,
          bucket: STORAGE_BUCKETS.listingImages,
          filePathOrUrl: removedImageRef,
        });
      }

      const basePrice = Number(parsedValues.data.basePrice);
      const customisationGroups = parsedValues.data.customisationGroups.map(
        (group) => ({
          id: group.id,
          name: group.name,
          selectionType: group.selectionType,
          required: group.required,
          options: group.options.map((option) => ({
            id: option.id,
            label: option.label,
            priceAdjustment: Number(option.priceAdjustment || 0),
          })),
        }),
      );

      await db
        .update(listing)
        .set({
          business_section_id: sectionResult.data.business_section_id,
          title: parsedValues.data.name,
          type: section.type,
          description: parsedValues.data.description,
          price: basePrice.toFixed(2),
          image_url: primaryImage,
          images: storedImages,
          pricing_type: "from",
          price_from: basePrice.toFixed(2),
          base_price: basePrice.toFixed(2),
          customisation_groups: customisationGroups,
        })
        .where(eq(listing.id, listingId));
    }

    revalidatePath("/dashboard/menu");
    return { success: "Item updated successfully!" };
  } catch (error) {
    console.error("Error updating listing:", error);
    return { error: "Failed to update item" };
  }
};
