import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { db } from "@/src/db";
import { orders, businesses, escrow_transactions } from "@/src/db/schema";
import { eq, inArray } from "drizzle-orm";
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

export default async function CustomerOrdersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const allOrders = await db.query.orders.findMany({
    where: eq(orders.profile_id, user.id),
    orderBy: (o, { desc }) => [desc(o.createdAt)],
  });

  const businessIds = [...new Set(allOrders.map((o) => o.business_id).filter(Boolean))] as string[];
  const businessList = businessIds.length
    ? await db.query.businesses.findMany({ where: (b, { inArray }) => inArray(b.id, businessIds) })
    : [];
  const bizMap = new Map(businessList.map((b) => [b.id, b.name]));

  // Fetch escrow status for disputed orders so we can move TradeSafe-escalated ones to "completed"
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

  function OrderRow({ order }: { order: (typeof allOrders)[0] }) {
    const es = escrowByOrderId.get(order.id);
    const isEscalated = order.status === "disputed" && es &&
      ["ARBITRATION", "ARBITRATION_PENDING", "ARBITRATION_ESCALATED"].includes(es);
    const label = isEscalated ? "Escalated to TradeSafe" : (STATUS_LABELS[order.status] ?? order.status);
    const color = isEscalated
      ? "bg-orange-50 text-orange-700"
      : (STATUS_COLOR[order.status] ?? "bg-slate-100 text-slate-600");

    return (
      <Link
        href={`/customer-dashboard/orders/${order.id}`}
        className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 hover:shadow-sm transition-all"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="font-medium text-slate-900">Order {order.id.slice(0, 8)}</p>
            <p className="text-xs text-slate-500">
              {bizMap.get(order.business_id ?? "") || "Unknown seller"} ·{" "}
              {new Date(order.createdAt).toLocaleDateString("en-ZA")}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className={`text-xs font-medium px-2 py-1 rounded-full ${color}`}>
              {label}
            </span>
            <span className="text-sm font-semibold text-slate-800">
              R{Number(order.total_amount ?? 0).toFixed(2)}
            </span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div className="space-y-2">
        <Link href="/customer-dashboard" className="text-sm text-slate-600 underline">
          ← Dashboard
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Your orders</h1>
        <p className="text-sm text-slate-600">
          All product orders with their escrow status and tracking.
        </p>
      </div>

      {allOrders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-slate-500">No orders yet.</p>
          <Link href="/browse" className="mt-3 inline-block text-sm font-medium text-primary underline">
            Browse products →
          </Link>
        </div>
      ) : (
        <>
          {active.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">Active orders</h2>
                <Badge variant="secondary">{active.length}</Badge>
              </div>
              {active.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
            </section>
          ) : null}

          {completed.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-500">Completed &amp; cancelled</h2>
              {completed.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
