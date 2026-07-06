import Link from "next/link";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { calculateDeliveryFee } from "@/src/lib/fee-calculator";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import ProductOrderActions from "@/components/common/ProductOrderActions";
import ProductOrderTimeline from "@/components/common/ProductOrderTimeline";
import ProductOrderChat from "@/components/common/ProductOrderChat";
import ProductOrderReview from "@/components/common/ProductOrderReview";
import ConsentBanner from "@/components/common/ConsentBanner";
import { db } from "@/src/db";
import { reviews } from "@/src/db/schema";
import { and, eq } from "drizzle-orm";

type Message = {
  id: string;
  senderId: string;
  message: string;
  messageType: string;
  createdAt: string;
  isMe: boolean;
  isBuyerMessage: boolean;
};

type OrderResponse = {
  order: {
    id: string;
    status: string;
    totalAmount: number;
    createdAt: string;
    updatedAt: string;
    completedAt: string | null;
    businessId: string | null;
    businessName: string;
    sellerName: string;
    transactionId: string;
    allocationId: string;
    deliveryLink: string;
    trackingNumber: string | null;
    courierName: string | null;
    trackingLink: string | null;
    deliveryNotes: string | null;
    estimatedDeliveryDate: string | null;
    inTransitAt: string | null;
    businessDelivery: boolean;
    businessDeliveryFee: number;
    businessConditionalDelivery: boolean;
    businessDeliveryThreshold: number;
    businessDeliveryDiscountPct: number;
  };
  escrow: {
    id: string;
    status: string;
    lastActionAt: string;
    deliveryConfirmedAt: string | null;
    completedAt: string | null;
    cancelledAt: string | null;
    disputeCount: number;
    disputeAttemptNumber: number;
    totalPayable: string | number | null;
    milestoneAmount: string | number | null;
    tradeSafeFixedFee: string | number | null;
    paymentProcessingFee: string | number | null;
    vatOnFees: string | number | null;
    platformFee: string | number | null;
  } | null;
  items: Array<{
    id: string;
    listingId: string | null;
    title: string;
    imageUrl: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    selectedCustomisations: Array<{
      groupName: string;
      selectedOptions: Array<{ label: string }>;
    }>;
  }>;
  messages: Message[];
};

const TRADESAFE_ESCALATED_ESCROW = new Set([
  "ARBITRATION", "ARBITRATION_PENDING", "ARBITRATION_ESCALATED",
]);

function resolveStatusLabel(orderStatus: string, escrowStatus: string): string {
  if (orderStatus === "disputed" && TRADESAFE_ESCALATED_ESCROW.has(escrowStatus))
    return "Escalated to TradeSafe";
  const map: Record<string, string> = {
    payment_pending: "Payment Pending",
    funds_received: "Funds Secured",
    in_transit: "In Transit",
    pending_confirmation: "Awaiting Your Confirmation",
    funds_released: "Completed",
    cancelled: "Cancelled",
    disputed: "Disputed",
  };
  return map[orderStatus] ?? orderStatus;
}

function statusTone(orderStatus: string, escrowStatus = "") {
  if (orderStatus === "disputed" && TRADESAFE_ESCALATED_ESCROW.has(escrowStatus))
    return "bg-orange-50 text-orange-700 border-orange-200";
  if (orderStatus === "funds_released") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (orderStatus === "pending_confirmation") return "bg-violet-50 text-violet-700 border-violet-200";
  if (orderStatus === "in_transit") return "bg-amber-50 text-amber-700 border-amber-200";
  if (orderStatus === "funds_received") return "bg-blue-50 text-blue-700 border-blue-200";
  if (orderStatus === "disputed") return "bg-rose-50 text-rose-700 border-rose-200";
  if (orderStatus === "cancelled") return "bg-red-50 text-red-700 border-red-200";
  return "bg-slate-50 text-slate-700 border-slate-200";
}

function fmt(val: string | number | null | undefined) {
  const n = Number(val ?? 0);
  return isNaN(n) ? "0.00" : n.toFixed(2);
}

