"use server";

import * as z from "zod";
import { sectionSchema } from "@/validation/section";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { business_sections, listing } from "@/src/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export const updateSection = async (
  sectionId: string,
  values: z.infer<typeof sectionSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = sectionSchema.safeParse(values);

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
      where: (business_sections, { eq }) => eq(business_sections.id, sectionId),
    });

    if (!section || section.business_id !== userBusiness.id) {
      return { error: "Section not found or access denied" };
    }

    const { subcategory, name, description, type } = validatedFields.data;

    // Update section
    await db
      .update(business_sections)
      .set({
        name,
        description: description || "",
        type,
        subcategory,
        updated_at: new Date().toISOString(),
      })
      .where(eq(business_sections.id, sectionId));

    // Keep all existing items aligned with this section's type.
    await db
      .update(listing)
      .set({ type })
      .where(eq(listing.business_section_id, sectionId));

    revalidatePath("/dashboard/menu");
    return { success: "Section updated successfully!" };
  } catch (error) {
    console.error("Error updating section:", error);
    return { error: "Failed to update section" };
  }
};
