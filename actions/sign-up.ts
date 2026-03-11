"use server";

import * as z from "zod";
import { signupSchema } from "@/validation/sign-up";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles } from "@/src/db/schema";

export const signup = async (
  values: z.infer<typeof signupSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = signupSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields!" };
  }

  const { Email, Password, Name, Surname, Number } = validatedFields.data;

  try {
    const supabase = await createClient();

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
        emailRedirectTo: `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/auth/callback`,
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

    // Create profile in profiles table
    await db.insert(profiles).values({
      id: authData.user.id,
      email: Email.toLowerCase(),
      name: Name,
      surname: Surname,
      phone_number: Number,
      first_time: true,
    });

    return { success: "Confirmation email sent" };
  } catch (error: any) {
    console.error("Signup error:", error);
    return { error: error.message || "An error occurred during signup" };
  }
};
