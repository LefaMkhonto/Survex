"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

type Props = { orderId: string };

export default function ConfirmDeliveryButton({ orderId }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleClick = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/orders/confirm-delivered", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "Failed to confirm delivery");
        return;
      }

      router.refresh();
    } catch {
      setError("Failed to confirm delivery");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <Button
        onClick={handleClick}
        disabled={loading}
        className="w-full"
        variant="outline"
      >
        {loading ? "Confirming..." : "Confirm Delivery"}
      </Button>
      <p className="text-xs text-slate-500 text-center">
        Moves to buyer review window (24 h auto-accept if no response)
      </p>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
