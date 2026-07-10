import { Badge } from "@/components/ui/badge"

export function Default() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge>Default</Badge>
      <Badge variant="secondary">Secondary</Badge>
      <Badge variant="destructive">Destructive</Badge>
      <Badge variant="outline">Outline</Badge>
      <Badge variant="ghost">Ghost</Badge>
    </div>
  )
}

export function Statuses() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary">Pending confirmation</Badge>
      <Badge variant="destructive">Disputed</Badge>
      <Badge variant="outline">Cancelled</Badge>
      <Badge>Completed</Badge>
    </div>
  )
}
