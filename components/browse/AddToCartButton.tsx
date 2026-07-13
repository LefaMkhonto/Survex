"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type CustomisationOption = {
  id: string;
  label: string;
  priceAdjustment: number | string;
};

type CustomisationGroup = {
  id: string;
  name: string;
  selectionType: "single" | "multiple";
  required: boolean;
  options: CustomisationOption[];
};

interface AddToCartButtonProps {
  listingId: string;
  listingTitle?: string;
  imageUrl?: string;
  basePrice?: string;
  customisationGroups?: CustomisationGroup[];
  isAuthenticated?: boolean;
  storefrontPath?: string;
}

function currency(value: number) {
  return `R${value.toFixed(2)}`;
}

export default function AddToCartButton({
  listingId,
  listingTitle,
  imageUrl,
  basePrice,
  customisationGroups = [],
  isAuthenticated = true,
  storefrontPath = "/browse",
}: AddToCartButtonProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [selectedSingles, setSelectedSingles] = useState<
    Record<string, string>
  >({});
  const [selectedMultiples, setSelectedMultiples] = useState<
    Record<string, string[]>
  >({});

  const baseValue = Number(basePrice || 0);

  const selectedCustomisations = useMemo(() => {
    return customisationGroups.map((group) => {
      const selectedOptionIds =
        group.selectionType === "single"
          ? selectedSingles[group.id]
            ? [selectedSingles[group.id]]
            : []
          : selectedMultiples[group.id] || [];

      const selectedOptions = group.options
        .filter((option) => selectedOptionIds.includes(option.id))
        .map((option) => ({
          optionId: option.id,
          label: option.label,
          priceAdjustment: Number(option.priceAdjustment || 0),
        }));

      return {
        groupId: group.id,
        groupName: group.name,
        selectedOptions,
      };
    });
  }, [customisationGroups, selectedSingles, selectedMultiples]);

  const calculatedTotal = useMemo(() => {
    return selectedCustomisations.reduce((sum, group) => {
      return (
        sum +
        group.selectedOptions.reduce(
          (groupSum, option) => groupSum + Number(option.priceAdjustment || 0),
          0,
        )
      );
    }, baseValue);
  }, [baseValue, selectedCustomisations]);

  const requiredSatisfied = customisationGroups.every((group) => {
    if (!group.required) return true;

    const selection =
      group.selectionType === "single"
        ? selectedSingles[group.id]
          ? [selectedSingles[group.id]]
          : []
        : selectedMultiples[group.id] || [];

    return selection.length > 0;
  });

  const submit = async () => {
    setIsLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          listingId,
          quantity: 1,
          selectedCustomisations,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "Failed to add item to cart");
        return;
      }

      setMessage(payload.success || "Added to cart");
      setOpen(false);
    } catch {
      setError("Failed to add item to cart");
    } finally {
      setIsLoading(false);
    }
  };

  const loginUrl = `/login?next=${encodeURIComponent(storefrontPath)}`;

  if (customisationGroups.length === 0) {
    return (
      <div className="space-y-2">
        <Button
          type="button"
          onClick={() => (isAuthenticated ? submit() : router.push(loginUrl))}
          disabled={isLoading}
          className="w-full"
        >
          {isLoading ? "Adding..." : "Add to Cart"}
        </Button>
        {message && <p className="text-xs text-green-700">{message}</p>}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        onClick={() => (isAuthenticated ? setOpen(true) : router.push(loginUrl))}
        className="w-full"
      >
        Configure & Add
      </Button>
      {message && <p className="text-xs text-green-700">{message}</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{listingTitle || "Product"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {imageUrl && (
              <div className="relative h-64 overflow-hidden rounded-lg bg-slate-100">
                <Image
                  src={imageUrl}
                  alt={listingTitle || "Product"}
                  fill
                  sizes="(max-width: 768px) 100vw, 700px"
                  className="object-cover"
                />
              </div>
            )}

            <div className="rounded-lg border bg-slate-50 px-4 py-3 text-sm">
              Base price: <strong>{currency(baseValue)}</strong>
            </div>

            <div className="space-y-4">
              {customisationGroups.map((group) => (
                <div key={group.id} className="space-y-3 rounded-lg border p-4">
                  <div>
                    <h3 className="font-medium">{group.name}</h3>
                    <p className="text-xs text-slate-500">
                      {group.required ? "Required" : "Optional"} ·{" "}
                      {group.selectionType === "single"
                        ? "Choose one"
                        : "Choose many"}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {group.selectionType === "single"
                      ? group.options.map((option) => (
                          <label
                            key={option.id}
                            className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={group.id}
                                checked={
                                  selectedSingles[group.id] === option.id
                                }
                                onChange={() =>
                                  setSelectedSingles((prev) => ({
                                    ...prev,
                                    [group.id]: option.id,
                                  }))
                                }
                              />
                              {option.label}
                            </span>
                            <span className="text-slate-600">
                              {Number(option.priceAdjustment || 0) >= 0
                                ? "+"
                                : ""}
                              {currency(Number(option.priceAdjustment || 0))}
                            </span>
                          </label>
                        ))
                      : group.options.map((option) => {
                          const selected = (
                            selectedMultiples[group.id] || []
                          ).includes(option.id);
                          return (
                            <label
                              key={option.id}
                              className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
                            >
                              <span className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={(event) => {
                                    setSelectedMultiples((prev) => {
                                      const current = prev[group.id] || [];
                                      if (event.target.checked) {
                                        return {
                                          ...prev,
                                          [group.id]: [...current, option.id],
                                        };
                                      }

                                      return {
                                        ...prev,
                                        [group.id]: current.filter(
                                          (id) => id !== option.id,
                                        ),
                                      };
                                    });
                                  }}
                                />
                                {option.label}
                              </span>
                              <span className="text-slate-600">
                                {Number(option.priceAdjustment || 0) >= 0
                                  ? "+"
                                  : ""}
                                {currency(Number(option.priceAdjustment || 0))}
                              </span>
                            </label>
                          );
                        })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-lg border bg-slate-50 px-4 py-3">
              <span className="text-sm font-medium">Total</span>
              <span className="text-lg font-semibold">
                {currency(calculatedTotal)}
              </span>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={submit}
                disabled={isLoading || !requiredSatisfied}
              >
                {isLoading ? "Adding..." : "Add to Cart"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
