"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

type Props = {
  cartItemId: string;
  quantity: number;
};

export default function CartItemControls({ cartItemId, quantity }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [localQty, setLocalQty] = useState(quantity);
  const [error, setError] = useState("");

  async function updateQty(newQty: number) {
    if (newQty < 1) return;
    setLocalQty(newQty);
    setError("");

    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cartItemId, quantity: newQty }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error || "Could not update quantity");
      setLocalQty(quantity); // revert
      return;
    }

    startTransition(() => router.refresh());
  }

  async function removeItem() {
    setError("");
    const res = await fetch(`/api/cart?cartItemId=${cartItemId}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error || "Could not remove item");
      return;
    }

    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        {/* Decrement */}
        <button
          type="button"
          aria-label="Decrease quantity"
          disabled={isPending || localQty <= 1}
          onClick={() => updateQty(localQty - 1)}
          className="h-7 w-7 rounded-full border border-slate-300 text-slate-600 flex items-center justify-center text-base font-semibold
                     hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          −
        </button>

        <span className="w-5 text-center text-sm font-semibold text-slate-800 tabular-nums">
          {localQty}
        </span>

        {/* Increment */}
        <button
          type="button"
          aria-label="Increase quantity"
          disabled={isPending}
          onClick={() => updateQty(localQty + 1)}
          className="h-7 w-7 rounded-full border border-slate-300 text-slate-600 flex items-center justify-center text-base font-semibold
                     hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          +
        </button>

        {/* Remove */}
        <button
          type="button"
          aria-label="Remove item"
          disabled={isPending}
          onClick={removeItem}
          className="ml-auto h-7 w-7 rounded-full text-slate-400 flex items-center justify-center
                     hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {error ? (
        <p className="text-xs text-rose-600">{error}</p>
      ) : null}
    </div>
  );
}
