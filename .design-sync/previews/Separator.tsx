import { Separator } from "@/components/ui/separator"

export function Horizontal() {
  return (
    <div className="w-64">
      <div className="text-sm">Order details</div>
      <Separator className="my-3" />
      <div className="text-sm text-muted-foreground">Delivery estimate</div>
    </div>
  )
}

export function Vertical() {
  return (
    <div className="flex h-8 items-center gap-3 text-sm">
      <span>Products</span>
      <Separator orientation="vertical" />
      <span>Services</span>
    </div>
  )
}
