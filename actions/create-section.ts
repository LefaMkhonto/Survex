"use server";

import * as z from "zod";
import { sectionSchema } from "@/validation/section";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { business_sections } from "@/src/db/schema";
import { revalidatePath } from "next/cache";

export const createSection = async (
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

    const { subcategory, name, description, type } = validatedFields.data;

    // Get the highest display_order for this business
    const sections = await db.query.business_sections.findMany({
      where: (business_sections, { eq }) =>
        eq(business_sections.business_id, userBusiness.id),
      orderBy: (business_sections, { desc }) => [
        desc(business_sections.display_order),
      ],
    });

    const maxOrder = sections.length > 0 ? sections[0].display_order || 0 : 0;

    // Create new section
    await db.insert(business_sections).values({
      business_id: userBusiness.id,
      name,
      description: description || "",
      type,
      subcategory,
      display_order: maxOrder + 1,
    });

    revalidatePath("/dashboard/menu");
    return { success: "Section created successfully!" };
  } catch (error) {
    console.error("Error creating section:", error);
    return { error: "Failed to create section" };
  }
};
