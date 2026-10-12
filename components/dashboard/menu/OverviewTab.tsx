"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Edit, Layers } from "lucide-react";
import EmptyState from "./EmptyState";
import ItemCard from "./ItemCard";
import SubcategoryBadge from "./SubcategoryBadge";
import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import SectionFormDialog from "./SectionFormDialog";
import ItemFormDialog from "./ItemFormDialog";

interface Section {
  id: string;
  name: string;
  description: string | null;
  subcategory: string | null;
  subcategoryLabel?: string | null;
  categoryLabel?: string | null;
  type: string;
  display_order: number | null;
  business_id: string | null;
  created_at: string;
  updated_at: string;
}

interface Listing {
  id: string;
  title: string;
  type: string;
  description: string | null;
  price: string;
  pricing_type?: string | null;
  rate_unit?: string | null;
  image_url: string | null;
  image_path?: string | null;
  business_section_id: string | null;
  business_id: string | null;
  display_order: number | null;
  availability: boolean | null;
  preparation_time: string | null;
}

interface OverviewTabProps {
  sections: Section[];
  listings: Listing[];
  sectionFormStatus?: Record<string, boolean>;
  missingFormIds?: string[];
}

export default function OverviewTab({ sections, listings, sectionFormStatus = {}, missingFormIds = [] }: OverviewTabProps) {
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [addingItemForSection, setAddingItemForSection] = useState<
    string | null
  >(null);

  if (sections.length === 0) {
    return (
      <EmptyState
        icon={Layers}
        title="No menu sections yet"
        description="Create your first menu section to start organizing your offerings. Sections help group related items together."
        action={
          <SectionFormDialog>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create First Section
            </Button>
          </SectionFormDialog>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {sections.map((section) => {
        const sectionListings = listings.filter(
          (listing) => listing.business_section_id === section.id,
        );
        const isService = (section.type || "").toLowerCase() === "service";
        const hasForm = Boolean(sectionFormStatus[section.id]);

        return (
          <Card key={section.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <CardTitle className="text-xl">{section.name}</CardTitle>
                    {isService && (
                      hasForm ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" />
                          Intake form active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                          <AlertTriangle className="w-3 h-3" />
                          No intake form
                        </span>
                      )
                    )}
                  </div>
                  {section.description && (
                    <CardDescription className="mb-3">
                      {section.description}
                    </CardDescription>
                  )}
                  {section.subcategory && (
                    <SubcategoryBadge
                      subcategory={
                        section.subcategoryLabel ?? section.subcategory
                      }
                      categoryLabel={section.categoryLabel ?? undefined}
                    />
                  )}
                </div>
                <div className="flex gap-2">
                  <SectionFormDialog section={section}>
                    <Button variant="outline" size="sm">
                      <Edit className="h-4 w-4" />
                    </Button>
                  </SectionFormDialog>
                  <ItemFormDialog sectionId={section.id}>
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Item
                    </Button>
                  </ItemFormDialog>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {isService && !hasForm && (
                  <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-amber-800">This section is hidden from customers</p>
                      <p className="text-xs text-amber-700 mt-0.5">
                        Service sections require an intake form before listings are visible on your storefront. Go to the <strong>Forms</strong> section of the dashboard to create or update the intake form.
                      </p>
                    </div>
                  </div>
                )}
                <p className="text-sm text-slate-600 font-medium">
                  {sectionListings.length} item
                  {sectionListings.length !== 1 ? "s" : ""}
                </p>
                {sectionListings.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {sectionListings.map((listing) => (
                      <ItemCard
                        key={listing.id}
                        title={listing.title}
                        price={listing.price}
                        pricingType={listing.pricing_type}
                        rateUnit={listing.rate_unit}
                        description={listing.description || undefined}
                        imageUrl={listing.image_url || undefined}
                        type={listing.type}
                        availability={listing.availability ?? true}
                        preparationTime={listing.preparation_time || undefined}
                        hiddenNeedsForm={missingFormIds.includes(listing.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 bg-slate-50 rounded-lg border border-dashed">
                    <p className="text-sm text-slate-500 mb-3">
                      No items in this section yet
                    </p>
                    <ItemFormDialog sectionId={section.id}>
                      <Button variant="outline" size="sm">
                        <Plus className="h-4 w-4 mr-2" />
                        Add First Item
                      </Button>
                    </ItemFormDialog>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
