import "dotenv/config";
import { db } from "../src/db/index.ts";
import { profiles } from "../src/db/schema.ts";
import { eq } from "drizzle-orm";
import { getOrganisationTokens } from "../src/graphql/queries/get-organisation-token.ts";
import { createToken } from "../src/graphql/mutations/create-client-token.ts";

function mask(value: string | null | undefined) {
  const text = value?.trim() || "";
  if (!text) return "<empty>";
  if (text.length <= 10) return text;
  return `${text.slice(0, 4)}...${text.slice(-4)}`;
}

async function main() {
  const targetEmail = "mkhontolefa90@gmail.com";

  const orgData = (await getOrganisationTokens()) as {
    apiProfile?: {
      organizations?: Array<{ name?: string | null; token?: string | null }>;
    };
  };

  const organizations = orgData.apiProfile?.organizations ?? [];
  console.log(`Organization tokens found: ${organizations.length}`);
  for (const organization of organizations) {
    console.log(
      `- org: ${organization.name || "<unnamed>"} | token: ${mask(organization.token)}`,
    );
  }

  const profile = await db.query.profiles.findFirst({
    where: eq(profiles.email, targetEmail),
  });

  const givenName = profile?.name?.trim() || "User";
  const familyName = profile?.surname?.trim() || "";

  const created = (await createToken({
    givenName,
    familyName,
    email: targetEmail,
  })) as {
    tokenCreate?: {
      id?: string;
      name?: string | null;
      reference?: string | null;
    };
  };

  const newToken = created?.tokenCreate?.id?.trim() || "";

  if (!newToken) {
    throw new Error("Token creation did not return tokenCreate.id");
  }

  console.log(`Created token for ${targetEmail}: ${newToken}`);
}

main().catch((error) => {
  console.error("Failed:", error);
  process.exitCode = 1;
});
