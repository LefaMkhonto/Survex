"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { business_sections } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export const deleteSection = async (
  sectionId: string,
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

    // Verify section belongs to user's business
    const section = await db.query.business_sections.findFirst({
      where: (business_sections, { eq }) => eq(business_sections.id, sectionId),
    });

    if (!section || section.business_id !== userBusiness.id) {
      return { error: "Section not found or access denied" };
    }

    // Delete section (cascades to listings)
    await db
      .delete(business_sections)
      .where(eq(business_sections.id, sectionId));

    revalidatePath("/dashboard/menu");
    return { success: "Section deleted successfully!" };
  } catch (error) {
    console.error("Error deleting section:", error);
    return { error: "Failed to delete section" };
  }
};
