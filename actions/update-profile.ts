"use server";

import * as z from "zod";
import { customerOnboardingSchema } from "@/validation/customer-onboarding";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";

export const updateProfile = async (
  values: z.infer<typeof customerOnboardingSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = customerOnboardingSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields!" };
  }

  try {
    const supabase = await createClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();

    if (authError || !userData.user) {
      return { error: "Unauthenticated" };
    }

    const userId = userData.user.id;

    // Update the profile with customer onboarding data
    await db
      .update(profiles)
      .set({
        birthdate: validatedFields.data.birthdate || null,
        gender: validatedFields.data.gender || null,
        ethnicity: validatedFields.data.ethnicity || null,
        employment_status: validatedFields.data.employment_status || null,
        street: validatedFields.data.street || null,
        city: validatedFields.data.city || null,
        town: validatedFields.data.town || null,
        province: validatedFields.data.province || null,
        postalCode: validatedFields.data.postalCode || null,
        first_time: false,
        customer_onboarded: true,
        updated_at: new Date().toISOString(),
      })
      .where(eq(profiles.id, userId));

    // Clear the return-to cookie now that onboarding is done.
    const cookieStore = await cookies();
    cookieStore.delete("survex_return_to");

    return { success: "Profile updated successfully" };
  } catch (error: any) {
    console.error("Profile update error:", error);
    return {
      error: error.message || "An error occurred during profile update",
    };
  }
};
