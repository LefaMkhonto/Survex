import Image from "next/image";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface ItemCardProps {
  title: string;
  price: string;
  pricingType?: string | null;
  rateUnit?: string | null;
  description?: string;
  imageUrl?: string;
  type: string;
  availability: boolean;
  preparationTime?: string;
  hiddenNeedsForm?: boolean;
}

export default function ItemCard({
  title,
  price,
  pricingType,
  rateUnit,
  description,
  imageUrl,
  type,
  availability,
  preparationTime,
  hiddenNeedsForm = false,
}: ItemCardProps) {
  return (
    <Card className={!availability ? "opacity-60" : ""}>
      <CardContent className="p-4">
        <div className="flex gap-4">
          {imageUrl && (
            <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-slate-100 shrink-0">
              <Image
                src={imageUrl}
                alt={title}
                fill
                sizes="64px"
                className="object-cover"
              />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h4 className="font-medium text-sm truncate">{title}</h4>
              <Badge
                variant={type === "product" ? "default" : "secondary"}
                className="text-xs shrink-0"
              >
                {type}
              </Badge>
            </div>
            {pricingType === "quote" ? (
              <p className="text-sm font-semibold text-slate-500 mb-1">
                Quote dependent
              </p>
            ) : pricingType === "rate" && rateUnit ? (
              <p className="text-sm font-semibold text-green-600 mb-1">
                R{parseFloat(price).toFixed(2)} {rateUnit}
              </p>
            ) : (
              <p className="text-sm font-semibold text-green-600 mb-1">
                R{parseFloat(price).toFixed(2)}
              </p>
            )}
            {description && (
              <p className="text-xs text-slate-600 line-clamp-2 mb-1">
                {description}
              </p>
            )}
            <div className="flex items-center gap-2 text-xs text-slate-500">
              {preparationTime && <span>⏱️ {preparationTime}</span>}
              <Badge
                variant={availability ? "default" : "destructive"}
                className="text-xs"
              >
                {availability ? "Available" : "Unavailable"}
              </Badge>
            </div>
            {hiddenNeedsForm ? (
              <Link
                href="/dashboard/forms"
                className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800"
              >
                <AlertTriangle className="w-3 h-3" />
                Hidden — needs a request form
              </Link>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
