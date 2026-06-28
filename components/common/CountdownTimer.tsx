"use client";

import { useEffect, useState } from "react";

type Props = {
  deadlineIso: string;
  label?: string;
};

function formatRemaining(ms: number) {
  if (ms <= 0) return "Expired";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1_000);
  return `${h}h ${m}m ${s}s`;
}

export default function CountdownTimer({ deadlineIso, label = "Time remaining" }: Props) {
  const deadline = new Date(deadlineIso).getTime();
  const [remaining, setRemaining] = useState(() => Math.max(0, deadline - Date.now()));

  useEffect(() => {
    if (remaining <= 0) return;
    const id = setInterval(() => {
      const r = Math.max(0, deadline - Date.now());
      setRemaining(r);
      if (r <= 0) clearInterval(id);
    }, 1_000);
    return () => clearInterval(id);
  }, [deadline, remaining]);

  const pct = Math.max(0, Math.min(100, (remaining / 86_400_000) * 100));
  const expired = remaining <= 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500">{label}</span>
        <span className={expired ? "text-red-600 font-semibold" : "text-slate-800 font-mono"}>
          {expired ? "Expired — funds auto-released" : formatRemaining(remaining)}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-200">
        <div
          className={`h-1.5 rounded-full transition-all ${expired ? "bg-red-400" : pct < 25 ? "bg-amber-400" : "bg-blue-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
