import Link from "next/link";
import { cookies } from "next/headers";
import { ShoppingCart, MessageSquare, ReceiptText, BookOpen } from "lucide-react";
import MilestoneCalendarWidget, {
  type MilestoneEvent,
} from "@/components/dashboard/MilestoneCalendarWidget";

type ConversationRow = {
  id: string;
  businessName: string;
  listingTitle: string;
  latest_message_at: string | null;
};

type QuoteRow = {
  id: string;
  conversation_id: string;
  listingTitle: string;
  businessName: string;
  status: string;
  total: string | number;
};

type CartItemRow = {
  id: string;
  listing_id: string | null;
  quantity: number;
  calculated_unit_price?: string | number | null;
  line_total?: string | number | null;
};

type CartListingRow = {
  id: string;
  title: string;
  base_price: string | number | null;
  price: string | number | null;
};

type CalendarEvent = {
  id: string;
  title: string;
  amount: string | number;
  status: string;
  expectedDate: string | null;
  listingTitle: string;
};

type ProductOrderRow = {
  id: string;
  status: string;
  businessName: string;
  total_amount: string | number | null;
  createdAt: string;
};

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  accepted: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  in_progress: "bg-blue-50 text-blue-700",
  completed: "bg-slate-100 text-slate-600",
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  payment_pending: "Payment Pending",
  funds_received: "Funds Secured",
  in_transit: "In Transit",
  pending_confirmation: "Awaiting Confirmation",
  funds_released: "Funds Released",
  cancelled: "Cancelled",
  disputed: "Disputed",
};

const ORDER_STATUS_COLOR: Record<string, string> = {
  payment_pending: "bg-slate-100 text-slate-700",
  funds_received: "bg-blue-50 text-blue-700",
  in_transit: "bg-amber-50 text-amber-700",
  pending_confirmation: "bg-violet-50 text-violet-700",
  funds_released: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-red-50 text-red-700",
  disputed: "bg-rose-50 text-rose-700",
};

