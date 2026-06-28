import { createClient } from "@/lib/supabase/server";
import { dispatchProductOrder } from "@/actions/product-orders";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const body = await request.json();
    const {
      orderId,
      courierName,
      trackingNumber,
      trackingLink,
      deliveryNotes,
      estimatedDeliveryDate,
    } = body;

    if (!orderId || typeof orderId !== "string") {
      return NextResponse.json({ error: "Invalid orderId" }, { status: 400 });
    }

    const result = await dispatchProductOrder(orderId, {
      courierName,
      trackingNumber,
      trackingLink,
      deliveryNotes,
      estimatedDeliveryDate,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: result.success });
  } catch (error) {
    console.error("POST /api/orders/mark-delivered error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 },
    );
  }
}
