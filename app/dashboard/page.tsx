import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { getSellerProductOrders } from "@/actions/product-orders";
import { getTotalRevenue } from "@/src/lib/analytics/queries";
import SendForDeliveryModal from "@/components/dashboard/SendForDeliveryModal";
import ConfirmDeliveryButton from "@/components/dashboard/ConfirmDeliveryButton";
import ShareStoreButton from "@/components/dashboard/ShareStoreButton";
import MilestoneCalendarWidget, {
  type MilestoneEvent,
} from "@/components/dashboard/MilestoneCalendarWidget";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses, profiles } from "@/src/db/schema";
import { getClientToken } from "@/src/graphql/queries/get-client-token";
import {
  getStoreReadiness,
  type StoreReadiness,
} from "@/src/lib/store-visibility";
import StoreSetupChecklist, {
  type BankStatus,
} from "@/components/dashboard/StoreSetupChecklist";
import { eq } from "drizzle-orm";
import { MessageSquare, BookOpen } from "lucide-react";
import {
  isTerminalTradeSafeAllocationState,
  TRADE_SAFE_ALLOCATION_STATES,
} from "@/src/lib/milestone-state";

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

type ConversationRow = {
  id: string;
  listingTitle: string;
  customerName: string;
  latest_message_at: string | null;
};

type QuoteRow = {
  id: string;
  conversation_id: string;
  listingTitle: string;
  customerName: string;
  status: string;
  total: string | number;
};

// Read-only bank check. Never throws; a slow/failed lookup is "unknown".
async function getBankStatus(userId: string): Promise<BankStatus> {
  try {
    const profile = await db.query.profiles.findFirst({
      where: eq(profiles.id, userId),
      columns: { tradesafe_token: true },
    });
    if (!profile?.tradesafe_token) return "not_done";
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = (await Promise.race([
        getClientToken(profile.tradesafe_token),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), 4000);
        }),
      ])) as { token?: { bankAccount?: { accountNumber?: string | null } | null } };
      return result?.token?.bankAccount?.accountNumber ? "done" : "not_done";
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return "unknown";
  }
}

