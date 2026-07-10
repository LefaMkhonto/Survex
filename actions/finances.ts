"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles, banks } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { updateToken } from "@/src/graphql/mutations/update-client-token";
import { tokenAccountWithdraw } from "@/src/graphql/mutations/token-account-withdraw";
import { updateAccountSchema, withdrawSchema } from "@/validation/finances";
import type { UpdateAccountValues, WithdrawValues } from "@/validation/finances";
import { sendWithdrawalCompletedEmail } from "@/lib/email/send-email";

export async function updateTradeSafeAccount(
  values: UpdateAccountValues,
): Promise<{ success?: string; error?: string }> {
  const parsed = updateAccountSchema.safeParse(values);
  if (!parsed.success) return { error: "Invalid fields" };

  try {
    if (parsed.data.bank) {
      const validBank = await db.query.banks.findFirst({
        where: eq(banks.value, parsed.data.bank),
        columns: { value: true },
      });
      if (!validBank) return { error: "Invalid bank selected" };
    }

    const supabase = await createClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) return { error: "Unauthenticated" };

    const profile = await db.query.profiles.findFirst({
      where: eq(profiles.id, userData.user.id),
      columns: { tradesafe_token: true },
    });

    if (!profile?.tradesafe_token) return { error: "No TradeSafe account linked" };

    await updateToken({ id: profile.tradesafe_token, ...parsed.data });
    return { success: "Account details updated successfully" };
  } catch (err: any) {
    return { error: err?.message ?? "Failed to update account details" };
  }
}

export async function withdrawFunds(
  values: WithdrawValues,
): Promise<{ success?: string; error?: string }> {
  const parsed = withdrawSchema.safeParse(values);
  if (!parsed.success) return { error: "Invalid amount" };

  try {
    const supabase = await createClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) return { error: "Unauthenticated" };

    const profile = await db.query.profiles.findFirst({
      where: eq(profiles.id, userData.user.id),
      columns: { tradesafe_token: true },
    });

    if (!profile?.tradesafe_token) return { error: "No TradeSafe account linked" };

    await tokenAccountWithdraw({ id: profile.tradesafe_token, value: parsed.data.amount });
    sendWithdrawalCompletedEmail(userData.user.id, parsed.data.amount).catch(() => null);
    return { success: "Withdrawal submitted successfully" };
  } catch (err: any) {
    return { error: err?.message ?? "Failed to process withdrawal" };
  }
}
