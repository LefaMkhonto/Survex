import { NextRequest, NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { db } from "@/src/db";
import { quotes, service_milestone_allocations } from "@/src/db/schema";
import { syncTradeSafeAllocationStates } from "@/src/lib/tradesafe-sync";

function isAuthorized(request: NextRequest) {
  const configuredSecret = process.env.TRADESAFE_POLL_SECRET || "";

  if (!configuredSecret) {
    return false;
  }

  const bearer = request.headers.get("authorization") || "";
  const pollHeader = request.headers.get("x-tradesafe-poll-secret") || "";

  if (
    bearer === `Bearer ${configuredSecret}` ||
    pollHeader === configuredSecret
  ) {
    return true;
  }

  return false;
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  try {
    let transactionIds: string[] = [];
    let quoteIds: string[] = [];

    try {
      const body = await request.json();
      if (Array.isArray(body?.transactionIds)) {
        transactionIds = body.transactionIds
          .map((value: unknown) =>
            typeof value === "string" ? value.trim() : "",
          )
          .filter(Boolean);
      }

      if (Array.isArray(body?.quoteIds)) {
        quoteIds = body.quoteIds
          .map((value: unknown) =>
            typeof value === "string" ? value.trim() : "",
          )
          .filter(Boolean);
      }
    } catch {
      // Body is optional; treat invalid or empty JSON as full sync.
    }

    if (quoteIds.length > 0) {
      const [quoteRows, allocationRows] = await Promise.all([
        db.query.quotes.findMany({
          where: inArray(quotes.id, quoteIds),
        }),
        db.query.service_milestone_allocations.findMany({
          where: inArray(service_milestone_allocations.quote_id, quoteIds),
        }),
      ]);

      transactionIds = Array.from(
        new Set(
          [
            ...transactionIds,
            ...quoteRows.map((quote) =>
              (quote.tradesafe_transaction_id || "").trim(),
            ),
            ...allocationRows.map((allocation) =>
              (allocation.tradesafe_transaction_id || "").trim(),
            ),
          ].filter(Boolean),
        ),
      );
    }

    const result = await syncTradeSafeAllocationStates({
      transactionIds,
    });

    if (result.scannedTransactions === 0) {
      return NextResponse.json({
        success: true,
        scannedTransactions: 0,
        processedEvents: 0,
        errors: [],
        message: "No allocations requiring refresh",
      });
    }

    return NextResponse.json({
      success: true,
      scannedTransactions: result.scannedTransactions,
      processedEvents: result.processedEvents,
      errors: result.errors,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to poll TradeSafe states";

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
