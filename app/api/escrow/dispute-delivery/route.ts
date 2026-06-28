import { NextResponse } from "next/server";
import { disputeDelivery } from "@/src/lib/escrow-transactions";
import { getCurrentUserId } from "@/lib/get-current-user-id";

export async function POST(request: Request) {
  try {
    const actorId = await getCurrentUserId();
    if (!actorId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const transactionId = String(body?.transactionId || "").trim();

    if (!transactionId) {
      return NextResponse.json(
        { error: "transactionId is required" },
        { status: 400 },
      );
    }

    const transaction = await disputeDelivery({
      transactionId,
      actorId,
      message: typeof body?.message === "string" ? body.message : null,
    });

    return NextResponse.json({ data: transaction });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to dispute delivery";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
