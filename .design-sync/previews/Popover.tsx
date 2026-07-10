import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"

export function DeliveryDetails() {
  return (
    <Popover open>
      <PopoverTrigger asChild>
        <Button variant="outline">Delivery details</Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3">
        <p className="text-sm font-medium">Estimated delivery</p>
        <p className="text-sm text-muted-foreground">
          2–4 business days after milestone funding.
        </p>
      </PopoverContent>
    </Popover>
  )
}
