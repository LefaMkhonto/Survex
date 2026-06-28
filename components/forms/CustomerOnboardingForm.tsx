"use client";

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { customerOnboardingSchema } from "@/validation/customer-onboarding";
import { updateProfile } from "@/actions/update-profile";
import { FormError } from "@/components/custom/customFormError";
import { FormSuccess } from "@/components/custom/customFormSuccess";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

type LookupOption = { value: string; label: string };

export default function CustomerOnboardingForm({
  returnTo,
  genders,
  ethnicities,
  employmentStatuses,
  provinces,
}: {
  returnTo?: string;
  genders: LookupOption[];
  ethnicities: LookupOption[];
  employmentStatuses: LookupOption[];
  provinces: LookupOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  const form = useForm<z.infer<typeof customerOnboardingSchema>>({
    resolver: zodResolver(customerOnboardingSchema),
    mode: "onBlur",
    defaultValues: {
      birthdate: "",
      gender: "",
      ethnicity: "",
      employment_status: "",
      street: "",
      city: "",
      town: "",
      province: "",
      postalCode: "",
    },
  });

  const handleNextStep = async () => {
    const fieldsToValidate: (keyof z.infer<typeof customerOnboardingSchema>)[] =
      currentStep === 1
        ? ["birthdate", "gender", "ethnicity", "employment_status"]
        : ["street", "city", "town", "province", "postalCode"];

    const isValid = await form.trigger(fieldsToValidate);
    if (isValid) {
      if (currentStep === 1) {
        setCurrentStep(2);
      }
    }
  };

  const handlePreviousStep = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev === 2 ? 1 : prev) as 1 | 2);
    }
  };

  const onSubmit = async (values: z.infer<typeof customerOnboardingSchema>) => {
    setError("");
    setSuccess("");

    startTransition(async () => {
      try {
        const result = await updateProfile(values);

        if (result.error) {
          setError(result.error);
        } else if (result.success) {
          setSuccess(result.success);
          setTimeout(() => {
            router.push(returnTo || "/customer-dashboard");
          }, 1500);
        }
      } catch (err) {
        setError("Something went wrong!");
      }
    });
  };

  const handleFormSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    // Always take control of submit so moving to step 2 never triggers final save.
    event.preventDefault();

    if (isPending) {
      return;
    }

    if (currentStep === 1) {
      await handleNextStep();
      return;
    }

    await form.handleSubmit(onSubmit)();
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="w-full max-w-2xl mx-auto space-y-6"
    >
      {/* Step 1: Personal Information */}
      {currentStep === 1 && (
        <div className="space-y-6">
          <h2 className="text-xl font-semibold">Personal Information</h2>

          {/* Birthdate */}
          <Controller
            name="birthdate"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Date of Birth (Optional)</FieldLabel>
                <Input
                  {...field}
                  type="date"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Gender */}
          <Controller
            name="gender"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Gender (Optional)</FieldLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  disabled={isPending}
                >
                  <SelectTrigger aria-invalid={fieldState.invalid}>
                    <SelectValue placeholder="Select your gender" />
                  </SelectTrigger>
                  <SelectContent>
                    {genders.map((gender) => (
                      <SelectItem key={gender.value} value={gender.value}>
                        {gender.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Ethnicity */}
          <Controller
            name="ethnicity"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Ethnicity (Optional)</FieldLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  disabled={isPending}
                >
                  <SelectTrigger aria-invalid={fieldState.invalid}>
                    <SelectValue placeholder="Select your ethnicity" />
                  </SelectTrigger>
                  <SelectContent>
                    {ethnicities.map((ethnicity) => (
                      <SelectItem key={ethnicity.value} value={ethnicity.value}>
                        {ethnicity.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Employment Status */}
          <Controller
            name="employment_status"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Employment Status (Optional)</FieldLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  disabled={isPending}
                >
                  <SelectTrigger aria-invalid={fieldState.invalid}>
                    <SelectValue placeholder="Select your employment status" />
                  </SelectTrigger>
                  <SelectContent>
                    {employmentStatuses.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>
      )}

      {/* Step 2: Location */}
      {currentStep === 2 && (
        <div className="space-y-6">
          <h2 className="text-xl font-semibold">Location</h2>

          {/* Street */}
          <Controller
            name="street"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Street Address (Optional)</FieldLabel>
                <Input
                  {...field}
                  placeholder="e.g., 123 Main Street"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* City */}
          <Controller
            name="city"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>City (Optional)</FieldLabel>
                <Input
                  {...field}
                  placeholder="e.g., Cape Town"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Town */}
          <Controller
            name="town"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Town (Optional)</FieldLabel>
                <Input
                  {...field}
                  placeholder="e.g., Woodstock"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Province */}
          <Controller
            name="province"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Province (Optional)</FieldLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  disabled={isPending}
                >
                  <SelectTrigger aria-invalid={fieldState.invalid}>
                    <SelectValue placeholder="Select your province" />
                  </SelectTrigger>
                  <SelectContent>
                    {provinces.map((province) => (
                      <SelectItem key={province.value} value={province.value}>
                        {province.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Postal Code */}
          <Controller
            name="postalCode"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Postal Code (Optional)</FieldLabel>
                <Input
                  {...field}
                  placeholder="e.g., 8000"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>
      )}

      {error && <FormError message={error} />}
      {success && <FormSuccess message={success} />}

      {/* Navigation Buttons */}
      <div className="flex justify-between gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={handlePreviousStep}
          disabled={isPending || currentStep === 1}
        >
          Previous
        </Button>

        {currentStep === 1 ? (
          <Button
            type="submit"
            disabled={isPending}
          >
            Next
          </Button>
        ) : (
          <Button
            type="submit"
            disabled={isPending}
          >
            {isPending ? "Completing..." : "Complete Profile"}
          </Button>
        )}
      </div>

      {/* Step Indicator */}
      <div className="flex justify-center gap-2 mt-6">
        <div
          className={`h-2 w-8 rounded-full ${
            currentStep >= 1 ? "bg-primary" : "bg-slate-200"
          }`}
        />
        <div
          className={`h-2 w-8 rounded-full ${
            currentStep >= 2 ? "bg-primary" : "bg-slate-200"
          }`}
        />
      </div>
    </form>
  );
}
