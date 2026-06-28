"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses, orders } from "@/src/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  notifyOrderDispatched,
  notifyDeliveryPendingConfirmation,
  notifyDisputeAcknowledged,
  notifyRefundIssued,
  notifyArbitrationStarted,
  notifyOrderCancelled,
} from "@/src/lib/order-notifications";
import {
  ESCROW_STATUSES,
  createEscrowTransaction,
  findEscrowTransactionByOrderId,
  sendProductForDelivery,
  confirmProductDelivery,
  requestProductCancel,
  acknowledgeProductDisputeResolution,
  sellerRefundAfterDispute,
  sellerEscalateToArbitration,
} from "@/src/lib/escrow-transactions";

type ActionResult = { success?: string; error?: string };

async function resolveSellerEscrow(orderId: string, userId: string) {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
  });
  if (!order) return { error: "Order not found" as const };

  if (!order.business_id) return { error: "Order is missing a business" as const };
  if (!order.tradesafe_transaction_id || !order.tradesafe_allocation_id)
    return { error: "Order is missing TradeSafe transaction data" as const };

  const business = await db.query.businesses.findFirst({
    where: and(
      eq(businesses.id, order.business_id),
      eq(businesses.profiles_id, userId),
    ),
  });
  if (!business) return { error: "Only the seller can act on this order" as const };

  let escrow = await findEscrowTransactionByOrderId(order.id);
  if (!escrow && order.profile_id) {
    escrow = await createEscrowTransaction({
      transactionKind: "product",
      buyerId: order.profile_id,
      sellerId: business.profiles_id!,
      businessId: order.business_id,
      orderId: order.id,
      tradesafeTransactionId: order.tradesafe_transaction_id,
      tradesafeAllocationId: order.tradesafe_allocation_id,
      status: ESCROW_STATUSES.INITIATED,
    });
  }
  if (!escrow) return { error: "Escrow transaction is missing for this order" as const };

  return { order, escrow, sellerId: userId };
}

export async function dispatchProductOrder(
  orderId: string,
  input: {
    trackingNumber?: string;
    courierName?: string;
    trackingLink?: string;
    deliveryNotes?: string;
    estimatedDeliveryDate?: string;
  },
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) return { error: "Unauthenticated" };

    const resolved = await resolveSellerEscrow(orderId, authData.user.id);
    if ("error" in resolved && !("escrow" in resolved)) return { error: resolved.error };

    const { escrow } = resolved as Awaited<ReturnType<typeof resolveSellerEscrow>> & { escrow: NonNullable<unknown> };

    await sendProductForDelivery({
      transactionId: (escrow as { id: string }).id,
      actorId: authData.user.id,
      ...input,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/customer-dashboard/orders/${orderId}`);

    notifyOrderDispatched(orderId).catch(() => null);

    return { success: "Order dispatched. Buyer has been notified." };
  } catch (error) {
    console.error("dispatchProductOrder error:", error);
    return { error: error instanceof Error ? error.message : "Failed to dispatch order" };
  }
}

export async function confirmProductOrderDelivery(
  orderId: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) return { error: "Unauthenticated" };

    const resolved = await resolveSellerEscrow(orderId, authData.user.id);
    if ("error" in resolved && !("escrow" in resolved)) return { error: resolved.error };

    const { escrow } = resolved as Awaited<ReturnType<typeof resolveSellerEscrow>> & { escrow: NonNullable<unknown> };

    await confirmProductDelivery({
      transactionId: (escrow as { id: string }).id,
      actorId: authData.user.id,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/customer-dashboard/orders/${orderId}`);

    notifyDeliveryPendingConfirmation(orderId).catch(() => null);

    return {
      success:
        "Delivery confirmed. Buyer has 24 hours to accept or dispute.",
    };
  } catch (error) {
    console.error("confirmProductOrderDelivery error:", error);
    return {
      error:
        error instanceof Error ? error.message : "Failed to confirm delivery",
    };
  }
}