// Streams in after the rest of the dashboard: the TradeSafe bank lookup can
// take seconds, so it must not hold up the first paint. Until it resolves the
// Suspense fallback renders the same checklist with the bank step "checking".
async function SetupChecklistWithBank({
  userId,
  businessId,
  readiness,
}: {
  userId: string;
  businessId: string | null;
  readiness: StoreReadiness | null;
}) {
  const bank = await getBankStatus(userId);
  return (
    <StoreSetupChecklist
      businessId={businessId}
      readiness={readiness}
      bank={bank}
    />
  );
}

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const business = user
    ? await db.query.businesses.findFirst({
        where: eq(businesses.profiles_id, user.id),
      })
    : null;

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // Money in this month = product orders + service milestones with funds
  // released, dated by release date (not order-placed date) so this agrees
  // with /dashboard/analytics. getTotalRevenue covers sellers with only
  // product orders, only services, or both.
  const [productOrdersResult, revenue, readiness] = await Promise.all([
    getSellerProductOrders(),
    business
      ? getTotalRevenue(business.id, "custom", startOfMonth, now)
      : Promise.resolve({ products: 0, services: 0, total: 0 }),
    business
      ? getStoreReadiness(business.id).catch(() => null)
      : Promise.resolve(null),
  ]);
  const storeIsLive = readiness?.isLive ?? false;
  const productOrders = productOrdersResult.orders ?? [];
  const revenueThisMonth = revenue.total;

  // Product orders that are still open (used for the "Active Orders" list
  // below, and rolled into the "Jobs in progress" stat card together with
  // in-progress service milestones — see inProgressMilestones below).
  const activeOrders = productOrders.filter(
    (o) => o.status !== "funds_released" && o.status !== "cancelled",
  );

  // Milestones for calendar
  let milestoneEvents: MilestoneEvent[] = [];
  try {
    const msResp = await fetch(`${baseUrl}/api/dashboard/milestones`, {
      headers: { Cookie: cookieHeader },
      cache: "no-store",
    });
    if (msResp.ok) {
      const { events } = await msResp.json();
      milestoneEvents = (events ?? []) as MilestoneEvent[];
    }
  } catch {
    // non-fatal
  }

  // Service milestones that represent committed, in-progress work: a
  // milestone starts out "pending" while its quote is still awaiting the
  // customer's response, so we exclude those (still negotiating, not
  // committed work yet) as well as terminal states (paid out, cancelled,
  // refunded, etc. — no longer "in progress"). PAYMENT_FAILED/PAYMENT_ERROR
  // are also excluded even though they aren't terminal — a failed payment
  // isn't a job the seller can work on. DISPUTED / DISPUTED_EXTENDED /
  // DISPUTED_RENEGOTIATE are deliberately still counted as in-progress: the
  // job is live and needs the seller's attention, unlike a failed payment.
  const inProgressMilestones = milestoneEvents.filter(
    (m) =>
      m.status !== "pending" &&
      !isTerminalTradeSafeAllocationState(m.status) &&
      m.status !== TRADE_SAFE_ALLOCATION_STATES.PAYMENT_FAILED &&
      m.status !== TRADE_SAFE_ALLOCATION_STATES.PAYMENT_ERROR,
  );
  const jobsInProgress = activeOrders.length + inProgressMilestones.length;

  // Chats + quotes
  let chatRows: ConversationRow[] = [];
  try {
    const chatsResp = await fetch(`${baseUrl}/api/dashboard/chats`, {
      headers: { Cookie: cookieHeader },
      cache: "no-store",
    });
    if (chatsResp.ok) {
      const { rows } = await chatsResp.json();
      chatRows = (rows ?? []) as ConversationRow[];
    }
  } catch {
    // non-fatal
  }

  let quoteRows: QuoteRow[] = [];
  try {
    const quotesResp = await fetch(`${baseUrl}/api/dashboard/quotes`, {
      headers: { Cookie: cookieHeader },
      cache: "no-store",
    });
    if (quotesResp.ok) {
      const { rows } = await quotesResp.json();
      quoteRows = (rows ?? []) as QuoteRow[];
    }
  } catch {
    // non-fatal
  }

  const chatCount = chatRows.length;
  const recentChats = chatRows.slice(0, 4);
  const activeQuotes = quoteRows.filter(
    (q) => q.status !== "rejected" && q.status !== "completed",
  );

  return (
    <>
      <div className="flex items-center justify-between mb-6 gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <div className="flex items-center gap-3">
          <Link
            href="/guides"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline shrink-0"
          >
            <BookOpen className="w-4 h-4" />
            Guides
          </Link>
          {business ? (
            <ShareStoreButton
              businessId={business.id}
              businessName={business.name ?? "Your store"}
            />
          ) : null}
        </div>
      </div>

      {user ? (
        <Suspense
          fallback={
            <StoreSetupChecklist
              businessId={business?.id ?? null}
              readiness={readiness}
              bank="checking"
            />
          }
        >
          <SetupChecklistWithBank
            userId={user.id}
            businessId={business?.id ?? null}
            readiness={readiness}
          />
        </Suspense>
      ) : (
        <StoreSetupChecklist
          businessId={business?.id ?? null}
          readiness={readiness}
          bank="unknown"
        />
      )}

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500 mb-1">Money in this month</p>
          <p className="text-2xl font-bold text-slate-900">
            R{revenueThisMonth.toFixed(2)}
          </p>
          {revenueThisMonth === 0 ? (
            <p className="text-xs text-slate-500 mt-1">
              {business && storeIsLive
                ? "Share your store link above to land your first order."
                : "Finish setting up your store (see above) so customers can find you."}
            </p>
          ) : (
            <Link
              href="/dashboard/analytics"
              className="text-xs text-primary mt-1 inline-block"
            >
              View analytics →
            </Link>
          )}
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500 mb-1">Jobs in progress</p>
          <p className="text-2xl font-bold text-slate-900">{jobsInProgress}</p>
          <p className="text-xs text-slate-500 mt-1">
            {activeOrders.length} product · {inProgressMilestones.length} service
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500 mb-1">Conversations</p>
          <p className="text-2xl font-bold text-slate-900">{chatCount}</p>
          <Link
            href="/dashboard/chats"
            className="text-xs text-primary mt-1 inline-block"
          >
            Open chats →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
        <div className="space-y-6">
          {/* ── Active Orders ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Active Orders</h2>
              <Link
                href="/dashboard/orders"
                className="text-xs text-primary hover:underline"
              >
                See all →
              </Link>
            </div>

            {productOrdersResult.error ? (
              <p className="text-sm text-red-600">{productOrdersResult.error}</p>
            ) : null}

            {activeOrders.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
                No active orders yet.
              </div>
            ) : (
              activeOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        href={`/dashboard/orders/${order.id}`}
                        className="font-medium text-slate-900 hover:underline text-sm"
                      >
                        Order {order.id.slice(0, 8)}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5">
                        R{order.total_amount.toFixed(2)} ·{" "}
                        {new Date(order.created_at).toLocaleDateString("en-ZA")}
                      </p>
                      {order.status === "in_transit" && order.tracking_number ? (
                        <p className="text-xs text-amber-700 mt-1">
                          Tracking: {order.tracking_number}
                          {order.courier_name ? ` · ${order.courier_name}` : ""}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={`text-xs font-medium px-2 py-1 rounded-full shrink-0 ${STATUS_COLOR[order.status] ?? "bg-slate-100 text-slate-600"}`}
                    >
                      {STATUS_LABELS[order.status] ?? order.status}
                    </span>
                  </div>

                  {order.status === "funds_received" ? (
                    <SendForDeliveryModal orderId={order.id} />
                  ) : null}
                  {order.status === "in_transit" ? (
                    <ConfirmDeliveryButton orderId={order.id} />
                  ) : null}
                </div>
              ))
            )}
          </div>

          {/* ── Active Quotes ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Active Quotes</h2>
              <Link
                href="/dashboard/quotes"
                className="text-xs text-primary hover:underline"
              >
                See all →
              </Link>
            </div>

            {activeQuotes.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
                No active quotes yet.
              </div>
            ) : (
              <div className="space-y-2">
                {activeQuotes.map((quote) => (
                  <Link
                    key={quote.id}
                    href={`/dashboard/chats/${quote.conversation_id}`}
                    className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate text-sm">
                        {quote.listingTitle}
                      </p>
                      <p className="text-xs text-slate-500">{quote.customerName}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span className="text-xs font-medium px-2 py-1 rounded-full bg-slate-100 text-slate-600">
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
          </div>

          {/* ── Recent Chats ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Recent Chats</h2>
              <Link
                href="/dashboard/chats"
                className="text-xs text-primary hover:underline"
              >
                See all →
              </Link>
            </div>

            {recentChats.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
                No conversations yet.
              </div>
            ) : (
              <div className="space-y-2">
                {recentChats.map((conv) => (
                  <Link
                    key={conv.id}
                    href={`/dashboard/chats/${conv.id}`}
                    className="flex items-center gap-3 bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-900 truncate text-sm">
                        {conv.customerName}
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
            )}
          </div>
        </div>

        {/* ── Milestone Calendar ── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Milestones</h2>
            <Link
              href="/dashboard/milestones"
              className="text-xs text-primary hover:underline"
            >
              Manage →
            </Link>
          </div>
          <MilestoneCalendarWidget events={milestoneEvents} />
        </div>
      </div>
    </>
  );
}
