import { cookies } from "next/headers";
import Link from "next/link";
import { ReceiptText } from "lucide-react";

type QuoteRow = {
  id: string;
  listingTitle: string;
  customerName: string;
  status: string;
  total: string | number;
  milestonesCount: number;
  conversation_id: string;
};

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  accepted: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  in_progress: "bg-blue-50 text-blue-700",
  completed: "bg-slate-100 text-slate-600",
};

export default async function DashboardQuotesPage() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/dashboard/quotes`, {
    headers: { Cookie: cookieHeader },
    cache: "no-store",
  });

  if (response.status === 401) {
    return <div className="text-sm text-red-600">You must be logged in.</div>;
  }

  if (response.status === 404) {
    return <div className="text-sm text-red-600">Business profile not found.</div>;
  }

  if (!response.ok) {
    throw new Error("Failed to fetch dashboard quotes data");
  }

  const { rows } = (await response.json()) as { rows: QuoteRow[] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Quotes</h1>
        <p className="text-sm text-slate-500">
          Track quote status and customer responses for your services.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex flex-col items-center text-center gap-3">
          <ReceiptText className="w-8 h-8 text-slate-300" />
          <p className="text-slate-500 text-sm">No quotes have been sent yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((quote) => (
            <Link
              key={quote.id}
              href={`/dashboard/chats/${quote.conversation_id}`}
              className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                  <ReceiptText className="w-4 h-4 text-slate-500" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">{quote.listingTitle}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {quote.customerName}
                    {quote.milestonesCount > 0 && ` · ${quote.milestonesCount} milestone${quote.milestonesCount === 1 ? "" : "s"}`}
                  </p>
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
    </div>
  );
}