export async function cancelProductOrder(
  orderId: string,
  message?: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) return { error: "Unauthenticated" };

    const order = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
    });
    if (!order) return { error: "Order not found" };

    const escrow = await findEscrowTransactionByOrderId(orderId);
    if (!escrow) return { error: "Escrow not found for this order" };

    await requestProductCancel({
      transactionId: escrow.id,
      actorId: authData.user.id,
      message,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/customer-dashboard/orders/${orderId}`);

    notifyOrderCancelled(orderId).catch(() => null);

    return { success: "Cancellation requested." };
  } catch (error) {
    console.error("cancelProductOrder error:", error);
    return { error: error instanceof Error ? error.message : "Failed to cancel order" };
  }
}

export async function acknowledgeProductOrderDispute(
  orderId: string,
  message: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) return { error: "Unauthenticated" };

    const escrow = await findEscrowTransactionByOrderId(orderId);
    if (!escrow) return { error: "Escrow not found for this order" };

    await acknowledgeProductDisputeResolution({
      transactionId: escrow.id,
      actorId: authData.user.id,
      message,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/customer-dashboard/orders/${orderId}`);

    notifyDisputeAcknowledged(orderId).catch(() => null);

    return { success: "Dispute acknowledged. You can now re-dispatch the order." };
  } catch (error) {
    console.error("acknowledgeProductOrderDispute error:", error);
    return { error: error instanceof Error ? error.message : "Failed to acknowledge dispute" };
  }
}

export async function refundBuyerAfterDispute(
  orderId: string,
  message?: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) return { error: "Unauthenticated" };

    const escrow = await findEscrowTransactionByOrderId(orderId);
    if (!escrow) return { error: "Escrow not found for this order" };

    await sellerRefundAfterDispute({
      transactionId: escrow.id,
      actorId: authData.user.id,
      message,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/customer-dashboard/orders/${orderId}`);

    notifyRefundIssued(orderId).catch(() => null);

    return { success: "Refund issued to buyer." };
  } catch (error) {
    console.error("refundBuyerAfterDispute error:", error);
    return { error: error instanceof Error ? error.message : "Failed to issue refund" };
  }
}

export async function sellerEscalateOrderToArbitration(
  orderId: string,
  message?: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) return { error: "Unauthenticated" };

    const escrow = await findEscrowTransactionByOrderId(orderId);
    if (!escrow) return { error: "Escrow not found for this order" };

    await sellerEscalateToArbitration({
      transactionId: escrow.id,
      actorId: authData.user.id,
      message,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/customer-dashboard/orders/${orderId}`);

    notifyArbitrationStarted(orderId).catch(() => null);

    return { success: "Escalated to arbitration. Funds are now frozen." };
  } catch (error) {
    console.error("sellerEscalateOrderToArbitration error:", error);
    return { error: error instanceof Error ? error.message : "Failed to escalate to arbitration" };
  }
}

// ── Legacy shim — kept for backward-compat with the mark-delivered API route ──
export async function markProductOrderDelivered(
  orderId: string,
): Promise<ActionResult> {
  return dispatchProductOrder(orderId, {});
}

interface GetProductOrdersResult {
  success?: string;
  error?: string;
  orders?: Array<{
    id: string;
    status: string;
    total_amount: number;
    created_at: string;
    updated_at: string;
    business_id: string;
    tracking_number: string;
    courier_name: string;
    tracking_link: string;
  }>;
}

export async function getSellerProductOrders(): Promise<GetProductOrdersResult> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const sellerBusinesses = await db.query.businesses.findMany({
      where: eq(businesses.profiles_id, authData.user.id),
    });

    if (sellerBusinesses.length === 0) {
      return { orders: [] };
    }

    const businessIds = sellerBusinesses.map((business) => business.id);

    const sellerOrders = await db.query.orders.findMany({
      where: inArray(orders.business_id, businessIds),
    });

    return {
      success: `Found ${sellerOrders.length} orders`,
      orders: sellerOrders.map((orderRow) => ({
        id: orderRow.id,
        status: orderRow.status,
        total_amount: Number(orderRow.total_amount || 0),
        created_at: orderRow.createdAt || "",
        updated_at: orderRow.updated_at || "",
        business_id: orderRow.business_id || "",
        tracking_number: orderRow.tracking_number || "",
        courier_name: orderRow.courier_name || "",
        tracking_link: orderRow.tracking_link || "",
      })),
    };
  } catch (error) {
    console.error("getSellerProductOrders error:", error);
    return { error: error instanceof Error ? error.message : "Failed to fetch seller orders" };
  }
}
