"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Edit, Trash2, Layers } from "lucide-react";
import EmptyState from "./EmptyState";
import SubcategoryBadge from "./SubcategoryBadge";
import SectionFormDialog from "./SectionFormDialog";
import { deleteSection } from "@/actions/delete-section";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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
  business_section_id: string | null;
}

interface CategoriesTabProps {
  sections: Section[];
  listings: Listing[];
}

export default function CategoriesTab({
  sections,
  listings,
}: CategoriesTabProps) {
  const [deletingSection, setDeletingSection] = useState<Section | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!deletingSection) return;

    setIsDeleting(true);
    try {
      const result = await deleteSection(deletingSection.id);
      if (result.error) {
        alert(result.error);
      }
      setDeletingSection(null);
    } catch (error) {
      alert("Failed to delete section");
    } finally {
      setIsDeleting(false);
    }
  };

  if (sections.length === 0) {
    return (
      <EmptyState
        icon={Layers}
        title="No menu categories yet"
        description="Add your first category to start organizing your offerings. Categories help customers find what they're looking for."
        action={
          <SectionFormDialog>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Category
            </Button>
          </SectionFormDialog>
        }
      />
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-semibold">Menu Categories</h2>
          <p className="text-sm text-slate-600">
            Manage your menu sections and their subcategories
          </p>
        </div>
        <SectionFormDialog>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Add Category
          </Button>
        </SectionFormDialog>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Section Name</TableHead>
              <TableHead>Subcategory</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Items</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sections.map((section) => {
              const itemCount = listings.filter(
                (listing) => listing.business_section_id === section.id,
              ).length;

              return (
                <TableRow key={section.id}>
                  <TableCell className="font-medium">{section.name}</TableCell>
                  <TableCell>
                    {section.subcategory && (
                      <SubcategoryBadge
                        subcategory={
                          section.subcategoryLabel ?? section.subcategory
                        }
                        categoryLabel={section.categoryLabel ?? undefined}
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        section.type === "service" ? "secondary" : "default"
                      }
                    >
                      {section.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-md">
                    <p className="text-sm text-slate-600 truncate">
                      {section.description || "—"}
                    </p>
                  </TableCell>
                  <TableCell className="text-right">{itemCount}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <SectionFormDialog section={section}>
                        <Button variant="outline" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                      </SectionFormDialog>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeletingSection(section)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deletingSection}
        onOpenChange={(open) => !open && setDeletingSection(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Section</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deletingSection?.name}"? This
              will also delete all items in this section. This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingSection(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
