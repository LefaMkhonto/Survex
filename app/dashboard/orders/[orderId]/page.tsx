import Link from "next/link";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import ProductOrderTimeline from "@/components/common/ProductOrderTimeline";
import ProductOrderChat from "@/components/common/ProductOrderChat";
import SellerOrderActions from "@/components/dashboard/SellerOrderActions";
import ConsentBanner from "@/components/common/ConsentBanner";

type Message = {
  id: string;
  senderId: string;
  message: string;
  messageType: string;
  createdAt: string;
  isMe: boolean;
  isBuyerMessage: boolean;
};

type SellerOrderResponse = {
  order: {
    id: string;
    status: string;
    totalAmount: number;
    createdAt: string;
    businessName: string;
    buyerName: string;
    buyerEmail: string;
    transactionId: string;
    allocationId: string;
    trackingNumber: string | null;
    courierName: string | null;
    trackingLink: string | null;
    deliveryNotes: string | null;
    estimatedDeliveryDate: string | null;
    inTransitAt: string | null;
    completedAt: string | null;
    deliveryStreet: string | null;
    deliveryCity: string | null;
    deliveryTown: string | null;
    deliveryProvince: string | null;
    deliveryPostalCode: string | null;
  };
  escrow: {
    id: string;
    status: string;
    lastActionAt: string;
    deliveryConfirmedAt: string | null;
    completedAt: string | null;
    cancelledAt: string | null;
    disputeCount: number;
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
    pending_confirmation: "Awaiting Buyer Confirmation",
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

export default async function SellerOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user?.id) return <div className="p-6">You must be logged in.</div>;

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/api/seller-orders/${orderId}`,
    { headers: { Cookie: cookieHeader }, cache: "no-store" },
  );

  if (response.status === 403) return <div className="p-6">You do not have access to this order.</div>;
  if (response.status === 404) return <div className="p-6">Order not found.</div>;
  if (!response.ok) throw new Error("Failed to load order");

  const payload = (await response.json()) as SellerOrderResponse;
  const productSubtotal = payload.items.reduce((sum, i) => sum + i.lineTotal, 0);
  const hasFees = Number(payload.escrow?.milestoneAmount ?? 0) > 0 || Number(payload.escrow?.totalPayable ?? 0) > 0;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/dashboard/orders" className="text-sm text-slate-600 underline">
          ← All orders
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Order {payload.order.id.slice(0, 8)}</h1>
          <Badge className={statusTone(payload.order.status, payload.escrow?.status || "")}>
            {resolveStatusLabel(payload.order.status, payload.escrow?.status || "")}
          </Badge>
        </div>
        <p className="text-sm text-slate-500">
          Buyer: {payload.order.buyerName}
          {payload.order.buyerEmail ? ` · ${payload.order.buyerEmail}` : ""} ·{" "}
          Placed {new Date(payload.order.createdAt).toLocaleString("en-ZA")}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
        {/* ── Left column ── */}
        <div className="space-y-6">
          {/* Order info */}
          <Card>
            <CardHeader>
              <CardTitle>Order Details</CardTitle>
              <CardDescription>
                TradeSafe transaction ID: {payload.order.transactionId || "—"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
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
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Order total (seller payout)</p>
                  <p className="text-sm font-semibold">R{payload.order.totalAmount.toFixed(2)}</p>
                </div>
              </div>

              {/* Delivery address */}
              {(payload.order.deliveryStreet ||
                payload.order.deliveryCity ||
                payload.order.deliveryTown ||
                payload.order.deliveryProvince ||
                payload.order.deliveryPostalCode) ? (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-1">
                  <p className="text-sm font-semibold text-blue-900">Delivery Address</p>
                  {payload.order.deliveryStreet && (
                    <p className="text-sm text-blue-800">{payload.order.deliveryStreet}</p>
                  )}
                  <p className="text-sm text-blue-800">
                    {[
                      payload.order.deliveryTown,
                      payload.order.deliveryCity,
                      payload.order.deliveryProvince,
                      payload.order.deliveryPostalCode,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Delivery address</p>
                  <p className="text-sm text-slate-400 italic">Not provided by buyer</p>
                </div>
              )}

              {/* Tracking */}
              {(payload.order.status === "in_transit" ||
                payload.order.status === "pending_confirmation" ||
                payload.order.status === "funds_released") &&
              (payload.order.trackingNumber || payload.order.courierName) ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                  <p className="text-sm font-semibold text-amber-900">Dispatched</p>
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
                      Tracking link →
                    </a>
                  ) : null}
                  {payload.order.deliveryNotes ? (
                    <p className="text-sm text-amber-800 border-t border-amber-200 pt-2 mt-2">
                      <span className="font-medium">Notes sent to buyer:</span> {payload.order.deliveryNotes}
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
                  <span>Product subtotal (your payout)</span>
                  <span>R{productSubtotal.toFixed(2)}</span>
                </div>
                {hasFees ? (
                  <>
                    <div className="flex justify-between text-slate-500 text-xs">
                      <span>TradeSafe fixed fee (paid by buyer)</span>
                      <span>R{fmt(payload.escrow?.tradeSafeFixedFee)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-xs">
                      <span>Payment processing fee (paid by buyer)</span>
                      <span>R{fmt(payload.escrow?.paymentProcessingFee)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-xs">
                      <span>VAT on fees (paid by buyer)</span>
                      <span>R{fmt(payload.escrow?.vatOnFees)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-xs">
                      <span>Platform protection fee (paid by buyer)</span>
                      <span>R{fmt(payload.escrow?.platformFee)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-slate-900 border-t pt-2">
                      <span>Buyer total paid</span>
                      <span>R{fmt(payload.escrow?.totalPayable)}</span>
                    </div>
                  </>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {/* Chat */}
          <Card>
            <CardHeader>
              <CardTitle>Order Chat</CardTitle>
              <CardDescription>
                Communicate with the buyer. Dispute and system events also appear here.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ProductOrderChat
                orderId={payload.order.id}
                initialMessages={payload.messages}
                currentUserId={user.id}
                viewerRole="seller"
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
                Escrow-protected fulfilment flow.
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
                This order has been cancelled and the buyer has been refunded.
              </p>
            </div>
          )}
          {payload.order.status === "funds_released" && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
              <p className="text-sm font-semibold text-emerald-800">Order Completed</p>
              <p className="text-xs text-emerald-700 mt-1">
                Funds have been released to you. Thank you for using Survex.
              </p>
            </div>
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
              role="seller"
            />
          )}

          <SellerOrderActions
            orderId={payload.order.id}
            escrowId={payload.escrow?.id ?? null}
            orderStatus={payload.order.status}
            escrowStatus={payload.escrow?.status || ""}
            disputeCount={payload.escrow?.disputeCount ?? 0}
            lastActionAt={payload.escrow?.lastActionAt ?? null}
          />
        </div>
      </div>
    </div>
  );
}
