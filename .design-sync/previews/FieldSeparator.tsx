import { FieldGroup, Field, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export function InFieldGroup() {
  return (
    <FieldGroup className="w-72">
      <Field>
        <FieldLabel htmlFor="fs-email">Email</FieldLabel>
        <Input id="fs-email" placeholder="you@example.com" />
      </Field>
      <FieldSeparator>OR</FieldSeparator>
      <Field>
        <FieldLabel htmlFor="fs-phone">Phone number</FieldLabel>
        <Input id="fs-phone" placeholder="082 123 4567" />
      </Field>
    </FieldGroup>
  )
}
