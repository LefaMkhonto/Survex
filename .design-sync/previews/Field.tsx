import {
  Field,
  FieldSet,
  FieldLegend,
  FieldGroup,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldSeparator,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"

export function ContactDetails() {
  return (
    <FieldSet className="w-80">
      <FieldLegend>Contact details</FieldLegend>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="business-name">Business name</FieldLabel>
          <Input id="business-name" placeholder="Acme Pottery" />
          <FieldDescription>Shown to customers on your profile.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="contact-email">Contact email</FieldLabel>
          <Input id="contact-email" type="email" defaultValue="not-an-email" aria-invalid />
          <FieldError>Enter a valid email address.</FieldError>
        </Field>
        <FieldSeparator>OR</FieldSeparator>
        <Field orientation="horizontal">
          <Checkbox id="terms" />
          <FieldLabel htmlFor="terms">I agree to the seller terms</FieldLabel>
        </Field>
      </FieldGroup>
    </FieldSet>
  )
}
