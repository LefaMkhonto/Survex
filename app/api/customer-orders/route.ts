import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { orders } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

/**
 * GET /api/customer-orders
 *
 * Get all product orders for the authenticated customer/buyer.
 * Returns orders in pending/initiated/delivered states (not completed yet).
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const userId = authData.user.id;

    // Fetch all orders for this buyer
    const buyerOrders = await db.query.orders.findMany({
      where: eq(orders.profile_id, userId),
    });

    // Filter to product orders (those with tradesafe_transaction_id set and not fully released)
    const productOrders = buyerOrders.filter(
      (order) => order.tradesafe_transaction_id && order.status !== "funds_released",
    );

    return NextResponse.json({
      orders: productOrders.map((order) => ({
        id: order.id,
        status: order.status, // pending, initiated, delivered, completed
        totalAmount: Number(order.total_amount || 0),
        createdAt: (order as any).createdAt || new Date().toISOString(),
        updatedAt: order.updated_at || new Date().toISOString(),
        businessId: order.business_id,
        transactionId: order.tradesafe_transaction_id,
        allocationId: order.tradesafe_allocation_id,
      })),
      count: productOrders.length,
    });
  } catch (error) {
    console.error("GET /api/customer-orders error:", error);

    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
