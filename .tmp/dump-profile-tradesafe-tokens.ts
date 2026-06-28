import "dotenv/config";
import { db } from "../src/db/index.ts";
import { profiles } from "../src/db/schema.ts";

async function main() {
  const rows = await db
    .select({
      email: profiles.email,
      tradesafeToken: profiles.tradesafe_token,
    })
    .from(profiles);

  const rowsWithTokens = rows.filter((row) =>
    (row.tradesafeToken || "").trim(),
  );
  console.log(JSON.stringify(rowsWithTokens, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
