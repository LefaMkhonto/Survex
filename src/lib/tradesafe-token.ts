export async function getTradeSafeAccessToken(): Promise<string> {
  // Read env vars at call time so worker dotenv initialization is respected.
  const clientId = process.env.TRADESAFE_CLIENT_ID;
  const clientSecret = process.env.TRADESAFE_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "TradeSafe client credentials are missing. Set TRADESAFE_CLIENT_ID and TRADESAFE_SECRET.",
    );
  }

  const res = await fetch("https://auth.tradesafe.co.za/oauth/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to fetch token: ${res.status} - ${text}`);
  }

  const data = await res.json();
  return data.access_token;
}
