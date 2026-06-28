import { GraphQLClient } from "graphql-request";
import { getTradeSafeAccessToken } from "./tradesafe-token"; // you handle auth here

export async function getTradeSafeClient(bearerToken?: string) {
  const apiUrl =
    process.env.TRADESAFE_API_URL ||
    "https://api-developer.tradesafe.dev/graphql";

  const token = bearerToken?.trim()
    ? bearerToken.trim()
    : await getTradeSafeAccessToken();

  return new GraphQLClient(apiUrl, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}
