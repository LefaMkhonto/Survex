import { db } from "@/src/db";
import { sql } from "drizzle-orm";

/**
 * Looks up the Supabase auth providers linked to an email (e.g. ["google"],
 * ["email"], or both if the identities are linked). Queries auth.identities
 * directly since Supabase doesn't mirror provider info into our `profiles`
 * table. Returns null if no account exists for that email.
 */
export async function getAuthProviders(email: string): Promise<string[] | null> {
  const rows = await db.execute(sql`
    select i.provider
    from auth.identities i
    join auth.users u on u.id = i.user_id
    where lower(u.email) = lower(${email})
  `);

  const providers = rows as unknown as Array<{ provider: string }>;
  if (providers.length === 0) return null;
  return providers.map((row) => row.provider);
}

/**
 * True only when the account exists and has no "email" (password) identity —
 * i.e. it was created via Google and can never succeed at password login/signup.
 */
export async function isGoogleOnlyAccount(email: string): Promise<boolean> {
  const providers = await getAuthProviders(email);
  if (!providers) return false;
  return providers.includes("google") && !providers.includes("email");
}
