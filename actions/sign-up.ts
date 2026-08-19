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
import { isGoogleOnlyAccount } from "@/lib/supabase/get-auth-providers";

export const signup = async (
  values: z.infer<typeof signupSchema>,
  next?: string,
): Promise<{ success?: string; error?: string; googleAccountExists?: boolean }> => {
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

    // Check if email already exists. Use the Drizzle client (direct Postgres
    // connection) rather than the anon Supabase client, which RLS can block
    // from reading other users' profile rows.
    const existingUser = await db.query.profiles.findFirst({
      where: eq(profiles.email, Email.toLowerCase()),
      columns: { id: true },
    });

    if (existingUser) {
      if (await isGoogleOnlyAccount(Email.toLowerCase())) {
        return {
          error: "This email already has an account via Google. Please log in with Google instead.",
          googleAccountExists: true,
        };
      }
      return { error: "Email already in use!" };
    }

    // Enforce one account per phone number (DB has a partial unique index as
    // the ultimate guard; this gives a friendly message before we create a user).
    const existingPhone = await db.query.profiles.findFirst({
      where: eq(profiles.phone_number, Number),
      columns: { id: true },
    });

    if (existingPhone) {
      return { error: "Phone number already in use!" };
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

    // Supabase deliberately obfuscates already-registered emails: signUp()
    // returns a user with an EMPTY identities array and no error (anti-
    // enumeration). Without this check we'd falsely tell the user a
    // confirmation email was sent. Detect it and surface a clear message.
    if (
      Array.isArray(authData.user.identities) &&
      authData.user.identities.length === 0
    ) {
      return { error: "Email already in use!" };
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
        email: Email.toLowerCase(),
        name: Name,
        surname: Surname,
        phone_number: Number,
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
