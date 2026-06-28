"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type MilestoneEvent = {
  id: string;
  title: string;
  expectedDate: string | null;
  status: string;
  amount?: string | number;
  listingTitle?: string;
};

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  in_progress: "bg-blue-50 text-blue-700",
  completed: "bg-emerald-50 text-emerald-700",
  paid: "bg-emerald-50 text-emerald-700",
};

const DAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

interface Props {
  events: MilestoneEvent[];
}

export default function MilestoneCalendarWidget({ events }: Props) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const eventsByDate = events.reduce<Record<string, MilestoneEvent[]>>(
    (acc, e) => {
      if (!e.expectedDate) return acc;
      const key = e.expectedDate.slice(0, 10);
      acc[key] = [...(acc[key] ?? []), e];
      return acc;
    },
    {},
  );

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const prevMonth = () => {
    if (month === 0) { setYear((y) => y - 1); setMonth(11); }
    else setMonth((m) => m - 1);
    setSelectedDay(null);
  };
  const nextMonth = () => {
    if (month === 11) { setYear((y) => y + 1); setMonth(0); }
    else setMonth((m) => m + 1);
    setSelectedDay(null);
  };

  const dayKey = (day: number) =>
    `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const isToday = (day: number) =>
    day === today.getDate() &&
    month === today.getMonth() &&
    year === today.getFullYear();

  const selectedEvents = selectedDay ? (eventsByDate[dayKey(selectedDay)] ?? []) : [];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-slate-900 text-sm">
          {MONTHS[month]} {year}
        </h3>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={prevMonth} className="h-7 w-7">
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={nextMonth} className="h-7 w-7">
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 mb-1">
        {DAYS.map((d, i) => (
          <div key={i} className="text-center text-[10px] font-medium text-slate-400 py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar cells */}
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((day, i) => {
          if (!day) return <div key={`empty-${i}`} />;
          const key = dayKey(day);
          const hasEvents = Boolean(eventsByDate[key]);
          const todayCell = isToday(day);
          const selected = day === selectedDay;

          return (
            <button
              key={day}
              onClick={() => setSelectedDay(selected ? null : day)}
              className={cn(
                "relative flex flex-col items-center justify-center rounded-lg text-xs py-1.5 transition-colors focus:outline-none",
                selected
                  ? "bg-primary text-white font-semibold"
                  : todayCell
                    ? "bg-primary/10 text-primary font-semibold"
                    : hasEvents
                      ? "text-slate-900 hover:bg-slate-50"
                      : "text-slate-400 hover:bg-slate-50",
              )}
            >
              {day}
              {hasEvents && (
                <span
                  className={cn(
                    "absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full",
                    selected ? "bg-white" : "bg-primary",
                  )}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected day detail */}
      {selectedDay !== null && (
        <div className="mt-4 border-t pt-4 space-y-2">
          {selectedEvents.length === 0 ? (
            <p className="text-xs text-slate-400">No milestones on this date.</p>
          ) : (
            selectedEvents.map((e) => (
              <div
                key={e.id}
                className="rounded-lg border border-slate-100 bg-slate-50 p-3 space-y-1"
              >
                <p className="text-xs font-semibold text-slate-900">{e.title}</p>
                {e.listingTitle && (
                  <p className="text-[10px] text-slate-500">{e.listingTitle}</p>
                )}
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={cn(
                      "text-[10px] px-2 py-0.5 rounded-full font-medium",
                      STATUS_BADGE[e.status] ?? "bg-slate-100 text-slate-600",
                    )}
                  >
                    {e.status}
                  </span>
                  {e.amount != null && (
                    <span className="text-[10px] text-slate-500">
                      R{Number(e.amount).toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Empty state */}
      {events.length === 0 && (
        <p className="mt-4 text-xs text-slate-400 text-center">
          No milestone dates scheduled yet.
        </p>
      )}
    </div>
  );
}