export default async function CustomerDashboardPage() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  const [dashResp, calResp] = await Promise.all([
    fetch(`${baseUrl}/api/customer-dashboard`, {
      headers: { Cookie: cookieHeader },
      cache: "no-store",
    }),
    fetch(`${baseUrl}/api/customer-dashboard/calendar`, {
      headers: { Cookie: cookieHeader },
      cache: "no-store",
    }),
  ]);

  if (dashResp.status === 401) {
    return <div className="p-6">You must be logged in.</div>;
  }
  if (!dashResp.ok) {
    throw new Error("Failed to fetch customer dashboard data");
  }

  const { conversations, quoteRows, cartItems, cartListings, productOrders } =
    (await dashResp.json()) as {
      conversations: ConversationRow[];
      quoteRows: QuoteRow[];
      cartItems: CartItemRow[];
      cartListings: CartListingRow[];
      productOrders: ProductOrderRow[];
    };

  let milestoneEvents: MilestoneEvent[] = [];
  if (calResp.ok) {
    const { events } = (await calResp.json()) as { events: CalendarEvent[] };
    milestoneEvents = (events ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      expectedDate: e.expectedDate,
      status: e.status,
      amount: e.amount,
      listingTitle: e.listingTitle,
    }));
  }

  const cartListingMap = new Map(cartListings.map((l) => [l.id, l]));
  const cartTotal = cartItems.reduce((sum, item) => {
    const listing = item.listing_id ? cartListingMap.get(item.listing_id) : null;
    const unit = Number(
      item.calculated_unit_price || listing?.base_price || listing?.price || 0,
    );
    return sum + Number(item.line_total || unit * item.quantity);
  }, 0);

  const activeQuotes = quoteRows.filter(
    (q) => q.status !== "rejected" && q.status !== "completed",
  );

  const activeOrders = productOrders.filter(
    (o) => o.status !== "funds_released" && o.status !== "cancelled",
  );

  const recentConvos = conversations.slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Your orders, quotes, and marketplace activity.
          </p>
        </div>
        <Link
          href="/guides"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline shrink-0"
        >
          <BookOpen className="w-4 h-4" />
          Guides
        </Link>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500 mb-1">Active conversations</p>
          <p className="text-2xl font-bold text-slate-900">{conversations.length}</p>
          <Link href="/customer-dashboard/chats" className="text-xs text-primary mt-1 inline-block">
            View chats →
          </Link>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500 mb-1">Quotes received</p>
          <p className="text-2xl font-bold text-slate-900">{quoteRows.length}</p>
          <Link href="/customer-dashboard/quotes" className="text-xs text-primary mt-1 inline-block">
            View quotes →
          </Link>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500 mb-1">Cart total</p>
          <p className="text-2xl font-bold text-slate-900">R{cartTotal.toFixed(2)}</p>
          <Link href="/customer-dashboard/cart" className="text-xs text-primary mt-1 inline-block">
            View cart ({cartItems.length} items) →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
        <div className="space-y-6">
          {/* ── Active Orders ── */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Active Orders</h2>
              <Link href="/customer-dashboard/orders" className="text-xs text-primary hover:underline">
                See all →
              </Link>
            </div>

            {activeOrders.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col gap-2">
                <p className="text-sm text-slate-500">No active orders yet.</p>
                <Link href="/browse" className="text-sm text-primary hover:underline">
                  Browse products →
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {activeOrders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/customer-dashboard/orders/${order.id}`}
                    className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate text-sm">
                        Order {order.id.slice(0, 8)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.businessName} ·{" "}
                        {new Date(order.createdAt).toLocaleDateString("en-ZA")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span
                        className={`text-xs font-medium px-2 py-1 rounded-full ${ORDER_STATUS_COLOR[order.status] ?? "bg-slate-100 text-slate-600"}`}
                      >
                        {ORDER_STATUS_LABELS[order.status] ?? order.status}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        R{Number(order.total_amount ?? 0).toFixed(2)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* ── Active Quotes / Service Orders ── */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Active Quotes</h2>
              <Link href="/customer-dashboard/quotes" className="text-xs text-primary hover:underline">
                See all →
              </Link>
            </div>

            {activeQuotes.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col gap-2">
                <p className="text-sm text-slate-500">No active quotes yet.</p>
                <Link href="/browse" className="text-sm text-primary hover:underline">
                  Browse services to request a quote →
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {activeQuotes.map((quote) => (
                  <Link
                    key={quote.id}
                    href={`/customer-dashboard/chats/${quote.conversation_id}`}
                    className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                        <ReceiptText className="w-4 h-4 text-slate-500" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate text-sm">
                          {quote.listingTitle}
                        </p>
                        <p className="text-xs text-slate-500">{quote.businessName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span
                        className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_BADGE[quote.status] ?? "bg-slate-100 text-slate-600"}`}
                      >
                        {quote.status}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        R{Number(quote.total).toFixed(2)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* ── Recent Conversations ── */}
          {recentConvos.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">Recent Chats</h2>
                <Link
                  href="/customer-dashboard/chats"
                  className="text-xs text-primary hover:underline"
                >
                  See all →
                </Link>
              </div>
              <div className="space-y-2">
                {recentConvos.map((conv) => (
                  <Link
                    key={conv.id}
                    href={`/customer-dashboard/chats/${conv.id}`}
                    className="flex items-center gap-3 bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-900 truncate text-sm">
                        {conv.businessName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{conv.listingTitle}</p>
                    </div>
                    <p className="text-xs text-slate-400 shrink-0">
                      {conv.latest_message_at
                        ? new Date(conv.latest_message_at).toLocaleDateString("en-ZA")
                        : "—"}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* ── Cart Summary ── */}
          {cartItems.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">Cart</h2>
                <Link
                  href="/customer-dashboard/cart"
                  className="text-xs text-primary hover:underline"
                >
                  View cart →
                </Link>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="space-y-2 mb-4">
                  {cartItems.slice(0, 3).map((item) => {
                    const cartListing = item.listing_id
                      ? cartListingMap.get(item.listing_id)
                      : null;
                    const unit = Number(
                      item.calculated_unit_price ||
                        cartListing?.base_price ||
                        cartListing?.price ||
                        0,
                    );
                    const lineTotal = Number(item.line_total || unit * item.quantity);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center shrink-0">
                            <ShoppingCart className="w-3 h-3 text-slate-400" />
                          </div>
                          <span className="truncate text-slate-700">
                            {cartListing?.title || "Product"} × {item.quantity}
                          </span>
                        </div>
                        <span className="font-medium text-slate-900 shrink-0 ml-3">
                          R{lineTotal.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                  {cartItems.length > 3 && (
                    <p className="text-xs text-slate-400">
                      +{cartItems.length - 3} more items
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t">
                  <span className="text-sm font-semibold text-slate-900">Total</span>
                  <span className="text-sm font-bold text-slate-900">
                    R{cartTotal.toFixed(2)}
                  </span>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* ── Milestone Calendar ── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Milestones</h2>
            <Link
              href="/customer-dashboard/calendar"
              className="text-xs text-primary hover:underline"
            >
              Full view →
            </Link>
          </div>
          <MilestoneCalendarWidget events={milestoneEvents} />
        </div>
      </div>
    </div>
  );
}
