import { NextRequest, NextResponse } from "next/server";
import {
  processTradeSafeEvent,
  verifyTradeSafeWebhookSignature,
} from "@/src/lib/tradesafe-events";

/**
 * POST /api/tradesafe/webhook
 * 
 * ⚠️ SECURITY: This endpoint REQUIRES valid TradeSafe webhook signature
 * 
 * For local development with ngrok:
 * 1. Set TRADESAFE_WEBHOOK_SECRET environment variable
 * 2. Use ngrok to tunnel: ngrok http 3000
 * 3. Update TradeSafe webhook URL to ngrok URL (e.g., https://abc123.ngrok.io/api/tradesafe/webhook)
 * 4. Signatures will be verified with TRADESAFE_WEBHOOK_SECRET
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature =
      request.headers.get("x-tradesafe-signature") ||
      request.headers.get("x-signature") ||
      "";
    const timestamp =
      request.headers.get("x-tradesafe-timestamp") ||
      request.headers.get("x-timestamp") ||
      "";

    // Verify signature - REQUIRED for security
    const isValid = verifyTradeSafeWebhookSignature({
      rawBody,
      signature,
      timestamp,
    });

    if (!isValid) {
      console.error("[TradeSafe Webhook] Invalid signature", {
        signature: signature?.substring(0, 20) + "...",
        timestamp,
      });
      return NextResponse.json(
        { status: "error", error: "Invalid signature" },
        { status: 401 },
      );
    }

    const payload = JSON.parse(rawBody);

    console.log("[TradeSafe Webhook] Authenticated event:", {
      eventType: payload.type || payload.eventType,
      allocationId: payload.allocationId || payload.allocation?.id,
      state: payload.state || payload.allocation?.state,
      timestamp: new Date().toISOString(),
    });

    // Process the TradeSafe event
    const result = await processTradeSafeEvent({
      payload,
      source: "webhook",
    });

    console.log("[TradeSafe Webhook] Processed:", {
      status: result.status,
      eventId: result.eventId,
      eventType: result.eventType,
      allocationId: result.allocationId,
      state: result.state,
    });

    // Always return 200 to acknowledge receipt (TradeSafe may retry otherwise)
    return NextResponse.json({
      status: "received",
      eventId: result.eventId,
      processingStatus: result.status,
    });
  } catch (error) {
    console.error("[TradeSafe Webhook] Error:", error);

    // Still return 200 but with error details for logging
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 200 }, // Return 200 to prevent TradeSafe retry storm
    );
  }
}

export async function GET() {
  return new Response(null, { status: 200 });
}
