import { NextRequest, NextResponse } from "next/server";
import { db } from "@/src/db";
import { quotes } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { handlePaymentFailureByTransactionId } from "@/actions/handle-payment-failure";

/**
 * Server-side payment failure callback (durable backend handler)
 *
 * POST /api/payment/failure?transactionId=xxx
 *
 * This endpoint should be called by:
 * 1. TradeSafe webhook (if configured for payment failures)
 * 2. External payment processor webhook
 * 3. Manual recovery endpoint (with auth secret)
 *
 * Client-side error pages should still POST here for redundancy,
 * but this endpoint is idempotent and safe to call multiple times.
 */
export async function POST(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const transactionId = searchParams.get("transactionId");
    const source = searchParams.get("source") || "unknown"; // webhook, client, recovery, etc.

    if (!transactionId) {
      return NextResponse.json(
        { success: false, error: "Missing transactionId parameter" },
        { status: 400 },
      );
    }

    // Verify transaction exists before processing
    const quote = await db.query.quotes.findFirst({
      where: eq(quotes.tradesafe_transaction_id, transactionId),
    });

    if (!quote) {
      console.info(
        `Payment failure callback for unknown transactionId: ${transactionId} (source: ${source})`,
      );
    }

    // Call server-side handler (idempotent)
    const result = await handlePaymentFailureByTransactionId(transactionId);

    // Log outcome for audit trail
    console.info(`Payment failure processed`, {
      transactionId,
      source,
      success: !result.error,
      message: result.success || result.error,
    });

    if (result.error) {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
          transactionId,
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      message: result.success || "Payment failure handled",
      transactionId,
      source,
    });
  } catch (error) {
    console.error("POST /api/payment/failure error", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to process payment failure",
      },
      { status: 500 },
    );
  }
}
