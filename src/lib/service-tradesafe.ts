import { db } from "@/src/db";
import {
  businesses,
  profiles,
  quote_line_items,
  quotes,
  service_conversations,
  service_milestones,
} from "@/src/db/schema";
import { asc, eq } from "drizzle-orm";
import { createTransactionWithAllocations } from "@/src/graphql/mutations/create-transaction-with-allocations";
import { checkoutLink } from "@/src/graphql/mutations/create-checkout-link";
import { createToken } from "@/src/graphql/mutations/create-client-token";
import { calculateTransactionFees } from "@/src/lib/fee-calculator";
import { roundToCents } from "@/src/lib/money";

function toTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

function isTradeSafeTokenForeignKeyError(error: unknown) {
  const raw = JSON.stringify(error);
  return (
    raw.includes("parties_token_id_foreign") || raw.includes("Key (token_id)=")
  );
}

async function refreshProfileTradeSafeToken(profile: {
  id: string;
  email: string | null;
  name: string | null;
  surname: string | null;
}) {
  const email = profile.email?.trim() || "";
  if (!email) {
    throw new Error(
      "Cannot refresh TradeSafe token because profile email is missing",
    );
  }

  const createdToken = (await createToken({
    givenName: profile.name?.trim() || "User",
    familyName: profile.surname?.trim() || "",
    email,
  })) as { tokenCreate?: { id?: string } };

  const newToken = createdToken?.tokenCreate?.id?.trim() || "";
  if (!newToken) {
    throw new Error("TradeSafe token refresh failed");
  }

  await db
    .update(profiles)
    .set({
      tradesafe_token: newToken,
      updated_at: new Date().toISOString(),
    })
    .where(eq(profiles.id, profile.id));

  return newToken;
}

/**
 * Creates a TradeSafe transaction for a single milestone.
 * Used when starting a milestone or during initial quote acceptance (first milestone only).
 * @param milestoneId The ID of the service milestone
 * @returns Object with transactionId, checkoutLink, and sequenceMappedAllocations
 */
