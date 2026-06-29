"use server";

import * as z from "zod";
import { personalInfoSchema } from "@/validation/personal-info";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles } from "@/src/db/schema";
import { and, eq, ne } from "drizzle-orm";

export const updatePersonalInfo = async (
  values: z.infer<typeof personalInfoSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validated = personalInfoSchema.safeParse(values);
  if (!validated.success) return { error: "Invalid fields" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { name, surname, phone_number } = validated.data;

  const phoneOwner = await db.query.profiles.findFirst({
    where: and(
      eq(profiles.phone_number, phone_number),
      ne(profiles.id, user.id),
    ),
    columns: { id: true },
  });
  if (phoneOwner) return { error: "Phone number already in use" };

  try {
    await db
      .update(profiles)
      .set({ name, surname, phone_number, updated_at: new Date().toISOString() })
      .where(eq(profiles.id, user.id));

    // Keep user_metadata in sync so the middleware completeness check is current
    await supabase.auth.updateUser({ data: { name, surname, phone_number } });

    return { success: "Personal info updated successfully" };
  } catch (error: any) {
    return { error: error.message || "Failed to update" };
  }
};
