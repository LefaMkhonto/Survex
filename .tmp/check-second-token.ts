import "dotenv/config";
import { getClientToken } from "../src/graphql/queries/get-client-token.ts";

async function main() {
  const token = "31jJxxbLJXsLfC5Rqk5h6";
  const data = (await getClientToken(token)) as any;
  console.log(JSON.stringify(data, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
