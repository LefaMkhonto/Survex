"use client";

import { useState, useEffect } from "react";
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
  DialogTrigger,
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
import { SubcategoryCombobox } from "@/components/ui/combobox";
import { sectionSchema } from "@/validation/section";
import { createSection } from "@/actions/create-section";
import { updateSection } from "@/actions/update-section";
import { FormError } from "@/components/custom/customFormError";
import { FormSuccess } from "@/components/custom/customFormSuccess";

interface Section {
  id: string;
  name: string;
  description: string | null;
  subcategory: string | null;
  type: string;
}

interface Subcategory {
  id: string;
  value: string;
  label: string;
  category_id: string | null;
  category_label: string | null;
  category_value: string | null;
  category_type: string | null;
}

interface SectionFormDialogProps {
  section?: Section;
  children: React.ReactNode;
}

type SectionFormValues = z.input<typeof sectionSchema>;

export default function SectionFormDialog({
  section,
  children,
}: SectionFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [loading, setLoading] = useState(true);

  const form = useForm<SectionFormValues>({
    resolver: zodResolver(sectionSchema),
    mode: "onBlur",
    defaultValues: {
      subcategory: section?.subcategory ?? "",
      name: section?.name ?? "",
      description: section?.description ?? "",
      type: section?.type === "service" ? "service" : "product",
    },
  });

  // Fetch subcategories
  useEffect(() => {
    const fetchSubcategories = async () => {
      try {
        const response = await fetch("/api/subcategories");
        const data = await response.json();
        setSubcategories(data);
      } catch (err) {
        setError("Failed to load subcategories");
      } finally {
        setLoading(false);
      }
    };

    if (open) {
      fetchSubcategories();
    }
  }, [open]);

  const onSubmit = async (values: SectionFormValues) => {
    setError("");
    setSuccess("");
    setIsPending(true);

    try {
      const parsedValues = sectionSchema.parse(values);
      const result = section
        ? await updateSection(section.id, parsedValues)
        : await createSection(parsedValues);

      if (result.error) {
        setError(result.error);
      } else if (result.success) {
        setSuccess(result.success);
        setTimeout(() => {
          setOpen(false);
          form.reset();
        }, 1500);
      }
    } catch (err) {
      setError("Something went wrong!");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {section ? "Edit Section" : "Create New Section"}
          </DialogTitle>
          <DialogDescription>
            {section
              ? "Update your menu section details"
              : "Add a new section to organize your menu items"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Subcategory Selector */}
          <Controller
            name="subcategory"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Subcategory *</FieldLabel>
                <SubcategoryCombobox
                  subcategories={subcategories}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={loading || isPending}
                  invalid={fieldState.invalid}
                />
                <FieldDescription>
                  Choose the category that best describes this section
                </FieldDescription>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Section Name */}
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Section Name *</FieldLabel>
                <Input
                  {...field}
                  placeholder="e.g., Premium Braids, Quick Services"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                <FieldDescription>
                  Give this section a custom name for your menu
                </FieldDescription>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Description */}
          <Controller
            name="description"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Description (Optional)</FieldLabel>
                <Input
                  {...field}
                  placeholder="Describe what's in this section"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                <FieldDescription>
                  Help customers understand what they'll find in this section
                </FieldDescription>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Section Type */}
          <Controller
            name="type"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Section Type *</FieldLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  disabled={isPending}
                >
                  <SelectTrigger aria-invalid={fieldState.invalid}>
                    <SelectValue placeholder="Select section type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="product">Product</SelectItem>
                    <SelectItem value="service">Service</SelectItem>
                  </SelectContent>
                </Select>
                <FieldDescription>
                  All items in this section will automatically use this type.
                </FieldDescription>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {error && <FormError message={error} />}
          {success && <FormSuccess message={success} />}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || loading}>
              {isPending
                ? section
                  ? "Updating..."
                  : "Creating..."
                : section
                  ? "Update Section"
                  : "Create Section"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
