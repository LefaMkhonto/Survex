"use server";

import { eq } from "drizzle-orm";
import { db } from "@/src/db";
import { profiles } from "@/src/db/schema";
import { createClient } from "@/lib/supabase/server";
import { changeUserNameSchema } from "@/validation/changeUsername";

export const changeUserName = async (Name: string, Surname: string) => {
  // Always derive the identity from the authenticated session. Never trust a
  // client-supplied profile id — server actions are public HTTP endpoints, so
  // an attacker could otherwise overwrite any user's profile (IDOR).
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { error: true };
  }

  // Validate inputs server-side rather than relying on the client form.
  const parsed = changeUserNameSchema.safeParse({ Name, Surname });
  if (!parsed.success) {
    return { error: true };
  }

  try {
    await db
      .update(profiles)
      .set({ name: parsed.data.Name, surname: parsed.data.Surname })
      .where(eq(profiles.id, user.id))
      .execute();

    return { success: true };
  } catch (error) {
    return { error: true };
  }
};
