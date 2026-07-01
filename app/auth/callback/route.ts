import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { createToken } from "@/src/graphql/mutations/create-client-token";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // if "next" is in param, use it as the redirect URL
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const profile = await db.query.profiles.findFirst({
            where: eq(profiles.id, user.id),
          });

          // Ensure email is always persisted (may be null for older accounts
          // created before sign-up.ts wrote it to the profile row).
          if (user.email && !profile?.email) {
            await db
              .update(profiles)
              .set({ email: user.email, updated_at: new Date().toISOString() })
              .where(eq(profiles.id, user.id));
          }

          // Google OAuth users never go through the signup action, so they
          // never get a TradeSafe token. Create one now if it's missing.
          if (!profile?.tradesafe_token) {
            try {
              const givenName =
                profile?.name ||
                (user.user_metadata?.given_name as string | undefined) ||
                (user.user_metadata?.name as string | undefined) ||
                "";
              const familyName =
                profile?.surname ||
                (user.user_metadata?.family_name as string | undefined) ||
                "";

              const createdToken = (await createToken({
                givenName,
                familyName,
                email: user.email!,
              })) as { tokenCreate: { id: string } };

              await db
                .update(profiles)
                .set({
                  tradesafe_token: createdToken.tokenCreate.id,
                  email: user.email,
                  updated_at: new Date().toISOString(),
                })
                .where(eq(profiles.id, user.id));
            } catch (tokenError) {
              console.error("TradeSafe token creation error:", tokenError);
            }
          }

          if (profile?.first_time) {
            const firstName =
              profile.name ||
              (user.user_metadata?.name as string | undefined) ||
              "there";

            await fetch(`${origin}/api/emails/welcome`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                firstName,
                email: profile.email || user.email,
              }),
            });

            await db
              .update(profiles)
              .set({
                first_time: false,
                updated_at: new Date().toISOString(),
              })
              .where(eq(profiles.id, user.id));
          }
        }
      } catch (welcomeError) {
        console.error("Welcome email error:", welcomeError);
      }

      const forwardedHost = request.headers.get("x-forwarded-host"); // original origin before load balancer
      const isLocalEnv = process.env.NODE_ENV === "development";
      if (isLocalEnv) {
        // we can be sure that there is no load balancer in between, so no need to watch for X-Forwarded-Host
        return NextResponse.redirect(`${origin}${next}`);
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${next}`);
      } else {
        return NextResponse.redirect(`${origin}${next}`);
      }
    }
  }

  // return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
}
