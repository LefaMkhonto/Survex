import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles, banks } from "@/src/db/schema";
import { eq, asc } from "drizzle-orm";
import { getClientToken } from "@/src/graphql/queries/get-client-token";
import CustomerFinancesClient from "@/components/dashboard/finances/CustomerFinancesClient";

export default async function CustomerFinancesPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect("/login");
  }

  const profile = await db.query.profiles.findFirst({
    where: eq(profiles.id, data.user.id),
    columns: { tradesafe_token: true },
  });

  if (!profile?.tradesafe_token) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <h1 className="text-2xl font-bold tracking-tight mb-6">Finances</h1>
        <div className="bg-white rounded-xl border border-red-200 p-5">
          <p className="text-sm text-red-600">No TradeSafe account linked — contact support.</p>
        </div>
      </div>
    );
  }

  const bankList = await db.select({ value: banks.value, label: banks.label }).from(banks).orderBy(asc(banks.label));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let tokenData: any;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await getClientToken(profile.tradesafe_token) as any;
    tokenData = result?.token;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return (
      <div className="max-w-7xl mx-auto p-6">
        <h1 className="text-2xl font-bold tracking-tight mb-6">Finances</h1>
        <div className="bg-white rounded-xl border border-red-200 p-5">
          <p className="text-sm text-red-600">Failed to load account data: {message}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      <CustomerFinancesClient
        givenName={tokenData?.user?.givenName ?? ""}
        familyName={tokenData?.user?.familyName ?? ""}
        balance={tokenData?.balance ?? 0}
        bankAccount={tokenData?.bankAccount ?? null}
        banks={bankList}
      />
    </div>
  );
}
