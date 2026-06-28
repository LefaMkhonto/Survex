import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  businesses,
  escrow_transaction_messages,
  listing,
  order_items,
  orders,
  profiles,
} from "@/src/db/schema";
import {
  dispatchProductOrder,
  confirmProductOrderDelivery,
  cancelProductOrder,
  acknowledgeProductOrderDispute,
  refundBuyerAfterDispute,
  sellerEscalateOrderToArbitration,
} from "@/actions/product-orders";
import { findEscrowTransactionByOrderId } from "@/src/lib/escrow-transactions";
import { and, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { orderId } = await params;

    const order = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (!order.business_id) {
      return NextResponse.json({ error: "Order has no business" }, { status: 400 });
    }

    const business = await db.query.businesses.findFirst({
      where: and(
        eq(businesses.id, order.business_id),
        eq(businesses.profiles_id, authData.user.id),
      ),
    });
    if (!business) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const escrow = await findEscrowTransactionByOrderId(orderId);
    const items = await db.query.order_items.findMany({
      where: eq(order_items.order_id, orderId),
    });

    const listingIds = items.map((i) => i.listing_id).filter((id): id is string => Boolean(id));
    const listings = listingIds.length
      ? await db.query.listing.findMany({ where: inArray(listing.id, listingIds) })
      : [];

    const buyer = order.profile_id
      ? await db.query.profiles.findFirst({ where: eq(profiles.id, order.profile_id) })
      : null;

    let messages: Array<{
      id: string;
      senderId: string;
      message: string;
      messageType: string;
      createdAt: string;
      isMe: boolean;
      isBuyerMessage: boolean;
    }> = [];

    if (escrow) {
      const rawMessages = await db.query.escrow_transaction_messages.findMany({
        where: eq(escrow_transaction_messages.transaction_id, escrow.id),
        orderBy: (msg, { asc }) => [asc(msg.created_at)],
      });
      messages = rawMessages.map((m) => ({
        id: m.id,
        senderId: m.sender_id,
        message: m.message,
        messageType: m.message_type,
        createdAt: m.created_at,
        isMe: m.sender_id === authData.user.id,
        isBuyerMessage: m.sender_id === order.profile_id,
      }));
    }

    const listingMap = new Map(listings.map((r) => [r.id, r]));

    return NextResponse.json({
      order: {
        id: order.id,
        status: order.status,
        totalAmount: Number(order.total_amount || 0),
        createdAt: order.createdAt,
        updatedAt: order.updated_at,
        completedAt: order.completed_at,
        businessId: order.business_id,
        businessName: business.name,
        buyerName: buyer?.name || buyer?.email || "Buyer",
        buyerEmail: buyer?.email || "",
        transactionId: order.tradesafe_transaction_id,
        allocationId: order.tradesafe_allocation_id,
        trackingNumber: order.tracking_number || null,
        courierName: order.courier_name || null,
        trackingLink: order.tracking_link || null,
        deliveryNotes: order.delivery_notes || null,
        estimatedDeliveryDate: order.estimated_delivery_date || null,
        inTransitAt: order.in_transit_at || null,
        deliveryStreet: order.street || null,
        deliveryCity: order.city || null,
        deliveryTown: order.town || null,
        deliveryProvince: order.province || null,
        deliveryPostalCode: order.postalCode || null,
      },
      escrow: escrow
        ? {
            id: escrow.id,
            status: escrow.status,
            lastActionAt: escrow.last_action_at,
            deliveryConfirmedAt: escrow.delivery_confirmed_at,
            completedAt: escrow.completed_at,
            cancelledAt: escrow.cancelled_at,
            disputeCount: escrow.dispute_count,
            totalPayable: escrow.total_payable,
            milestoneAmount: escrow.milestone_amount,
            tradeSafeFixedFee: escrow.tradesafe_fixed_fee,
            paymentProcessingFee: escrow.payment_processing_fee,
            vatOnFees: escrow.vat_on_fees,
            platformFee: escrow.platform_fee,
          }
        : null,
      items: items.map((item) => {
        const l = item.listing_id ? listingMap.get(item.listing_id) : null;
        return {
          id: item.id,
          listingId: item.listing_id,
          title: l?.title || "Item",
          imageUrl: l?.image_url || "",
          quantity: item.quantity,
          unitPrice: Number(item.unit_price || 0),
          lineTotal: Number(item.line_total || 0),
          selectedCustomisations: item.selected_customisations || [],
        };
      }),
      messages,
    });
  } catch (error) {
    console.error("GET /api/seller-orders/[orderId] error:", error);
    return NextResponse.json({ error: "Failed to fetch order" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { orderId } = await params;
    const body = await request.json();
    const action = body.action as string;

    if (action === "dispatch") {
      const result = await dispatchProductOrder(orderId, {
        trackingNumber: body.trackingNumber,
        courierName: body.courierName,
        trackingLink: body.trackingLink,
        deliveryNotes: body.deliveryNotes,
        estimatedDeliveryDate: body.estimatedDeliveryDate,
      });
      if (result.error) return NextResponse.json(result, { status: 400 });
      return NextResponse.json(result);
    }

    if (action === "confirm_delivery") {
      const result = await confirmProductOrderDelivery(orderId);
      if (result.error) return NextResponse.json(result, { status: 400 });
      return NextResponse.json(result);
    }

    if (action === "cancel") {
      const result = await cancelProductOrder(orderId, body.message);
      if (result.error) return NextResponse.json(result, { status: 400 });
      return NextResponse.json(result);
    }

    if (action === "acknowledge_dispute") {
      const result = await acknowledgeProductOrderDispute(orderId, body.message || "");
      if (result.error) return NextResponse.json(result, { status: 400 });
      return NextResponse.json(result);
    }

    if (action === "refund_buyer") {
      const result = await refundBuyerAfterDispute(orderId, body.message);
      if (result.error) return NextResponse.json(result, { status: 400 });
      return NextResponse.json(result);
    }

    if (action === "escalate_arbitration") {
      const result = await sellerEscalateOrderToArbitration(orderId, body.message);
      if (result.error) return NextResponse.json(result, { status: 400 });
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/seller-orders/[orderId] error:", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
