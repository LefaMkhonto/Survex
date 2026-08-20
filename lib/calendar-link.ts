// Builds a prefilled Google Calendar "TEMPLATE" URL that the user clicks
// "Save" on themselves. This is deliberately NOT a Google Calendar
// API/OAuth integration — true two-way calendar sync is a larger future
// enhancement.

export type CalendarLinkInput = {
  title: string;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  businessName?: string | null;
  notes?: string | null;
  conversationUrl?: string | null;
  location?: string | null;
};

export const DEFAULT_EVENT_DURATION_MINUTES = 60;

function toCalendarStamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function buildGoogleCalendarUrl(input: CalendarLinkInput): string | null {
  if (!input.scheduledStart) return null;

  const start = new Date(input.scheduledStart);
  if (Number.isNaN(start.getTime())) return null;

  let end: Date;
  if (input.scheduledEnd) {
    const parsedEnd = new Date(input.scheduledEnd);
    if (!Number.isNaN(parsedEnd.getTime()) && parsedEnd.getTime() > start.getTime()) {
      end = parsedEnd;
    } else {
      end = new Date(start.getTime() + DEFAULT_EVENT_DURATION_MINUTES * 60 * 1000);
    }
  } else {
    end = new Date(start.getTime() + DEFAULT_EVENT_DURATION_MINUTES * 60 * 1000);
  }

  const startStamp = toCalendarStamp(start);
  const endStamp = toCalendarStamp(end);

  const details = [
    input.businessName ? `Booking with ${input.businessName}` : null,
    input.notes || null,
    input.conversationUrl || null,
  ]
    .filter(Boolean)
    .join("\n\n");

  const params = new URLSearchParams();
  params.set("action", "TEMPLATE");
  params.set("text", input.title);
  params.set("dates", `${startStamp}/${endStamp}`);
  params.set("details", details);
  if (input.location) {
    params.set("location", input.location);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function formatScheduledSlot(
  scheduledStart?: string | null,
  scheduledEnd?: string | null,
): string {
  if (!scheduledStart) return "";

  const start = new Date(scheduledStart);
  if (Number.isNaN(start.getTime())) return "";

  const startLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(start);

  if (scheduledEnd) {
    const end = new Date(scheduledEnd);
    if (!Number.isNaN(end.getTime()) && end.getTime() > start.getTime()) {
      const endLabel = new Intl.DateTimeFormat(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      }).format(end);
      return `${startLabel} – ${endLabel}`;
    }
  }

  return startLabel;
}
