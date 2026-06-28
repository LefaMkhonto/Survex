import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  escrow_transactions,
  service_milestone_allocations,
} from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/service/allocations/[allocationId]/arbitration
 *
 * Resolves the escrow transaction id + the caller's role (buyer/seller) for a
 * service milestone allocation, so the conversation UI can render the shared
 * evidence-submission and consent components (which are keyed on the escrow
 * transaction id). Returns `{ arbitration: null }` when there is no escrow row
 * yet (e.g. milestone not funded), and 403 if the caller is not a participant.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ allocationId: string }> },
) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { allocationId } = await params;

    const allocation = await db.query.service_milestone_allocations.findFirst({
      where: eq(service_milestone_allocations.id, allocationId),
    });
    if (!allocation) {
      return NextResponse.json({ arbitration: null });
    }

    const escrow = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.milestone_id, allocation.milestone_id),
    });
    if (!escrow) {
      return NextResponse.json({ arbitration: null });
    }

    const isBuyer = escrow.buyer_id === authData.user.id;
    const isSeller = escrow.seller_id === authData.user.id;
    if (!isBuyer && !isSeller) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({
      arbitration: {
        escrowTransactionId: escrow.id,
        status: escrow.status,
        role: isBuyer ? "buyer" : "seller",
      },
    });
  } catch (error) {
    console.error(
      "GET /api/service/allocations/[allocationId]/arbitration error:",
      error,
    );
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
