"use server";

import * as z from "zod";
import { loginSchema } from "@/validation/login";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isGoogleOnlyAccount } from "@/lib/supabase/get-auth-providers";

export const validateLogin = async (
  values: z.infer<typeof loginSchema>,
): Promise<{ success?: boolean; error?: string; googleAccountExists?: boolean }> => {
  const validatedFields = loginSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields" };
  }

  const { Email, Password } = validatedFields.data;

  try {
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: Email.toLowerCase(),
      password: Password,
    });

    if (error) {
      if (error.message.includes("Email not confirmed")) {
        return { error: "Please verify your email before logging in" };
      }
      if (error.message.includes("Invalid login credentials")) {
        if (await isGoogleOnlyAccount(Email.toLowerCase())) {
          return {
            error: "This account uses Google sign-in. Please log in with Google instead.",
            googleAccountExists: true,
          };
        }
        return { error: "Invalid email or password" };
      }
      return { error: "Invalid credentials" };
    }

    if (!data.user) {
      return { error: "Login failed" };
    }

    return { success: true };
  } catch (error: any) {
    console.error("Login error:", error);
    return { error: error.message || "An error occurred during login" };
  }
};

export const signInWithGoogle = async (next?: string) => {
  const headersList = await headers();
  const origin = headersList.get("origin") ?? process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

  const callbackUrl = next
    ? `${origin}/auth/callback?next=${encodeURIComponent(next)}`
    : `${origin}/auth/callback`;

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callbackUrl,
    },
  });

  if (error || !data.url) {
    redirect("/login?error=oauth_error");
  }

  redirect(data.url);
};
