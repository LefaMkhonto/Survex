import { Badge } from "@/components/ui/badge";

interface SubcategoryBadgeProps {
  subcategory: string;
  categoryLabel?: string;
}

export default function SubcategoryBadge({
  subcategory,
  categoryLabel,
}: SubcategoryBadgeProps) {
  return (
    <div className="flex items-center gap-2">
      {categoryLabel && (
        <Badge variant="outline" className="text-xs">
          {categoryLabel}
        </Badge>
      )}
      <Badge variant="secondary" className="text-xs">
        {subcategory}
      </Badge>
    </div>
  );
}
