import Link from "next/link";
import { cookies } from "next/headers";

type CalendarEvent = {
  id: string;
  title: string;
  amount: string | number;
  status: string;
  expectedDate: string | null;
  quoteId: string;
  conversationId: string;
  listingTitle: string;
};

type CustomerCalendarResponse = {
  events: CalendarEvent[];
};

function toDateKey(value: string | null) {
  if (!value) return "Unscheduled";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unscheduled";
  return date.toISOString().slice(0, 10);
}

export default async function CustomerCalendarPage() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/customer-dashboard/calendar`, {
    headers: {
      Cookie: cookieHeader,
    },
    cache: "no-store",
  });

  if (response.status === 401) {
    return <div className="p-6">You must be logged in.</div>;
  }

  if (!response.ok) {
    throw new Error("Failed to fetch customer calendar data");
  }

  const { events } = (await response.json()) as CustomerCalendarResponse;

  const grouped = events.reduce<Record<string, CalendarEvent[]>>(
    (acc: Record<string, CalendarEvent[]>, event: CalendarEvent) => {
      const key = toDateKey(event.expectedDate);
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(event);
      return acc;
    },
    {},
  );

  const orderedKeys = Object.keys(grouped).sort((a, b) => {
    if (a === "Unscheduled") return 1;
    if (b === "Unscheduled") return -1;
    return a.localeCompare(b);
  });

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Milestone Calendar</h1>
        <p className="text-sm text-slate-500">
          View your upcoming milestone dates and statuses.
        </p>
      </div>

      <div>
        <Link
          href="/customer-dashboard"
          className="text-sm text-primary hover:underline"
        >
          Back to dashboard
        </Link>
      </div>

      {orderedKeys.length === 0 && (
        <div className="rounded-xl border border-slate-200 p-6 bg-white text-sm text-slate-500">
          No milestone events yet.
        </div>
      )}

      {orderedKeys.map((dateKey) => (
        <section
          key={dateKey}
          className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
        >
          <h2 className="font-semibold text-slate-900">
            {dateKey === "Unscheduled"
              ? "Unscheduled"
              : new Date(`${dateKey}T00:00:00`).toDateString()}
          </h2>

          <div className="space-y-3">
            {grouped[dateKey].map((event: CalendarEvent) => (
              <div key={event.id} className="rounded-lg border border-slate-200 p-3 space-y-1">
                <p className="font-medium text-sm">{event.title}</p>
                <p className="text-xs text-slate-600">
                  Service: {event.listingTitle} • Quote: {event.quoteId}
                </p>
                <p className="text-xs text-slate-600">
                  Amount: R{Number(event.amount || 0).toFixed(2)} • Status:{" "}
                  {event.status}
                </p>
                <Link
                  href={`/customer-dashboard/chats/${event.conversationId}`}
                  className="text-xs text-primary hover:underline"
                >
                  Open related chat
                </Link>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
