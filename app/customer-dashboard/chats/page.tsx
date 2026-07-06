import Link from "next/link";
import { cookies } from "next/headers";
import { MessageSquare, Package } from "lucide-react";

type ConversationRow = {
  id: string;
  businessName: string;
  listingTitle: string;
  latest_message_at: string | null;
};

type ProductOrderRow = {
  id: string;
  status: string;
  businessName: string;
  updatedAt: string | null;
};

export default async function CustomerChatsPage() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/customer-dashboard`, {
    headers: { Cookie: cookieHeader },
    cache: "no-store",
  });

  if (response.status === 401) {
    return <div className="p-6 text-sm text-red-600">You must be logged in.</div>;
  }

  if (!response.ok) {
    throw new Error("Failed to fetch chats");
  }

  const { conversations, productOrders } = (await response.json()) as {
    conversations: ConversationRow[];
    productOrders: ProductOrderRow[];
  };

  const isEmpty = conversations.length === 0 && productOrders.length === 0;

  return (
    <div className="p-4 sm:p-6 max-w-4xl">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Chats</h1>
          <p className="text-sm text-slate-500">
            Conversations with businesses about your orders and services.
          </p>
        </div>

        {isEmpty ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 flex flex-col items-center text-center gap-3">
            <MessageSquare className="w-8 h-8 text-slate-300" />
            <p className="text-slate-500 text-sm">No conversations yet.</p>
            <Link href="/browse" className="text-sm text-primary hover:underline">
              Browse to get started →
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Product order chats */}
            {productOrders.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-2">Product Orders</h2>
                <div className="space-y-2">
                  {productOrders.map((order) => (
                    <Link
                      key={order.id}
                      href={`/customer-dashboard/orders/${order.id}`}
                      className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
                          <Package className="w-4 h-4 text-blue-600" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-slate-900 truncate">{order.businessName}</p>
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 shrink-0">
                              Product Order
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">Order #{order.id.slice(0, 8)}</p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 shrink-0 ml-4">
                        {order.updatedAt
                          ? new Date(order.updatedAt).toLocaleDateString("en-ZA")
                          : "—"}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Service chats */}
            {conversations.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-2">Service Chats</h2>
                <div className="space-y-2">
                  {conversations.map((conv) => (
                    <Link
                      key={conv.id}
                      href={`/customer-dashboard/chats/${conv.id}`}
                      className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <MessageSquare className="w-4 h-4 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-slate-900 truncate">{conv.businessName}</p>
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 shrink-0">
                              Service
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 truncate">{conv.listingTitle}</p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 shrink-0 ml-4">
                        {conv.latest_message_at
                          ? new Date(conv.latest_message_at).toLocaleDateString("en-ZA")
                          : "—"}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
