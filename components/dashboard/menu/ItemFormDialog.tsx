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
import { Checkbox } from "@/components/ui/checkbox";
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
import { listingSchema } from "@/validation/listing";
import { createListing } from "@/actions/create-listing";
import { updateListing } from "@/actions/update-listing";
import { FormError } from "@/components/custom/customFormError";
import { FormSuccess } from "@/components/custom/customFormSuccess";
import { Upload, X } from "lucide-react";

interface Listing {
  id: string;
  title: string;
  type: string;
  description: string | null;
  price: string;
  image_url: string | null;
  business_section_id: string | null;
  availability: boolean | null;
  preparation_time: string | null;
}

interface ItemFormDialogProps {
  listing?: Listing;
  sectionId?: string;
  children: React.ReactNode;
}

export default function ItemFormDialog({
  listing,
  sectionId,
  children,
}: ItemFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");
  const [sections, setSections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [imagePreview, setImagePreview] = useState<string | null>(
    listing?.image_url || null,
  );

  const form = useForm<z.infer<typeof listingSchema>>({
    resolver: zodResolver(listingSchema),
    mode: "onBlur",
    defaultValues: {
      business_section_id: listing?.business_section_id || sectionId || "",
      title: listing?.title || "",
      type: (listing?.type as "product" | "service") || "product",
      description: listing?.description || "",
      price: listing?.price || "",
      image_url: listing?.image_url || "",
      availability: listing?.availability ?? true,
      preparation_time: listing?.preparation_time || "",
    },
  });

  // Fetch sections
  useEffect(() => {
    const fetchSections = async () => {
      try {
        const response = await fetch("/api/sections");
        const data = await response.json();
        setSections(data);
      } catch (err) {
        setError("Failed to load sections");
      } finally {
        setLoading(false);
      }
    };

    if (open) {
      fetchSections();
    }
  }, [open]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setImagePreview(base64String);
        form.setValue("image_url", base64String);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearImage = () => {
    setImagePreview(null);
    form.setValue("image_url", "");
  };

  const onSubmit = async (values: z.infer<typeof listingSchema>) => {
    setError("");
    setSuccess("");
    setIsPending(true);

    try {
      const result = listing
        ? await updateListing(listing.id, values)
        : await createListing(values);

      if (result.error) {
        setError(result.error);
      } else if (result.success) {
        setSuccess(result.success);
        setTimeout(() => {
          setOpen(false);
          form.reset();
          setImagePreview(null);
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{listing ? "Edit Item" : "Create New Item"}</DialogTitle>
          <DialogDescription>
            {listing
              ? "Update your menu item details"
              : "Add a new item to your menu"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Section Selector - Hidden if sectionId provided */}
          {!sectionId && (
            <Controller
              name="business_section_id"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel>Section *</FieldLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={loading || isPending}
                  >
                    <SelectTrigger aria-invalid={fieldState.invalid}>
                      <SelectValue placeholder="Select a section" />
                    </SelectTrigger>
                    <SelectContent>
                      {sections.map((section) => (
                        <SelectItem key={section.id} value={section.id}>
                          {section.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>
                    The section this item belongs to
                  </FieldDescription>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          )}

          {/* Item Name */}
          <Controller
            name="title"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Item Name *</FieldLabel>
                <Input
                  {...field}
                  placeholder="e.g., Small Box Braids, Oil Change Service"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Type Selection */}
          <Controller
            name="type"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Type *</FieldLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  disabled={isPending}
                >
                  <SelectTrigger aria-invalid={fieldState.invalid}>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="product">Product</SelectItem>
                    <SelectItem value="service">Service</SelectItem>
                  </SelectContent>
                </Select>
                <FieldDescription>
                  Is this a physical product or a service?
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
                <FieldLabel>Description *</FieldLabel>
                <textarea
                  {...field}
                  placeholder="Describe this item in detail..."
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                  className="w-full min-h-25 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Price */}
          <Controller
            name="price"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Price (R) *</FieldLabel>
                <Input
                  {...field}
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                <FieldDescription>Set the price for this item</FieldDescription>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Preparation Time */}
          <Controller
            name="preparation_time"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>Preparation/Duration Time (Optional)</FieldLabel>
                <Input
                  {...field}
                  placeholder="e.g., 30 mins, 2 hours"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                <FieldDescription>
                  How long does this take to prepare or complete?
                </FieldDescription>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Image Upload */}
          <div className="space-y-2">
            <FieldLabel>Image (Optional)</FieldLabel>
            <div className="flex flex-col gap-4">
              {imagePreview ? (
                <div className="relative w-full h-48 rounded-lg overflow-hidden bg-gray-100">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    className="absolute top-2 right-2 p-2 bg-white rounded-full shadow-lg hover:bg-gray-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
                  <Upload className="h-8 w-8 text-gray-400 mb-2" />
                  <span className="text-sm text-gray-600">
                    Click to upload image
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                    disabled={isPending}
                  />
                </label>
              )}
            </div>
          </div>

          {/* Availability */}
          <Controller
            name="availability"
            control={form.control}
            render={({ field }) => (
              <Field>
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                  />
                  <FieldLabel className="mb-0!">
                    Item is currently available
                  </FieldLabel>
                </div>
                <FieldDescription>
                  Uncheck to temporarily hide this item from your menu
                </FieldDescription>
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
            <Button type="submit" disabled={isPending}>
              {isPending
                ? listing
                  ? "Updating..."
                  : "Creating..."
                : listing
                  ? "Update Item"
                  : "Create Item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
