"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ServiceListingForm from "./ServiceListingForm";
import ProductListingForm from "./ProductListingForm";

interface Listing {
  id: string;
  title: string;
  type: string;
  description: string | null;
  image_url: string | null;
  images?: string[] | null;
  pricing_type?: string | null;
  rate_amount?: string | null;
  rate_unit?: string | null;
  price_from?: string | null;
  base_price?: string | null;
  customisation_groups?: any[] | null;
  business_section_id: string | null;
  availability: boolean | null;
  preparation_time: string | null;
}

interface ItemFormDialogProps {
  listing?: Listing;
  sectionId?: string;
  children: React.ReactNode;
}

interface SectionOption {
  id: string;
  name: string;
  type: "product" | "service" | string;
}

export default function ItemFormDialog({
  listing,
  sectionId,
  children,
}: ItemFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState(
    sectionId || listing?.business_section_id || "",
  );

  useEffect(() => {
    const fetchSections = async () => {
      setLoading(true);
      try {
        const response = await fetch("/api/sections");
        const data = await response.json();
        setSections(Array.isArray(data) ? data : []);
      } finally {
        setLoading(false);
      }
    };

    if (open) {
      fetchSections();
      setSelectedSectionId(sectionId || listing?.business_section_id || "");
    }
  }, [open, sectionId, listing?.business_section_id]);

  const activeSection = sections.find((item) => item.id === selectedSectionId);
  const inferredType =
    activeSection?.type ||
    (listing?.type === "service"
      ? "service"
      : listing?.type === "product"
        ? "product"
        : "");

  const closeDialog = () => {
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{listing ? "Edit Item" : "Create New Item"}</DialogTitle>
          <DialogDescription>
            {listing
              ? "Update your menu item details"
              : "Add a new listing to the selected section"}
          </DialogDescription>
        </DialogHeader>

        {!sectionId && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Section *</label>
            <Select
              value={selectedSectionId}
              onValueChange={setSelectedSectionId}
              disabled={loading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a section" />
              </SelectTrigger>
              <SelectContent>
                {sections.map((section) => (
                  <SelectItem key={section.id} value={section.id}>
                    {section.name} ({section.type})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {selectedSectionId ? (
          <>
            <div className="rounded-md border border-slate-200 bg-muted/30 px-3 py-2 text-sm text-slate-700">
              Listing type for this section:{" "}
              <strong>{inferredType || "loading..."}</strong>
            </div>

            {inferredType === "service" ? (
              <ServiceListingForm
                key={`service-${listing?.id || selectedSectionId}`}
                sectionId={selectedSectionId}
                listing={listing}
                onSaved={closeDialog}
              />
            ) : inferredType === "product" ? (
              <ProductListingForm
                key={`product-${listing?.id || selectedSectionId}`}
                sectionId={selectedSectionId}
                listing={listing}
                onSaved={closeDialog}
              />
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-500">
                {loading
                  ? "Loading section type..."
                  : "Select a section to continue."}
              </div>
            )}
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-500">
            Select a section to load the correct service or product form.
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
