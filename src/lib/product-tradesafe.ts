import { db } from "@/src/db";
import { businesses, profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { createTransactionWithAllocations } from "@/src/graphql/mutations/create-transaction-with-allocations";
import { checkoutLink } from "@/src/graphql/mutations/create-checkout-link";
import { createToken } from "@/src/graphql/mutations/create-client-token";
import { calculateTransactionFees } from "@/src/lib/fee-calculator";

// ─── helpers ────────────────────────────────────────────────────────────────

function roundToCents(value: number): number {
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

// ─── public types ────────────────────────────────────────────────────────────

export interface ProductCheckoutInput {
  buyerProfileId: string;
  sellerBusinessId: string;
  /** Product subtotal (sum of item line-totals, before any fees). */
  totalAmount: number;
  itemDescription: string;
}

export interface ProductCheckoutResult {
  transactionId: string;
  checkoutLink: string;
  allocationId: string;
  /** Fee breakdown — store on the escrow/order record for auditability. */
  fees: {
    productSubtotal: number;
    tradeSafeFixedFee: number;
    paymentProcessingFee: number;
    vatOnFees: number;
    platformFee: number;
    totalPayable: number;
  };
}

// ─── main function ────────────────────────────────────────────────────────────

/**
 * Create a TradeSafe transaction for a product-cart checkout.
 *
 * Mirrors service-tradesafe.ts exactly:
 *  • allocation value  = fees.totalPayable  (what the buyer pays in full)
 *  • agentFee          = sum of all fee components (TradeSafe deducts for Survex)
 *
 * This ensures the amount shown on TradeSafe's payment page matches what the
 * buyer already saw in the cart summary.
 */
export async function createTradeSafeTransactionForProductOrder(
  input: ProductCheckoutInput,
): Promise<ProductCheckoutResult> {
  // ── 1. Fetch participants ──────────────────────────────────────────────────
  const [buyerProfile, business] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.id, input.buyerProfileId) }),
    db.query.businesses.findFirst({ where: eq(businesses.id, input.sellerBusinessId) }),
  ]);

  if (!buyerProfile) throw new Error("Buyer profile not found");
  if (!business?.profiles_id) throw new Error("Business profile not found");

  const seller = await db.query.profiles.findFirst({
    where: eq(profiles.id, business.profiles_id),
  });
  if (!seller) throw new Error("Seller profile not found");

  // ── 2. Calculate fees (mirrors service-tradesafe.ts) ──────────────────────
  const fees = calculateTransactionFees(input.totalAmount);

  // Allocation value = full buyer-pays total (product subtotal + all fees)
  const allocationValue = roundToCents(fees.totalPayable);

  // Agent fee = sum of all fee components — TradeSafe deducts this for Survex
  const agentFee = roundToCents(
    fees.tradeSafeFixedFee +
      fees.paymentProcessingFee +
      fees.vatOnFees +
      fees.platformFee,
  );

  // ── 3. Build allocation payload ───────────────────────────────────────────
  const title = `Product Order: ${input.itemDescription}`;

  const allocationsPayload = [
    {
      title: input.itemDescription,
      description: input.itemDescription,
      value: allocationValue,
      sequence: 0,
    },
  ];

  // ── 4. Resolve / refresh TradeSafe tokens ─────────────────────────────────
  let buyerToken  = buyerProfile.tradesafe_token?.trim()  || "";
  let sellerToken = seller.tradesafe_token?.trim()         || "";

  if (!buyerToken)  buyerToken  = await refreshProfileTradeSafeToken(buyerProfile);
  if (!sellerToken) sellerToken = await refreshProfileTradeSafeToken(seller);

  const agentToken = (process.env.TRADESAFE_AGENT_TOKEN || "").trim();
  if (!agentToken) {
    throw new Error("TradeSafe AGENT token is missing (TRADESAFE_AGENT_TOKEN)");
  }

  // ── 5. Create TradeSafe transaction (with one retry on token FK error) ────
  let transactionResponse: unknown;

  const createPayload = () =>
    createTransactionWithAllocations({
      title,
      description: input.itemDescription,
      buyerToken,
      sellerToken,
      agentToken,
      agentFee,
      allocations: allocationsPayload,
    });

  try {
    transactionResponse = await createPayload();
  } catch (error) {
    if (!isTradeSafeTokenForeignKeyError(error)) throw error;

    // Refresh both tokens and retry once
    buyerToken  = await refreshProfileTradeSafeToken(buyerProfile);
    sellerToken = await refreshProfileTradeSafeToken(seller);

    try {
      transactionResponse = await createPayload();
    } catch (retryError) {
      if (isTradeSafeTokenForeignKeyError(retryError)) {
        throw new Error(
          "TradeSafe token validation failed after refresh. Verify TRADESAFE_AGENT_TOKEN and the active TradeSafe environment.",
        );
      }
      throw retryError;
    }
  }

  // ── 6. Extract IDs ────────────────────────────────────────────────────────
  const transactionId =
    (transactionResponse as any)?.transactionCreate?.id ||
    (transactionResponse as any)?.transactionCreate?.transaction?.id ||
    "";

  if (!transactionId) throw new Error("Failed to create TradeSafe transaction");

  const sequenceMappedAllocations =
    (transactionResponse as any)?.sequenceMappedAllocations ?? [];
  const allocationId = sequenceMappedAllocations[0]?.id || "";

  if (!allocationId) {
    throw new Error("Failed to extract allocation ID from TradeSafe response");
  }

  // ── 7. Generate checkout link ─────────────────────────────────────────────
  const checkoutResponse = await checkoutLink({ transactionId });

  const link =
    (checkoutResponse as any)?.checkoutLink ||
    (checkoutResponse as any)?.transactionCheckoutLink ||
    "";

  if (!link) throw new Error("Failed to create TradeSafe checkout link");

  return {
    transactionId,
    checkoutLink: link,
    allocationId,
    fees: {
      productSubtotal: roundToCents(input.totalAmount),
      tradeSafeFixedFee: roundToCents(fees.tradeSafeFixedFee),
      paymentProcessingFee: roundToCents(fees.paymentProcessingFee),
      vatOnFees: roundToCents(fees.vatOnFees),
      platformFee: roundToCents(fees.platformFee),
      totalPayable: roundToCents(fees.totalPayable),
    },
  };
}
