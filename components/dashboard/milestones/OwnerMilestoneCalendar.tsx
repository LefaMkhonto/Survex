"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";

type OwnerMilestoneEvent = {
  id: string;
  title: string;
  amount: string;
  status: string;
  expectedDate: string | null;
  quoteId: string;
  conversationId: string;
  listingTitle: string;
  customerId: string;
  customerName: string;
};

interface OwnerMilestoneCalendarProps {
  events: OwnerMilestoneEvent[];
}

function toDateKey(value: string | null) {
  if (!value) return "Unscheduled";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unscheduled";
  return date.toISOString().slice(0, 10);
}

export default function OwnerMilestoneCalendar({
  events,
}: OwnerMilestoneCalendarProps) {
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");

  const grouped = useMemo(() => {
    const map = new Map<string, OwnerMilestoneEvent[]>();

    events.forEach((event) => {
      const key = toDateKey(event.expectedDate);
      const existing = map.get(key) || [];
      map.set(key, [...existing, event]);
    });

    return [...map.entries()].sort((a, b) => {
      if (a[0] === "Unscheduled") return 1;
      if (b[0] === "Unscheduled") return -1;
      return a[0].localeCompare(b[0]);
    });
  }, [events]);

  const updateDate = async (milestoneId: string, nextDate: string) => {
    if (!nextDate) return;

    setError("");
    setPending(milestoneId);

    try {
      const response = await fetch("/api/service/milestones", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          milestoneId,
          expectedDate: new Date(nextDate).toISOString(),
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "Failed to update date.");
        return;
      }

      window.location.reload();
    } catch {
      setError("Failed to update date.");
    } finally {
      setPending("");
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Timeline view of milestone releases across all active conversations.
      </p>

      {grouped.length === 0 && (
        <div className="border border-slate-200 rounded-xl p-6 bg-white text-sm text-slate-500">
          No milestones found.
        </div>
      )}

      {grouped.map(([dateKey, dateEvents]) => (
        <section
          key={dateKey}
          className="border border-slate-200 rounded-xl bg-white p-4 space-y-3"
        >
          <h3 className="font-semibold">
            {dateKey === "Unscheduled"
              ? "Unscheduled"
              : new Date(`${dateKey}T00:00:00`).toDateString()}
          </h3>

          <div className="space-y-3">
            {dateEvents.map((event) => (
              <div key={event.id} className="border border-slate-200 rounded-xl p-3 space-y-2">
                <p className="font-medium text-sm">{event.title}</p>
                <p className="text-xs text-slate-600">
                  Service: {event.listingTitle} • Quote: {event.quoteId}
                </p>
                <p className="text-xs text-slate-600">
                  Client: {event.customerName} • Amount: R
                  {Number(event.amount || 0).toFixed(2)} • Status:{" "}
                  {event.status}
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    defaultValue={
                      event.expectedDate ? event.expectedDate.slice(0, 10) : ""
                    }
                    className="border border-slate-200 rounded-md px-2 py-1 text-sm"
                    onChange={(e) => updateDate(event.id, e.target.value)}
                    disabled={pending === event.id}
                  />
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    disabled={pending === event.id}
                  >
                    <a href={`/dashboard/chats/${event.conversationId}`}>
                      Open Chat
                    </a>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