export async function createTradeSafeTransactionForMilestone(
  milestoneId: string,
) {
  const milestone = await db.query.service_milestones.findFirst({
    where: eq(service_milestones.id, milestoneId),
  });

  if (!milestone) {
    throw new Error("Milestone not found");
  }

  const quote = await db.query.quotes.findFirst({
    where: eq(quotes.id, milestone.quote_id),
  });

  if (!quote) {
    throw new Error("Quote not found");
  }

  const conversation = await db.query.service_conversations.findFirst({
    where: eq(service_conversations.id, quote.conversation_id),
  });

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  const business = await db.query.businesses.findFirst({
    where: eq(businesses.id, conversation.business_id),
  });

  if (!business?.profiles_id) {
    throw new Error("Business profile not found");
  }

  const [buyerProfile, sellerProfile] = await Promise.all([
    db.query.profiles.findFirst({
      where: eq(profiles.id, conversation.customer_profile_id),
    }),
    db.query.profiles.findFirst({
      where: eq(profiles.id, business.profiles_id),
    }),
  ]);

  if (!buyerProfile) {
    throw new Error("Customer profile not found");
  }

  if (!sellerProfile) {
    throw new Error("Business profile not found");
  }

  const lineItems = await db.query.quote_line_items.findMany({
    where: eq(quote_line_items.quote_id, quote.id),
  });

  const title = lineItems[0]?.description
    ? `Service Quote: ${lineItems[0].description}`
    : "Service Quote";

  // Create allocation payload for ONLY this milestone
  const fees = calculateTransactionFees(Number(milestone.amount));

  // The allocation value sent to TradeSafe should include total payable
  const allocationValue = fees.totalPayable;

  const allocationsPayload = [
    {
      title: milestone.title,
      description: milestone.description || milestone.title,
      value: roundToCents(allocationValue), // Send total with fees to TradeSafe
      sequence: 0,
    },
  ];

  // Store fees in context for later persistence
  const milestoneFeesData = {
    milestone_amount: roundToCents(Number(milestone.amount)),
    tradesafe_fixed_fee: fees.tradeSafeFixedFee,
    payment_processing_fee: fees.paymentProcessingFee,
    vat_on_fees: fees.vatOnFees,
    platform_fee: fees.platformFee,
    total_payable: fees.totalPayable,
  };

  let buyerToken = buyerProfile.tradesafe_token?.trim() || "";
  let sellerToken = sellerProfile.tradesafe_token?.trim() || "";

  if (!buyerToken) {
    buyerToken = await refreshProfileTradeSafeToken(buyerProfile);
  }

  if (!sellerToken) {
    sellerToken = await refreshProfileTradeSafeToken(sellerProfile);
  }

  const agentToken = (process.env.TRADESAFE_AGENT_TOKEN || "").trim();
  if (!agentToken) {
    throw new Error("TradeSafe AGENT token is missing (TRADESAFE_AGENT_TOKEN)");
  }

  // The TradeSafe agent fee should carry the full transaction fee burden.
  const agentFee = roundToCents(
    milestoneFeesData.tradesafe_fixed_fee +
      milestoneFeesData.payment_processing_fee +
      milestoneFeesData.vat_on_fees +
      milestoneFeesData.platform_fee,
  );

  let transactionResponse: unknown;
  try {
    transactionResponse = await createTransactionWithAllocations({
      title,
      description: quote.notes || "Service transaction",
      buyerToken,
      sellerToken,
      agentToken,
      agentFee,
      allocations: allocationsPayload,
    });
  } catch (error) {
    if (!isTradeSafeTokenForeignKeyError(error)) {
      throw error;
    }

    buyerToken = await refreshProfileTradeSafeToken(buyerProfile);
    sellerToken = await refreshProfileTradeSafeToken(sellerProfile);

    try {
      transactionResponse = await createTransactionWithAllocations({
        title,
        description: quote.notes || "Service transaction",
        buyerToken,
        sellerToken,
        agentToken,
        agentFee,
        allocations: allocationsPayload,
      });
    } catch (retryError) {
      if (isTradeSafeTokenForeignKeyError(retryError)) {
        throw new Error(
          "TradeSafe token validation failed after refresh. Verify TRADESAFE_AGENT_TOKEN and the active TradeSafe environment.",
        );
      }
      throw retryError;
    }
  }

  const transactionId =
    (transactionResponse as any)?.transactionCreate?.id ||
    (transactionResponse as any)?.transactionCreate?.transaction?.id ||
    "";

  if (!transactionId) {
    throw new Error("Failed to create TradeSafe transaction");
  }

  const checkoutResponse = await checkoutLink({
    transactionId,
  });

  const link =
    (checkoutResponse as any)?.checkoutLink ||
    (checkoutResponse as any)?.transactionCheckoutLink ||
    "";

  if (!link) {
    throw new Error("Failed to create TradeSafe checkout link");
  }

  const sequenceMappedAllocations =
    (transactionResponse as any)?.sequenceMappedAllocations ?? [];

  return {
    transactionId,
    checkoutLink: link,
    sequenceMappedAllocations,
    feesData: milestoneFeesData,
  };
}

/**
 * Creates a TradeSafe transaction for a quote. In the new milestone-per-transaction model,
 * this only creates a transaction for the FIRST milestone. Subsequent milestones
 * get their own transactions when the business manually starts them via startMilestone().
 * @param quoteId The ID of the service quote
 * @returns Object with transactionId, checkoutLink, milestonesCount, and sequenceMappedAllocations
 */
export async function createTradeSafeTransactionForQuote(quoteId: string) {
  const quote = await db.query.quotes.findFirst({
    where: eq(quotes.id, quoteId),
  });

  if (!quote) {
    throw new Error("Quote not found");
  }

  const milestones = await db.query.service_milestones.findMany({
    where: eq(service_milestones.quote_id, quote.id),
    orderBy: [asc(service_milestones.display_order)],
  });

  if (milestones.length === 0) {
    throw new Error("No milestones found for quote");
  }

  // Create transaction for ONLY the first milestone
  const firstMilestone = milestones[0];
  const result = await createTradeSafeTransactionForMilestone(
    firstMilestone.id,
  );

  return {
    ...result,
    milestonesCount: milestones.length,
  };
}
