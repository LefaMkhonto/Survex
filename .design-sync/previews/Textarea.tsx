import { Textarea } from "@/components/ui/textarea"

export function States() {
  return (
    <div className="flex w-72 flex-col gap-3">
      <Textarea placeholder="Describe your product or service..." />
      <Textarea defaultValue="Handmade ceramic mugs, glazed and kiln-fired in small batches." />
      <Textarea placeholder="Disabled" disabled />
    </div>
  )
}
