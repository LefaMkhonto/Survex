"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { FormError } from "@/components/custom/customFormError";
import { FormSuccess } from "@/components/custom/customFormSuccess";
import { createListing } from "@/actions/create-listing";
import { updateListing } from "@/actions/update-listing";

type CustomisationOption = {
  id: string;
  label: string;
  priceAdjustment: string;
};

type CustomisationGroup = {
  id: string;
  name: string;
  selectionType: "single" | "multiple";
  required: boolean;
  options: CustomisationOption[];
};

interface Listing {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  images?: string[] | null;
  base_price?: string | null;
  customisation_groups?: CustomisationGroup[] | null;
  business_section_id: string | null;
}

interface ProductListingFormProps {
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

function blankOption(): CustomisationOption {
  return { id: crypto.randomUUID(), label: "", priceAdjustment: "0" };
}

function blankGroup(): CustomisationGroup {
  return {
    id: crypto.randomUUID(),
    name: "",
    selectionType: "single",
    required: false,
    options: [blankOption()],
  };
}

export default function ProductListingForm({
  sectionId,
  listing,
  onSaved,
}: ProductListingFormProps) {
  const [name, setName] = useState(listing?.title || "");
  const [description, setDescription] = useState(listing?.description || "");
  const [basePrice, setBasePrice] = useState(listing?.base_price || "");
  const [images, setImages] = useState<string[]>(
    listing?.images?.length
      ? listing.images
      : listing?.image_url
        ? [listing.image_url]
        : [],
  );
  const [customisationGroups, setCustomisationGroups] = useState<
    CustomisationGroup[]
  >(
    listing?.customisation_groups?.length
      ? listing.customisation_groups.map((group) => ({
          ...group,
          options: group.options.map((option) => ({
            ...option,
            priceAdjustment: String(option.priceAdjustment ?? 0),
          })),
        }))
      : [],
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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

  const addGroup = () => {
    setCustomisationGroups((prev) => [...prev, blankGroup()]);
  };

  const removeGroup = (groupIndex: number) => {
    setCustomisationGroups((prev) =>
      prev.filter((_, index) => index !== groupIndex),
    );
  };

  const addOption = (groupIndex: number) => {
    setCustomisationGroups((prev) =>
      prev.map((group, index) =>
        index === groupIndex
          ? { ...group, options: [...group.options, blankOption()] }
          : group,
      ),
    );
  };

  const removeOption = (groupIndex: number, optionIndex: number) => {
    setCustomisationGroups((prev) =>
      prev.map((group, index) =>
        index === groupIndex
          ? {
              ...group,
              options: group.options.filter(
                (_, itemIndex) => itemIndex !== optionIndex,
              ),
            }
          : group,
      ),
    );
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
      basePrice: basePrice.trim(),
      customisationGroups,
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
      <div className="space-y-2">
        <label className="text-sm font-medium">Product Name *</label>
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Wooden Dining Table"
          required
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Description *</label>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Describe the product, size, materials, and key details."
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
                  alt={`Product ${index + 1}`}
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

      <div className="space-y-2">
        <label className="text-sm font-medium">Base Price *</label>
        <Input
          type="number"
          min="0"
          step="0.01"
          value={basePrice}
          onChange={(event) => setBasePrice(event.target.value)}
          placeholder="120.00"
          required
        />
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-medium">Customisation Groups</h3>
            <p className="text-xs text-slate-500">
              Let customers choose size, colour, extras, and more.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={addGroup}>
            Add Group
          </Button>
        </div>

        {customisationGroups.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            No customisation groups yet. Add one if customers need choices
            before adding to cart.
          </div>
        )}

        {customisationGroups.map((group, groupIndex) => (
          <div
            key={group.id}
            className="space-y-4 rounded-lg border bg-white p-4"
          >
            <div className="grid gap-3 md:grid-cols-4">
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium">Group Name</label>
                <Input
                  value={group.name}
                  onChange={(event) =>
                    setCustomisationGroups((prev) =>
                      prev.map((item, index) =>
                        index === groupIndex
                          ? { ...item, name: event.target.value }
                          : item,
                      ),
                    )
                  }
                  placeholder="e.g. Size, Colour, Extras"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Selection Type</label>
                <select
                  value={group.selectionType}
                  onChange={(event) =>
                    setCustomisationGroups((prev) =>
                      prev.map((item, index) =>
                        index === groupIndex
                          ? {
                              ...item,
                              selectionType: event.target.value as
                                | "single"
                                | "multiple",
                            }
                          : item,
                      ),
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="single">Single</option>
                  <option value="multiple">Multiple</option>
                </select>
              </div>

              <div className="flex items-end justify-between gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={group.required}
                    onCheckedChange={(checked) =>
                      setCustomisationGroups((prev) =>
                        prev.map((item, index) =>
                          index === groupIndex
                            ? { ...item, required: Boolean(checked) }
                            : item,
                        ),
                      )
                    }
                  />
                  Required
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => removeGroup(groupIndex)}
                >
                  Remove
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-medium">Options</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addOption(groupIndex)}
                >
                  Add Option
                </Button>
              </div>

              <div className="space-y-3">
                {group.options.map((option, optionIndex) => (
                  <div key={option.id} className="grid gap-3 md:grid-cols-12">
                    <div className="space-y-2 md:col-span-7">
                      <label className="text-xs font-medium text-slate-500">
                        Label
                      </label>
                      <Input
                        value={option.label}
                        onChange={(event) =>
                          setCustomisationGroups((prev) =>
                            prev.map((item, index) =>
                              index === groupIndex
                                ? {
                                    ...item,
                                    options: item.options.map(
                                      (opt, optIndex) =>
                                        optIndex === optionIndex
                                          ? {
                                              ...opt,
                                              label: event.target.value,
                                            }
                                          : opt,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                        placeholder="Large"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-3">
                      <label className="text-xs font-medium text-slate-500">
                        Price Adjustment
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        value={option.priceAdjustment}
                        onChange={(event) =>
                          setCustomisationGroups((prev) =>
                            prev.map((item, index) =>
                              index === groupIndex
                                ? {
                                    ...item,
                                    options: item.options.map(
                                      (opt, optIndex) =>
                                        optIndex === optionIndex
                                          ? {
                                              ...opt,
                                              priceAdjustment:
                                                event.target.value,
                                            }
                                          : opt,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                        placeholder="0"
                      />
                    </div>
                    <div className="flex items-end md:col-span-2">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => removeOption(groupIndex, optionIndex)}
                        disabled={group.options.length <= 1}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {error && <FormError message={error} />}
      {success && <FormSuccess message={success} />}

      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? listing
              ? "Updating..."
              : "Creating..."
            : listing
              ? "Update Product"
              : "Create Product"}
        </Button>
      </div>
    </form>
  );
}
