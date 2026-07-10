import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from "@/components/ui/command"

export function CategoryPicker() {
  return (
    <Command className="w-72 rounded-lg border">
      <CommandInput placeholder="Search categories..." />
      <CommandList>
        <CommandGroup heading="Popular">
          <CommandItem>Home &amp; Garden</CommandItem>
          <CommandItem>Food &amp; Beverage</CommandItem>
          <CommandItem>Handmade Crafts</CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="More">
          <CommandItem>Electronics Repair</CommandItem>
          <CommandItem>Tutoring</CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  )
}

export function NoResults() {
  return (
    <Command className="w-72 rounded-lg border">
      <CommandInput placeholder="Search categories..." />
      <CommandList>
        <CommandEmpty>No category found.</CommandEmpty>
      </CommandList>
    </Command>
  )
}
