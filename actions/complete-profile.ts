"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles, businesses } from "@/src/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { completeProfileSchema } from "@/validation/complete-profile";

export const completeProfile = async (
  values: z.infer<typeof completeProfileSchema>,
): Promise<{ error?: string; destination?: string }> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const validated = completeProfileSchema.safeParse(values);
  if (!validated.success) {
    return { error: "Invalid fields" };
  }

  const { name, surname, phone_number } = validated.data;

  // Enforce one account per phone number (excluding the current user, who may
  // be re-submitting their own number).
  const phoneOwner = await db.query.profiles.findFirst({
    where: and(eq(profiles.phone_number, phone_number), ne(profiles.id, user.id)),
    columns: { id: true },
  });

  if (phoneOwner) {
    return { error: "Phone number already in use" };
  }

  try {
    await db
      .update(profiles)
      .set({ name, surname, phone_number, updated_at: new Date().toISOString() })
      .where(eq(profiles.id, user.id));
  } catch (error: any) {
    return { error: error.message || "Failed to update profile" };
  }

  // Sync to user_metadata so the middleware's completeness check sees the
  // updated values immediately on the next request (no DB query in middleware).
  await supabase.auth.updateUser({ data: { name, surname, phone_number } });

  const [profile, business] = await Promise.all([
    db.query.profiles.findFirst({
      where: eq(profiles.id, user.id),
      columns: { customer_onboarded: true },
    }),
    db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, user.id),
      columns: { id: true },
    }),
  ]);

  if (business) return { destination: "/dashboard" };
  if (profile?.customer_onboarded) return { destination: "/customer-dashboard" };
  return { destination: "/customer-onboarding" };
};
