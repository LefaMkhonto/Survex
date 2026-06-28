import "dotenv/config";
import { db } from "../src/db/index.ts";
import { profiles } from "../src/db/schema.ts";
import { getOrganisationTokens } from "../src/graphql/queries/get-organisation-token.ts";
import { getClientToken } from "../src/graphql/queries/get-client-token.ts";

function mask(value: string | null | undefined) {
  const text = value?.trim() || "";
  if (!text) return "<empty>";
  if (text.length <= 10) return text;
  return `${text.slice(0, 4)}...${text.slice(-4)}`;
}

async function main() {
  const agentToken = process.env.TRADESAFE_AGENT_TOKEN?.trim() || "";

  console.log("TRADESAFE_AGENT_TOKEN:", mask(agentToken));

  const orgData = (await getOrganisationTokens()) as {
    apiProfile?: {
      organizations?: Array<{ name?: string | null; token?: string | null }>;
    };
  };

  const organizations = orgData.apiProfile?.organizations ?? [];
  console.log(`Organization tokens found: ${organizations.length}`);

  const matchingOrganizations = organizations.filter(
    (organization) => (organization.token || "").trim() === agentToken,
  );

  for (const organization of organizations) {
    console.log(
      `- org: ${organization.name || "<unnamed>"} | token: ${mask(organization.token)}`,
    );
  }

  if (agentToken) {
    if (matchingOrganizations.length > 0) {
      console.log(
        "Agent token matches organization token(s):",
        matchingOrganizations
          .map((organization) => organization.name || "<unnamed>")
          .join(", "),
      );
    } else {
      console.log(
        "Agent token does not match any organization token returned by TradeSafe.",
      );
    }
  } else {
    console.log("Agent token is empty.");
  }

  const dbProfiles = await db
    .select({
      id: profiles.id,
      email: profiles.email,
      name: profiles.name,
      surname: profiles.surname,
      tradesafeToken: profiles.tradesafe_token,
    })
    .from(profiles);

  const profilesWithTokens = dbProfiles.filter(
    (profile) => (profile.tradesafeToken || "").trim() !== "",
  );

  console.log(
    `\nProfiles with stored TradeSafe tokens: ${profilesWithTokens.length}`,
  );

  for (const profile of profilesWithTokens) {
    const token = (profile.tradesafeToken || "").trim();
    if (!token) {
      console.log(`- profile ${profile.email || profile.id}: empty token`);
      continue;
    }

    try {
      const tokenData = (await getClientToken(token)) as {
        token?: {
          id?: string | null;
          user?: {
            email?: string | null;
            givenName?: string | null;
            familyName?: string | null;
          } | null;
          organization?: { name?: string | null } | null;
        };
      };

      const returnedEmail = tokenData.token?.user?.email?.trim() || "";
      const dbEmail = (profile.email || "").trim();
      const emailMatches =
        returnedEmail.toLowerCase() === dbEmail.toLowerCase();

      console.log(
        `- profile email: ${dbEmail || "<empty>"} | token: ${mask(token)} | TradeSafe email: ${returnedEmail || "<empty>"} | match: ${emailMatches ? "YES" : "NO"}`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.log(
        `- profile email: ${(profile.email || "<empty>").trim()} | token: ${mask(token)} | ERROR: ${message}`,
      );
    }
  }
}

main().catch((error) => {
  console.error("Audit failed:", error);
  process.exitCode = 1;
});
