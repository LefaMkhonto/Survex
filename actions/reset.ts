"use server";

import * as z from "zod";
import { resetSchema } from "@/validation/reset-password";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";

export const resetPassword = async (
  values: z.infer<typeof resetSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = resetSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid email" };
  }

  const { Email } = validatedFields.data;

  try {
    const supabase = await createClient();
    const headersList = await headers();
    const origin =
      headersList.get("origin") ??
      process.env.NEXT_PUBLIC_BASE_URL ??
      "http://localhost:3000";

    // The recovery link lands on /auth/reset, which exchanges the code for a
    // session and forwards to /new-password (see app/auth/reset/route.ts).
    const { error } = await supabase.auth.resetPasswordForEmail(
      Email.toLowerCase(),
      { redirectTo: `${origin}/auth/reset` },
    );

    if (error) {
      console.error("Password reset error:", error);
    }

    // Always report success — do not reveal whether the email is registered.
    return {
      success:
        "If an account exists for that email, we've sent a password reset link.",
    };
  } catch (error: any) {
    console.error("Password reset error:", error);
    return {
      success:
        "If an account exists for that email, we've sent a password reset link.",
    };
  }
};
