import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectLabel,
  SelectItem,
} from "@/components/ui/select"

export function DeliveryMethod() {
  return (
    <Select open defaultValue="courier">
      <SelectTrigger className="w-56">
        <SelectValue placeholder="Select delivery method" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Delivery method</SelectLabel>
          <SelectItem value="courier">Courier</SelectItem>
          <SelectItem value="pickup">Collection / pickup</SelectItem>
          <SelectItem value="postnet">PostNet-to-PostNet</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
