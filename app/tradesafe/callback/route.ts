// app/api/tradesafe/callback/route.ts
import { NextRequest, NextResponse } from "next/server";
import {
  processTradeSafeEvent,
  verifyTradeSafeWebhookSignature,
} from "@/src/lib/tradesafe-events";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature =
      req.headers.get("x-tradesafe-signature") ||
      req.headers.get("x-signature") ||
      "";
    const timestamp =
      req.headers.get("x-tradesafe-timestamp") ||
      req.headers.get("x-timestamp") ||
      "";

    const isValid = verifyTradeSafeWebhookSignature({
      rawBody,
      signature,
      timestamp,
    });

    if (!isValid) {
      return NextResponse.json(
        { success: false, error: "Invalid signature" },
        { status: 401 },
      );
    }

    const body = JSON.parse(rawBody);
    const result = await processTradeSafeEvent({
      payload: body,
      source: "webhook",
    });

    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Internal Server Error" },
      { status: 500 },
    );
  }
}
