import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"

export function WithInput() {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="business-name">Business name</Label>
      <Input id="business-name" placeholder="Acme Pottery" />
    </div>
  )
}
