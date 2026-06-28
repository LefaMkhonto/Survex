"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";

type CheckoutResult = {
  success?: string;
  error?: string;
  checkoutLink?: string;
  orderId?: string;
};

export default function CheckoutCartButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCheckout = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/cart/checkout", {
        method: "POST",
      });
      const payload = (await response.json()) as CheckoutResult;

      if (!response.ok) {
        setError(payload.error || "Failed to start checkout");
        return;
      }

      if (payload.checkoutLink) {
        window.location.href = payload.checkoutLink;
        return;
      }

      setError("Checkout started, but no payment link was returned.");
    } catch {
      setError("Failed to start checkout");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button onClick={handleCheckout} disabled={loading} className="w-full">
        {loading ? "Opening TradeSafe..." : "Proceed to TradeSafe Checkout"}
      </Button>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
