"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";

export type DeliveryAddress = {
  street: string;
  city: string;
  town: string;
  province: string;
  postalCode: string;
};

type Props = {
  initialAddress?: Partial<DeliveryAddress>;
};

const PROVINCES = [
  "Eastern Cape",
  "Free State",
  "Gauteng",
  "KwaZulu-Natal",
  "Limpopo",
  "Mpumalanga",
  "North West",
  "Northern Cape",
  "Western Cape",
];

const REQUIRED: (keyof DeliveryAddress)[] = ["street", "city", "province", "postalCode"];

export default function DeliveryAddressCheckout({ initialAddress }: Props) {
  const [address, setAddress] = useState<DeliveryAddress>({
    street: initialAddress?.street ?? "",
    city: initialAddress?.city ?? "",
    town: initialAddress?.town ?? "",
    province: initialAddress?.province ?? "",
    postalCode: initialAddress?.postalCode ?? "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (field: keyof DeliveryAddress) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setAddress((prev) => ({ ...prev, [field]: e.target.value }));

  const isComplete = REQUIRED.every((f) => address[f].trim().length > 0);

  const handleCheckout = async () => {
    if (!isComplete) {
      setError("Please fill in all required delivery fields before continuing.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/cart/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const payload = await res.json();

      if (!res.ok) {
        setError(payload.error || "Failed to start checkout.");
        return;
      }

      if (payload.checkoutLink) {
        window.location.href = payload.checkoutLink;
        return;
      }

      setError("Checkout started but no payment link was returned.");
    } catch {
      setError("Failed to start checkout.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Delivery address form */}
      <div className="space-y-3 rounded-xl border border-slate-200 p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Delivery address</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Where should this order be delivered? Fields marked{" "}
            <span className="text-rose-500">*</span> are required.
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="space-y-1">
            <Label htmlFor="del-street">
              Street address <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="del-street"
              value={address.street}
              onChange={set("street")}
              placeholder="123 Main Street, Unit 4"
              disabled={loading}
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="del-city">
                City / Suburb <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="del-city"
                value={address.city}
                onChange={set("city")}
                placeholder="Sandton"
                disabled={loading}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="del-town">Town (optional)</Label>
              <Input
                id="del-town"
                value={address.town}
                onChange={set("town")}
                placeholder="Johannesburg"
                disabled={loading}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="del-province">
                Province <span className="text-rose-500">*</span>
              </Label>
              <select
                id="del-province"
                value={address.province}
                onChange={set("province")}
                disabled={loading}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-50"
              >
                <option value="">Select province…</option>
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="del-postal">
                Postal code <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="del-postal"
                value={address.postalCode}
                onChange={set("postalCode")}
                placeholder="2196"
                maxLength={10}
                disabled={loading}
              />
            </div>
          </div>
        </div>

        {!isComplete && (
          <p className="text-xs text-amber-700">
            Complete the required fields above to unlock checkout.
          </p>
        )}
      </div>

      {/* Checkout button */}
      <Button
        onClick={handleCheckout}
        disabled={loading || !isComplete}
        className="w-full"
      >
        {loading ? "Opening TradeSafe…" : "Proceed to TradeSafe Checkout"}
      </Button>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <Link
        href="/customer-dashboard"
        className="block text-center text-sm text-slate-500 hover:text-slate-700 transition"
      >
        ← Back to dashboard
      </Link>
    </div>
  );
}
