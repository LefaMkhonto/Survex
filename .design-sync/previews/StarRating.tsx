import { StarRating } from "@/components/ui/star-rating"

export function Sizes() {
  return (
    <div className="flex flex-col gap-3">
      <StarRating value={4.5} readOnly size="sm" />
      <StarRating value={3.5} readOnly size="md" />
      <StarRating value={5} readOnly size="lg" />
    </div>
  )
}

export function Interactive() {
  return <StarRating value={0} size="lg" />
}