export default async function ProductOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user?.id) {
    return <div className="p-6">You must be logged in.</div>;
  }

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/api/customer-orders/${orderId}`,
    { headers: { Cookie: cookieHeader }, cache: "no-store" },
  );

  if (response.status === 401) return <div className="p-6">You must be logged in.</div>;
  if (response.status === 404) return <div className="p-6">Order not found.</div>;
  if (!response.ok) throw new Error("Failed to load order details");

  const payload = (await response.json()) as OrderResponse;

  const isReviewable =
    payload.order.status === "funds_released" ||
    payload.order.status === "completed";

  const existingReview = isReviewable
    ? await db.query.reviews.findFirst({
        where: and(
          eq(reviews.transaction_type, "product"),
          eq(reviews.transaction_id, orderId),
          eq(reviews.reviewer_profile_id, user.id),
        ),
        columns: { rating: true, comment: true },
      })
    : null;

  const productSubtotal = payload.items.reduce((sum, i) => sum + i.lineTotal, 0);
  const hasFees =
    Number(payload.escrow?.milestoneAmount ?? 0) > 0 ||
    Number(payload.escrow?.totalPayable ?? 0) > 0;

  const delivery = calculateDeliveryFee(productSubtotal, {
    delivery: payload.order.businessDelivery,
    delivery_fee: payload.order.businessDeliveryFee,
    conditional_delivery: payload.order.businessConditionalDelivery,
    delivery_price_threshold: payload.order.businessDeliveryThreshold,
    delivery_discount_percentage: payload.order.businessDeliveryDiscountPct,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="space-y-2">
        <Link href="/customer-dashboard/orders" className="text-sm text-slate-600 underline">
          ← All orders
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Order tracking</h1>
        <p className="max-w-2xl text-sm text-slate-600">
          Follow your order through TradeSafe escrow and take action once it arrives.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
        {/* ── Left column ── */}
        <div className="space-y-6">
          {/* Order header */}
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                Order {payload.order.id.slice(0, 8)}
                <Badge className={statusTone(payload.order.status, payload.escrow?.status || "")}>
                  {resolveStatusLabel(payload.order.status, payload.escrow?.status || "")}
                </Badge>
              </CardTitle>
              <CardDescription>
                {payload.order.businessName || "Seller"} · Placed{" "}
                {new Date(payload.order.createdAt).toLocaleString("en-ZA")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Order metadata */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Order ID</p>
                  <p className="text-sm font-mono">{payload.order.id.slice(0, 12)}…</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Escrow status</p>
                  <p className="text-sm font-semibold break-words leading-snug">
                    {(payload.escrow?.status || "Not yet linked").replace(/_/g, " ")}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Dispute count</p>
                  <p className="text-sm font-semibold">{payload.escrow?.disputeCount ?? 0} of 3</p>
                </div>
              </div>

              {/* Tracking info */}
              {(payload.order.status === "in_transit" ||
                payload.order.status === "pending_confirmation" ||
                payload.order.status === "funds_released") &&
              (payload.order.trackingNumber || payload.order.courierName || payload.order.trackingLink || payload.order.deliveryNotes) ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                  <p className="text-sm font-semibold text-amber-900">Delivery Details</p>
                  {payload.order.courierName ? (
                    <p className="text-sm text-amber-800">
                      <span className="font-medium">Courier:</span> {payload.order.courierName}
                    </p>
                  ) : null}
                  {payload.order.trackingNumber ? (
                    <p className="text-sm text-amber-800">
                      <span className="font-medium">Tracking #:</span> {payload.order.trackingNumber}
                    </p>
                  ) : null}
                  {payload.order.estimatedDeliveryDate ? (
                    <p className="text-sm text-amber-800">
                      <span className="font-medium">Expected by:</span>{" "}
                      {new Date(payload.order.estimatedDeliveryDate).toLocaleDateString("en-ZA")}
                    </p>
                  ) : null}
                  {payload.order.trackingLink ? (
                    <a
                      href={payload.order.trackingLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-sm font-medium text-blue-700 underline"
                    >
                      Track your order →
                    </a>
                  ) : null}
                  {payload.order.deliveryNotes ? (
                    <p className="text-sm text-amber-800 border-t border-amber-200 pt-2 mt-2">
                      <span className="font-medium">Note:</span> {payload.order.deliveryNotes}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* Items */}
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Items</h2>
                {payload.items.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="font-medium text-slate-900">{item.title}</p>
                        {item.selectedCustomisations.length > 0 ? (
                          <div className="space-y-1 text-xs text-slate-500">
                            {item.selectedCustomisations.map((group, index) => (
                              <p key={`${item.id}-${index}`}>
                                {group.groupName}:{" "}
                                {group.selectedOptions.map((o) => o.label).join(", ")}
                              </p>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <Badge variant="secondary">Qty {item.quantity}</Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-sm">
                      <span className="text-slate-500">
                        R{item.unitPrice.toFixed(2)} × {item.quantity}
                      </span>
                      <span className="font-semibold">R{item.lineTotal.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Fee breakdown */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
                <h2 className="font-semibold text-slate-900">Fee breakdown</h2>
                <div className="flex justify-between text-slate-600">
                  <span>Product subtotal</span>
                  <span>R{productSubtotal.toFixed(2)}</span>
                </div>

                {/* Delivery fee */}
                {delivery.available ? (
                  delivery.meetsThreshold ? (
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Delivery fee
                        {delivery.conditional && delivery.discountPct > 0
                          ? ` (${delivery.discountPct}% discount applied)`
                          : ""}
                      </span>
                      <span>
                        {delivery.chargedFee === 0
                          ? "Free"
                          : `R${delivery.chargedFee.toFixed(2)}`}
                        {delivery.discountPct > 0 && delivery.chargedFee > 0 ? (
                          <span className="ml-1 text-xs line-through text-slate-400">
                            R{delivery.baseFee.toFixed(2)}
                          </span>
                        ) : null}
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-xs text-amber-800">
                      Delivery available on orders over R{delivery.threshold.toFixed(2)} — not charged for this order.
                    </div>
                  )
                ) : null}

                {hasFees ? (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>TradeSafe fixed fee</span>
                      <span>R{fmt(payload.escrow?.tradeSafeFixedFee)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Payment processing fee</span>
                      <span>R{fmt(payload.escrow?.paymentProcessingFee)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>VAT on fees</span>
                      <span>R{fmt(payload.escrow?.vatOnFees)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Platform protection fee</span>
                      <span>R{fmt(payload.escrow?.platformFee)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-slate-900 border-t pt-2">
                      <span>Total paid</span>
                      <span>R{fmt(payload.escrow?.totalPayable)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between font-semibold text-slate-900 border-t pt-2">
                    <span>Total</span>
                    <span>R{(productSubtotal + delivery.chargedFee).toFixed(2)}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Chat */}
          <Card>
            <CardHeader>
              <CardTitle>Order Chat</CardTitle>
              <CardDescription>
                Message the seller about your order. Dispute comments and system events also appear here.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ProductOrderChat
                orderId={payload.order.id}
                initialMessages={payload.messages}
                currentUserId={user.id}
                viewerRole="buyer"
              />
            </CardContent>
          </Card>
        </div>

        {/* ── Right column ── */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Order Lifecycle</CardTitle>
              <CardDescription>
                Funds are protected by TradeSafe escrow throughout.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ProductOrderTimeline
                orderStatus={payload.order.status}
                escrowStatus={payload.escrow?.status || ""}
                deliveryConfirmedAt={payload.escrow?.deliveryConfirmedAt}
                inTransitAt={payload.order.inTransitAt}
              />
            </CardContent>
          </Card>

          {/* Terminal state banners */}
          {payload.order.status === "cancelled" && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center">
              <p className="text-sm font-semibold text-red-800">Order Cancelled</p>
              <p className="text-xs text-red-700 mt-1">
                This order has been cancelled and funds have been refunded.
              </p>
            </div>
          )}
          {payload.order.status === "funds_released" && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
              <p className="text-sm font-semibold text-emerald-800">Order Completed</p>
              <p className="text-xs text-emerald-700 mt-1">
                Funds have been released to the seller. Thank you for using Survex.
              </p>
            </div>
          )}

          {isReviewable && (
            <ProductOrderReview
              orderId={payload.order.id}
              existingReview={
                existingReview
                  ? { rating: existingReview.rating ?? 5, comment: existingReview.comment ?? "" }
                  : null
              }
            />
          )}
          {payload.order.status === "disputed" &&
            TRADESAFE_ESCALATED_ESCROW.has(payload.escrow?.status || "") && (
            <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-center">
              <p className="text-sm font-semibold text-orange-800">Escalated to TradeSafe</p>
              <p className="text-xs text-orange-700 mt-1">
                TradeSafe&apos;s arbitration team is handling this dispute. They will contact
                both parties directly with their final decision.
              </p>
            </div>
          )}

          {payload.escrow?.id && payload.order.status === "disputed" &&
            !TRADESAFE_ESCALATED_ESCROW.has(payload.escrow.status) && (
            <ConsentBanner
              escrowTransactionId={payload.escrow.id}
              role="buyer"
            />
          )}

          <ProductOrderActions
            orderId={payload.order.id}
            escrowId={payload.escrow?.id || null}
            escrowStatus={payload.escrow?.status || ""}
            orderStatus={payload.order.status}
          />
        </div>
      </div>
    </div>
  );
}
