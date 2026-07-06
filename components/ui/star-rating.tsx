"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  readOnly?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-8 w-8",
};

export function StarRating({
  value,
  onChange,
  readOnly = false,
  size = "md",
  className,
}: StarRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const display = hovered ?? value;
  const starClass = SIZE_MAP[size];

  return (
    <div
      className={cn("flex items-center gap-0.5", className)}
      onMouseLeave={() => !readOnly && setHovered(null)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const isFull = display >= star;
        const isHalf = !isFull && display >= star - 0.5;

        return (
          <div
            key={star}
            className={cn("relative", !readOnly && "cursor-pointer select-none")}
          >
            {/* Empty star base */}
            <Star className={cn(starClass, "text-slate-200")} />

            {/* Filled overlay — full or left-half clip */}
            {(isFull || isHalf) && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: isFull ? "100%" : "50%" }}
              >
                <Star className={cn(starClass, "fill-amber-400 text-amber-400")} />
              </div>
            )}

            {/* Hover zones — invisible, stacked above the star */}
            {!readOnly && (
              <>
                <div
                  className="absolute inset-y-0 left-0 w-1/2"
                  onMouseEnter={() => setHovered(star - 0.5)}
                  onClick={() => onChange?.(star - 0.5)}
                />
                <div
                  className="absolute inset-y-0 right-0 w-1/2"
                  onMouseEnter={() => setHovered(star)}
                  onClick={() => onChange?.(star)}
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
