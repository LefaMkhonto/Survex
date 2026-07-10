import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectLabel,
  SelectItem,
  SelectSeparator,
} from "@/components/ui/select"

export function TwoGroups() {
  return (
    <Select open defaultValue="ceramics">
      <SelectTrigger className="w-56">
        <SelectValue placeholder="Select a category" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Crafts</SelectLabel>
          <SelectItem value="ceramics">Ceramics</SelectItem>
          <SelectItem value="woodwork">Woodwork</SelectItem>
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel>Food</SelectLabel>
          <SelectItem value="baking">Baking</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
