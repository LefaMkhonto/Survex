import Link from "next/link";
import { cookies } from "next/headers";
import { MessageSquare } from "lucide-react";

type DashboardChatRow = {
  id: string;
  listingTitle: string;
  customerName: string;
  latest_message_at: string | null;
};

type DashboardChatsResponse = {
  rows: DashboardChatRow[];
};

export default async function DashboardChatsPage() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/dashboard/chats`, {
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
    throw new Error("Failed to fetch dashboard chats data");
  }

  const { rows } = (await response.json()) as DashboardChatsResponse;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Service Chats</h1>
        <p className="text-sm text-slate-500">
          Conversations started by customers on your service listings.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex flex-col items-center text-center gap-3">
          <MessageSquare className="w-8 h-8 text-slate-300" />
          <p className="text-slate-500 text-sm">No chat conversations yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <Link
              key={row.id}
              href={`/dashboard/chats/${row.id}`}
              className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">{row.listingTitle}</p>
                  <p className="text-xs text-slate-500 truncate">{row.customerName}</p>
                </div>
              </div>
              <p className="text-xs text-slate-400 shrink-0 ml-4">
                {row.latest_message_at
                  ? new Date(row.latest_message_at).toLocaleDateString("en-ZA")
                  : "—"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
