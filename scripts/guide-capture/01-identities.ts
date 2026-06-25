// scripts/guide-capture/01-identities.ts
// Patches Supabase auth user_metadata and upserts profiles + business.
// Requires SUPABASE_SERVICE_ROLE_KEY. Run against dev only.
import "dotenv/config";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { profiles, businesses } from "../../src/db/schema.js";
import { DEMO, SEED_IDS } from "./constants.js";

// --- prod-DB guard ---
const dbUrl = process.env.DATABASE_URL ?? "";
if (/prod/i.test(dbUrl)) {
  console.error("ERROR: DATABASE_URL looks like production. Aborting.");
  process.exit(1);
}
const urlHost = new URL(dbUrl).hostname;
console.log("DB host:", urlHost);

const sql = postgres(dbUrl);
const db = drizzle(sql);

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

async function patchUser(
  userId: string,
  name: string,
  surname: string,
  phone_number: string,
) {
  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    user_metadata: { name, surname, phone_number },
    email_confirm: true,
  });
  if (error) throw new Error(`patchUser(${userId}): ${error.message}`);
  console.log(`✓ auth metadata patched for ${userId}`);
}

async function run() {
  // 1. Patch auth user_metadata so middleware completeness gate passes
  await patchUser(DEMO.SELLER_PROFILE_ID, "Lefa", "Mkhonto", "0611234567");
  await patchUser(DEMO.BUYER_PROFILE_ID, "Demo", "Buyer", "0729876543");

  // 2. Upsert seller profile
  await db
    .insert(profiles)
    .values({
      id: DEMO.SELLER_PROFILE_ID,
      email: "mkhontolefa90@gmail.com",
      name: "Lefa",
      surname: "Mkhonto",
      phone_number: "0611234567",
      business_owner: true,
      business_onboarded: true,
      customer_onboarded: false,
      street: "12 Jan Smuts Ave",
      city: "Johannesburg",
      town: "Braamfontein",
      province: "Gauteng",
      postalCode: "2001",
    })
    .onConflictDoUpdate({
      target: profiles.id,
      set: {
        name: "Lefa",
        surname: "Mkhonto",
        phone_number: "0611234567",
        business_owner: true,
        business_onboarded: true,
        street: "12 Jan Smuts Ave",
        city: "Johannesburg",
        town: "Braamfontein",
        province: "Gauteng",
        postalCode: "2001",
      },
    });
  console.log("✓ seller profile upserted");

  // 3. Upsert buyer profile
  await db
    .insert(profiles)
    .values({
      id: DEMO.BUYER_PROFILE_ID,
      email: "2429621@students.wits.ac.za",
      name: "Demo",
      surname: "Buyer",
      phone_number: "0729876543",
      business_owner: false,
      business_onboarded: false,
      customer_onboarded: true,
      street: "1 Jan Hofmeyr Rd",
      city: "Johannesburg",
      town: "Westville",
      province: "Gauteng",
      postalCode: "2092",
    })
    .onConflictDoUpdate({
      target: profiles.id,
      set: {
        name: "Demo",
        surname: "Buyer",
        phone_number: "0729876543",
        customer_onboarded: true,
        street: "1 Jan Hofmeyr Rd",
        city: "Johannesburg",
        town: "Westville",
        province: "Gauteng",
        postalCode: "2092",
      },
    });
  console.log("✓ buyer profile upserted");

  // 4. Upsert demo business
  await db
    .insert(businesses)
    .values({
      id: DEMO.BUSINESS_ID,
      name: "Demo Craft Co.",
      category: ["retail"],
      description: "Demo business for guide screenshots.",
      city: "Johannesburg",
      suburb: "Braamfontein",
      province: "Gauteng",
      delivery: true,
      delivery_fee: "65.00",
      profiles_id: DEMO.SELLER_PROFILE_ID,
    })
    .onConflictDoUpdate({
      target: businesses.id,
      set: {
        name: "Demo Craft Co.",
        delivery: true,
        delivery_fee: "65.00",
        profiles_id: DEMO.SELLER_PROFILE_ID,
      },
    });
  console.log("✓ business upserted:", DEMO.BUSINESS_ID);

  await sql.end();
  console.log("✓ 01-identities complete");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
