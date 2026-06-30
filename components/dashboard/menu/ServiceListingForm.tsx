"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { FormError } from "@/components/custom/customFormError";
import { FormSuccess } from "@/components/custom/customFormSuccess";
import { createListing } from "@/actions/create-listing";
import { updateListing } from "@/actions/update-listing";
import SectionIntakeFormSetup from "./SectionIntakeFormSetup";

interface Listing {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  images?: string[] | null;
  pricing_type?: string | null;
  rate_amount?: string | null;
  rate_unit?: string | null;
  price_from?: string | null;
  business_section_id: string | null;
}

interface ServiceListingFormProps {
  sectionId: string;
  listing?: Listing;
  onSaved: () => void;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const LISTING_BUCKET = "listing-images";

function resolveImagePreview(path: string) {
  if (!path) return "";
  if (
    path.startsWith("data:") ||
    path.startsWith("http://") ||
    path.startsWith("https://")
  ) {
    return path;
  }

  if (!SUPABASE_URL) return path;

  return `${SUPABASE_URL}/storage/v1/object/public/${LISTING_BUCKET}/${path}`;
}

export default function ServiceListingForm({
  sectionId,
  listing,
  onSaved,
}: ServiceListingFormProps) {
  const [name, setName] = useState(listing?.title || "");
  const [description, setDescription] = useState(listing?.description || "");
  const [images, setImages] = useState<string[]>(
    listing?.images?.length
      ? listing.images
      : listing?.image_url
        ? [listing.image_url]
        : [],
  );
  const [pricingType, setPricingType] = useState<"rate" | "from" | "quote">(
    (listing?.pricing_type as "rate" | "from" | "quote") || "from",
  );
  const [rateAmount, setRateAmount] = useState(listing?.rate_amount || "");
  const [rateUnit, setRateUnit] = useState(listing?.rate_unit || "");
  const [priceFrom, setPriceFrom] = useState(listing?.price_from || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [intakeFormReady, setIntakeFormReady] = useState(Boolean(listing));

  const maxImages = 10;

  const addImages = async (files: FileList | null) => {
    if (!files?.length) return;

    const remainingSlots = Math.max(0, maxImages - images.length);
    const selectedFiles = Array.from(files).slice(0, remainingSlots);

    const newImages = await Promise.all(
      selectedFiles.map(
        (file) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Failed to read file"));
            reader.readAsDataURL(file);
          }),
      ),
    );

    setImages((prev) => [...prev, ...newImages].slice(0, maxImages));
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, imageIndex) => imageIndex !== index));
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    const payload = {
      business_section_id: sectionId,
      name: name.trim(),
      description: description.trim(),
      images,
      pricingType,
      rateAmount: rateAmount.trim(),
      rateUnit: rateUnit.trim(),
      priceFrom: priceFrom.trim(),
    };

    try {
      const result = listing
        ? await updateListing(listing.id, payload)
        : await createListing(payload);

      if (result.error) {
        setError(result.error);
        return;
      }

      setSuccess(result.success || "Saved successfully");
      setTimeout(() => onSaved(), 1200);
    } catch {
      setError("Something went wrong!");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="space-y-6" onSubmit={submit}>
      <SectionIntakeFormSetup
        sectionId={sectionId}
        onFormReady={setIntakeFormReady}
      />

      <div className="space-y-2">
        <label className="text-sm font-medium">Service Name *</label>
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Deep Cleaning"
          required
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Description *</label>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Describe what the service includes, what the customer can expect, etc."
          className="w-full min-h-32 rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          required
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <label className="text-sm font-medium">Images</label>
          <span className="text-xs text-slate-500">Up to {maxImages}</span>
        </div>
        <Input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          onChange={(event) => addImages(event.target.files)}
        />

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {images.map((image, index) => (
              <div
                key={`${image}-${index}`}
                className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
              >
                <img
                  src={resolveImagePreview(image)}
                  alt={`Listing ${index + 1}`}
                  className="h-32 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute right-2 top-2 rounded-full bg-white/95 px-2 py-1 text-xs font-medium shadow"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <label className="text-sm font-medium">Pricing Type *</label>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { value: "rate", title: "Rate-based" },
            { value: "from", title: "Starting from" },
            { value: "quote", title: "Quote dependent" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() =>
                setPricingType(option.value as "rate" | "from" | "quote")
              }
              className={`rounded-lg border px-4 py-3 text-left text-sm transition ${
                pricingType === option.value
                  ? "border-primary bg-primary/10"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="font-medium">{option.title}</div>
              <div className="text-xs text-slate-500 mt-1">
                {option.value === "rate"
                  ? "Amount plus a unit label"
                  : option.value === "from"
                    ? "Single price from value"
                    : "Show price on request"}
              </div>
            </button>
          ))}
        </div>
      </div>

      {pricingType === "rate" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">Rate Amount *</label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={rateAmount}
              onChange={(event) => setRateAmount(event.target.value)}
              placeholder="50"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Rate Unit *</label>
            <Input
              value={rateUnit}
              onChange={(event) => setRateUnit(event.target.value)}
              placeholder="per meter / per hour"
              required
            />
          </div>
        </div>
      )}

      {pricingType === "from" && (
        <div className="space-y-2">
          <label className="text-sm font-medium">Price From *</label>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={priceFrom}
            onChange={(event) => setPriceFrom(event.target.value)}
            placeholder="800"
            required
          />
        </div>
      )}

      {pricingType === "quote" && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Price on request — get a custom quote.
        </div>
      )}

      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
        <Checkbox checked disabled />
        <span>Service listings are available immediately after saving</span>
      </div>

      {error && <FormError message={error} />}
      {success && <FormSuccess message={success} />}

      <div className="flex justify-end gap-2">
        {!intakeFormReady && !listing && (
          <p className="text-xs text-amber-700 self-center mr-auto">
            Save the intake form above before creating this listing.
          </p>
        )}
        <Button type="submit" disabled={isSubmitting || (!listing && !intakeFormReady)}>
          {isSubmitting
            ? listing
              ? "Updating..."
              : "Creating..."
            : listing
              ? "Update Service"
              : "Create Service"}
        </Button>
      </div>
    </form>
  );
}
