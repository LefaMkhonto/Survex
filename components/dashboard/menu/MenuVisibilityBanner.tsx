"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, PartyPopper, X } from "lucide-react";

interface Props {
  isLive: boolean;
  itemsShowing: number;
}

/**
 * Slim status banner for the Menu page. The page re-renders with fresh props
 * after listings are created/deleted/toggled (server actions revalidate), so
 * we watch for a not-live -> live flip to celebrate it.
 */
export default function MenuVisibilityBanner({ isLive, itemsShowing }: Props) {
  const wasLive = useRef(isLive);
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    if (isLive && !wasLive.current) setCelebrate(true);
    wasLive.current = isLive;
  }, [isLive]);

  useEffect(() => {
    if (!celebrate) return;
    const t = setTimeout(() => setCelebrate(false), 8000);
    return () => clearTimeout(t);
  }, [celebrate]);

  return (
    <div className="mb-6 space-y-2">
      {celebrate ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-100 px-4 py-3"
        >
          <PartyPopper className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
          <p className="flex-1 text-sm font-semibold text-emerald-900">
            You&apos;re live! Customers can now find your store.
          </p>
          <button
            type="button"
            onClick={() => setCelebrate(false)}
            aria-label="Dismiss"
            className="p-1 -m-1 text-emerald-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}
      {isLive ? (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
          <p className="text-sm text-emerald-800">
            Your store is live — {itemsShowing} item
            {itemsShowing === 1 ? "" : "s"} showing to customers.
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
          <p className="text-sm text-amber-800">
            Your store is hidden from customers until you add a product, or a
            service with a request form.
          </p>
        </div>
      )}
    </div>
  );
}
