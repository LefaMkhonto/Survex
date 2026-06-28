import { NextRequest, NextResponse } from "next/server";
import { db } from "@/src/db";
import { quotes, tradesafe_reconciliation_jobs } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { handlePaymentSuccessByTransactionId } from "@/actions/handle-payment-success";

/**
 * Server-side payment success callback (durable backend handler)
 *
 * POST /api/payment/success?transactionId=xxx
 *
 * This endpoint should be called by:
 * 1. TradeSafe webhook (if configured)
 * 2. External payment processor webhook
 * 3. Manual recovery endpoint (with auth secret)
 *
 * Client-side success pages should still POST here for redundancy,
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

    // Verify transaction exists in quote legacy mapping or reconciliation jobs.
    const quote = await db.query.quotes.findFirst({
      where: eq(quotes.tradesafe_transaction_id, transactionId),
    });

    const reconciliationJob =
      await db.query.tradesafe_reconciliation_jobs.findFirst({
        where: eq(tradesafe_reconciliation_jobs.transaction_id, transactionId),
      });

    if (!quote && !reconciliationJob) {
      // Could be a product order or legacy service transaction
      // Proceed to handler which will check both paths
      console.info(
        `Payment success callback for unknown transactionId: ${transactionId} (source: ${source})`,
      );
    }

    // Call server-side handler (idempotent)
    const result = await handlePaymentSuccessByTransactionId(transactionId);

    // Log outcome for audit trail
    console.info(`Payment success processed`, {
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
      message: result.success || "Payment success handled",
      transactionId,
      source,
    });
  } catch (error) {
    console.error("POST /api/payment/success error", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to process payment success",
      },
      { status: 500 },
    );
  }
}
