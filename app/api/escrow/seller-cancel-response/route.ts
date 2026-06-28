import { NextResponse } from "next/server";
import { respondToCancel } from "@/src/lib/escrow-transactions";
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

    const accept = Boolean(body?.accept);
    const transaction = await respondToCancel({
      transactionId,
      actorId,
      accept,
      message: typeof body?.message === "string" ? body.message : null,
    });

    return NextResponse.json({ data: transaction });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to respond to cancel request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
