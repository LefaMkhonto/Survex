export const dynamic = "force-dynamic";

import Link from "next/link";
import { getSellerProductOrders } from "@/actions/product-orders";
import { db } from "@/src/db";
import { escrow_transactions } from "@/src/db/schema";
import { inArray } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";

const STATUS_LABELS: Record<string, string> = {
  payment_pending: "Payment Pending",
  funds_received: "Funds Secured",
  in_transit: "In Transit",
  pending_confirmation: "Awaiting Confirmation",
  funds_released: "Funds Released",
  cancelled: "Cancelled",
  disputed: "Disputed",
};

const STATUS_COLOR: Record<string, string> = {
  payment_pending: "bg-slate-100 text-slate-700",
  funds_received: "bg-blue-50 text-blue-700",
  in_transit: "bg-amber-50 text-amber-700",
  pending_confirmation: "bg-violet-50 text-violet-700",
  funds_released: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-red-50 text-red-700",
  disputed: "bg-rose-50 text-rose-700",
};

export default async function SellerOrdersPage() {
  const result = await getSellerProductOrders();
  const allOrders = result.orders ?? [];

  // Fetch escrow status for disputed orders so TradeSafe-escalated ones appear in "completed"
  const disputedIds = allOrders.filter((o) => o.status === "disputed").map((o) => o.id);
  const disputedEscrows = disputedIds.length
    ? await db
        .select({ order_id: escrow_transactions.order_id, status: escrow_transactions.status })
        .from(escrow_transactions)
        .where(inArray(escrow_transactions.order_id, disputedIds))
    : [];
  const escrowByOrderId = new Map(
    disputedEscrows.filter((e) => e.order_id != null).map((e) => [e.order_id!, e.status]),
  );

  const TERMINAL_ESCROW = new Set(["ARBITRATION", "ARBITRATION_PENDING", "ARBITRATION_ESCALATED", "CANCELLED", "COMPLETED"]);
  const isTerminal = (o: (typeof allOrders)[0]) => {
    if (o.status === "funds_released" || o.status === "cancelled") return true;
    if (o.status === "disputed") {
      const es = escrowByOrderId.get(o.id);
      if (es && TERMINAL_ESCROW.has(es)) return true;
    }
    return false;
  };

  const active = allOrders.filter((o) => !isTerminal(o));
  const completed = allOrders.filter((o) => isTerminal(o));

  const ESCALATED = new Set(["ARBITRATION", "ARBITRATION_PENDING", "ARBITRATION_ESCALATED"]);
  function orderLabel(order: (typeof allOrders)[0]) {
    const es = escrowByOrderId.get(order.id);
    if (order.status === "disputed" && es && ESCALATED.has(es)) return "Escalated to TradeSafe";
    return STATUS_LABELS[order.status] ?? order.status;
  }
  function orderColor(order: (typeof allOrders)[0]) {
    const es = escrowByOrderId.get(order.id);
    if (order.status === "disputed" && es && ESCALATED.has(es)) return "bg-orange-50 text-orange-700";
    return STATUS_COLOR[order.status] ?? "bg-slate-100 text-slate-600";
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Product Orders</h1>
          <p className="text-sm text-slate-500">
            Manage and track all orders from your customers.
          </p>
        </div>
        <Badge variant="secondary">{allOrders.length} total</Badge>
      </div>

      {result.error ? (
        <p className="text-sm text-red-600">{result.error}</p>
      ) : null}

      {allOrders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-slate-500">No orders yet.</p>
          <p className="text-xs text-slate-400 mt-1">Orders appear here once customers check out.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {active.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">Active</h2>
                <Badge variant="secondary">{active.length}</Badge>
              </div>
              <div className="space-y-2">
                {active.map((order) => (
                  <Link
                    key={order.id}
                    href={`/dashboard/orders/${order.id}`}
                    className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="font-medium text-slate-900">Order {order.id.slice(0, 8)}</p>
                        <p className="text-xs text-slate-500">
                          R{order.total_amount.toFixed(2)} ·{" "}
                          {new Date(order.created_at).toLocaleDateString("en-ZA")}
                        </p>
                        {order.tracking_number ? (
                          <p className="text-xs text-amber-700">
                            Tracking: {order.tracking_number}
                            {order.courier_name ? ` · ${order.courier_name}` : ""}
                          </p>
                        ) : null}
                      </div>
                      <span
                        className={`text-xs font-medium px-2 py-1 rounded-full ${orderColor(order)}`}
                      >
                        {orderLabel(order)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {completed.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-600">Completed &amp; Cancelled</h2>
              <div className="space-y-2">
                {completed.map((order) => (
                  <Link
                    key={order.id}
                    href={`/dashboard/orders/${order.id}`}
                    className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 hover:shadow-sm transition-all opacity-70"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="font-medium text-slate-900">Order {order.id.slice(0, 8)}</p>
                        <p className="text-xs text-slate-500">
                          R{order.total_amount.toFixed(2)} ·{" "}
                          {new Date(order.created_at).toLocaleDateString("en-ZA")}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-medium px-2 py-1 rounded-full ${orderColor(order)}`}
                      >
                        {orderLabel(order)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
