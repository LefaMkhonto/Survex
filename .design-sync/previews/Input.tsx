import { Input } from "@/components/ui/input"

export function States() {
  return (
    <div className="flex w-64 flex-col gap-3">
      <Input placeholder="Business name" />
      <Input defaultValue="Acme Pottery" />
      <Input placeholder="Disabled" disabled />
      <Input defaultValue="invalid@" aria-invalid />
    </div>
  )
}
