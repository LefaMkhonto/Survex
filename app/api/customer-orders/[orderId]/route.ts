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
  acceptDelivery,
  disputeDelivery,
  findEscrowTransactionByOrderId,
} from "@/src/lib/escrow-transactions";
import { cancelProductOrder } from "@/actions/product-orders";
import {
  notifyDeliveryAccepted,
  notifyDisputeRaised,
} from "@/src/lib/order-notifications";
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
      where: and(
        eq(orders.id, orderId),
        eq(orders.profile_id, authData.user.id),
      ),
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const escrow = await findEscrowTransactionByOrderId(order.id);
    const items = await db.query.order_items.findMany({
      where: eq(order_items.order_id, order.id),
    });

    const listingIds = items
      .map((item) => item.listing_id)
      .filter((id): id is string => Boolean(id));

    const listings = listingIds.length
      ? await db.query.listing.findMany({
          where: inArray(listing.id, listingIds),
        })
      : [];

    const business = order.business_id
      ? await db.query.businesses.findFirst({
          where: eq(businesses.id, order.business_id),
        })
      : null;

    const seller = business?.profiles_id
      ? await db.query.profiles.findFirst({ where: eq(profiles.id, business.profiles_id) })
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

    const listingMap = new Map(listings.map((row) => [row.id, row]));

    return NextResponse.json({
      order: {
        id: order.id,
        status: order.status,
        totalAmount: Number(order.total_amount || 0),
        createdAt: order.createdAt,
        updatedAt: order.updated_at,
        completedAt: order.completed_at,
        businessId: order.business_id,
        businessName: business?.name || "",
        sellerName: seller?.name || seller?.email || "Seller",
        transactionId: order.tradesafe_transaction_id,
        allocationId: order.tradesafe_allocation_id,
        deliveryLink: order.deliveryLink || "",
        trackingNumber: order.tracking_number || null,
        courierName: order.courier_name || null,
        trackingLink: order.tracking_link || null,
        deliveryNotes: order.delivery_notes || null,
        estimatedDeliveryDate: order.estimated_delivery_date || null,
        inTransitAt: order.in_transit_at || null,
        // Business delivery settings for fee display
        businessDelivery: business?.delivery ?? false,
        businessDeliveryFee: Number(business?.delivery_fee ?? 0),
        businessConditionalDelivery: business?.conditional_delivery ?? false,
        businessDeliveryThreshold: Number(business?.delivery_price_threshold ?? 0),
        businessDeliveryDiscountPct: Number(business?.delivery_discount_percentage ?? 0),
      },
      escrow: escrow
        ? {
            id: escrow.id,
            status: escrow.status,
            transactionKind: escrow.transaction_kind,
            lastActionAt: escrow.last_action_at,
            deliveryConfirmedAt: escrow.delivery_confirmed_at,
            completedAt: escrow.completed_at,
            cancelledAt: escrow.cancelled_at,
            disputeCount: escrow.dispute_count,
            disputeAttemptNumber: escrow.dispute_attempt_number,
            totalPayable: escrow.total_payable,
            milestoneAmount: escrow.milestone_amount,
            tradeSafeFixedFee: escrow.tradesafe_fixed_fee,
            paymentProcessingFee: escrow.payment_processing_fee,
            vatOnFees: escrow.vat_on_fees,
            platformFee: escrow.platform_fee,
          }
        : null,
      items: items.map((item) => {
        const itemListing = item.listing_id
          ? listingMap.get(item.listing_id)
          : null;

        return {
          id: item.id,
          listingId: item.listing_id,
          title: itemListing?.title || "Item",
          imageUrl: itemListing?.image_url || "",
          quantity: item.quantity,
          unitPrice: Number(item.unit_price || 0),
          lineTotal: Number(item.line_total || 0),
          selectedCustomisations: item.selected_customisations || [],
        };
      }),
      messages,
    });
  } catch (error) {
    console.error("GET /api/customer-orders/[orderId] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch order" },
      { status: 500 },
    );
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
    const action = body.action as "accept" | "dispute" | "cancel";
    const message = typeof body.message === "string" ? body.message : "";

    const order = await db.query.orders.findFirst({
      where: and(
        eq(orders.id, orderId),
        eq(orders.profile_id, authData.user.id),
      ),
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const escrow = await findEscrowTransactionByOrderId(order.id);
    if (!escrow) {
      return NextResponse.json(
        { error: "Escrow transaction not found for this order" },
        { status: 404 },
      );
    }

    if (action === "accept") {
      await acceptDelivery({
        transactionId: escrow.id,
        actorId: authData.user.id,
      });
      notifyDeliveryAccepted(orderId).catch(() => null);
      return NextResponse.json({ success: "Delivery accepted" });
    }

    if (action === "dispute") {
      await disputeDelivery({
        transactionId: escrow.id,
        actorId: authData.user.id,
        message,
      });
      notifyDisputeRaised(orderId, message || undefined).catch(() => null);
      return NextResponse.json({ success: "Dispute opened" });
    }

    if (action === "cancel") {
      const result = await cancelProductOrder(orderId, message);
      if (result.error) return NextResponse.json(result, { status: 400 });
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/customer-orders/[orderId] error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update order",
      },
      { status: 500 },
    );
  }
}
