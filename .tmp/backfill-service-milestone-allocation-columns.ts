import "dotenv/config";
import postgres from "postgres";

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }

  const sql = postgres(process.env.DATABASE_URL, { prepare: false });

  try {
    await sql`
      ALTER TABLE service_milestone_allocations
      ADD COLUMN IF NOT EXISTS amount numeric(10, 2) NOT NULL DEFAULT '0.00',
      ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS started_at timestamp with time zone,
      ADD COLUMN IF NOT EXISTS completed_at timestamp with time zone,
      ADD COLUMN IF NOT EXISTS released_at timestamp with time zone,
      ADD COLUMN IF NOT EXISTS cancelled_at timestamp with time zone
    `;

    console.log("service_milestone_allocations columns ensured");
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Failed to backfill columns:", error);
  process.exitCode = 1;
});
