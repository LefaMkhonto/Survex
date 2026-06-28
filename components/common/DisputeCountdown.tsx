"use client";

import { useEffect, useState } from "react";

type Props = {
  /** ISO timestamp when the dispute was raised (last_action_at from escrow) */
  disputeRaisedAt: string;
  /** Window in hours before auto-escalation (default 24) */
  windowHours?: number;
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function DisputeCountdown({ disputeRaisedAt, windowHours = 24 }: Props) {
  const deadline = new Date(disputeRaisedAt).getTime() + windowHours * 60 * 60 * 1000;

  const getRemainingMs = () => Math.max(0, deadline - Date.now());

  const [remainingMs, setRemainingMs] = useState(getRemainingMs);

  useEffect(() => {
    if (remainingMs === 0) return;

    const interval = setInterval(() => {
      const ms = getRemainingMs();
      setRemainingMs(ms);
      if (ms === 0) clearInterval(interval);
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disputeRaisedAt]);

  const totalSeconds = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const expired = remainingMs === 0;

  // Colour shifts from amber → orange → red as deadline approaches
  const urgency =
    hours >= 6
      ? "border-amber-300 bg-amber-50 text-amber-900"
      : hours >= 1
      ? "border-orange-300 bg-orange-50 text-orange-900"
      : "border-red-300 bg-red-50 text-red-900";

  const labelColour =
    hours >= 6 ? "text-amber-600" : hours >= 1 ? "text-orange-600" : "text-red-600";

  if (expired) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2">
        <span className="text-xs font-semibold text-red-700">Response window expired</span>
        <span className="text-xs text-red-600">— dispute may auto-escalate shortly</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${urgency}`}>
      <div className="flex flex-col">
        <span className={`text-[10px] font-semibold uppercase tracking-wide ${labelColour}`}>
          Time to respond
        </span>
        <div className="flex items-baseline gap-0.5 font-mono text-xl font-bold leading-none mt-0.5">
          <span>{pad(hours)}</span>
          <span className="text-base opacity-60">h</span>
          <span className="mx-0.5">{pad(minutes)}</span>
          <span className="text-base opacity-60">m</span>
          <span className="mx-0.5">{pad(seconds)}</span>
          <span className="text-base opacity-60">s</span>
        </div>
      </div>
      <p className="text-xs leading-snug opacity-75 hidden sm:block">
        Respond before the timer expires to avoid automatic escalation to arbitration.
      </p>
    </div>
  );
}
