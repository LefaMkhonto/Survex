"use server";

import * as z from "zod";
import { signupSchema } from "@/validation/sign-up";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { createToken } from "@/src/graphql/mutations/create-client-token";
import { sendWelcomeEmail } from "@/lib/email/send-email";

export const signup = async (
  values: z.infer<typeof signupSchema>,
  next?: string,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = signupSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields!" };
  }

  const { Email, Password, Name, Surname, Number } = validatedFields.data;

  try {
    const supabase = await createClient();
    const headersList = await headers();
    const origin =
      headersList.get("origin") ??
      process.env.NEXT_PUBLIC_BASE_URL ??
      "http://localhost:3000";

    // Check if email already exists
    const { data: existingUser } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", Email.toLowerCase())
      .single();

    if (existingUser) {
      return { error: "Email already in use!" };
    }

    // Sign up with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: Email.toLowerCase(),
      password: Password,
      options: {
        emailRedirectTo: next
            ? `${origin}/auth/callback?next=${encodeURIComponent(next)}`
            : `${origin}/auth/callback`,
        data: {
          name: Name,
          surname: Surname,
          phone_number: Number,
        },
      },
    });

    if (authError) {
      if (authError.message.includes("already registered")) {
        return { error: "Email already in use!" };
      }
      return { error: authError.message };
    }

    if (!authData.user) {
      return { error: "Failed to create user" };
    }

    const createdToken = (await createToken({
      givenName: Name,
      familyName: Surname,
      email: Email.toLowerCase(),
    })) as { tokenCreate: { id: string } };

    const tradeSafeToken = createdToken.tokenCreate.id;

    // Update the profile row the trigger already created with the TradeSafe token.
    // The trigger fires synchronously on auth.users INSERT (before signUp() returns),
    // so the row is guaranteed to exist here. Using update avoids a race/conflict.
    await db
      .update(profiles)
      .set({
        tradesafe_token: tradeSafeToken,
        first_time: true,
        updated_at: new Date().toISOString(),
      })
      .where(eq(profiles.id, authData.user.id));

    sendWelcomeEmail({ email: Email.toLowerCase(), name: Name }).catch(() => null);

    return { success: "Confirmation email sent" };
  } catch (error: any) {
    console.error("Signup error:", error);
    return { error: error.message || "An error occurred during signup" };
  }
};
