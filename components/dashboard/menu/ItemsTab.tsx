"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2, Package, Search } from "lucide-react";
import EmptyState from "./EmptyState";
import ItemFormDialog from "./ItemFormDialog";
import { deleteListing } from "@/actions/delete-listing";
import { toggleListingAvailability } from "@/actions/toggle-listing-availability";
import { useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";

interface Section {
  id: string;
  name: string;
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
  availability: boolean | null;
  preparation_time: string | null;
}

interface ItemsTabProps {
  sections: Section[];
  listings: Listing[];
  missingFormIds?: string[];
}

function AvailabilityToggle({
  listingId,
  initialAvailability,
}: {
  listingId: string;
  initialAvailability: boolean;
}) {
  const [available, setAvailable] = useState(initialAvailability);
  const [isPending, startTransition] = useTransition();

  const toggle = () => {
    const next = !available;
    setAvailable(next);
    startTransition(async () => {
      const result = await toggleListingAvailability(listingId, next);
      if (result.error) setAvailable(!next);
    });
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={available}
      onClick={toggle}
      disabled={isPending}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
        available ? "bg-primary" : "bg-slate-200"
      }`}
    >
      <span
        className={`pointer-events-none block h-5 w-5 rounded-full bg-white shadow-lg transition-transform ${
          available ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export default function ItemsTab({ sections, listings, missingFormIds = [] }: ItemsTabProps) {
  const [deletingListing, setDeletingListing] = useState<Listing | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [filterSection, setFilterSection] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const handleDelete = async () => {
    if (!deletingListing) return;

    setIsDeleting(true);
    try {
      const result = await deleteListing(deletingListing.id);
      if (result.error) {
        alert(result.error);
      }
      setDeletingListing(null);
    } catch (error) {
      alert("Failed to delete item");
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter listings
  const filteredListings = listings.filter((listing) => {
    const matchesSection =
      filterSection === "all" || listing.business_section_id === filterSection;
    const matchesSearch = listing.title
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    return matchesSection && matchesSearch;
  });

  if (listings.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No items yet"
        description="Add your first menu item to start selling. Items can be products or services."
        action={
          sections.length > 0 ? (
            <ItemFormDialog>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Item
              </Button>
            </ItemFormDialog>
          ) : (
            <p className="text-sm text-slate-500">
              Create a section first to add items.
            </p>
          )
        }
      />
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-semibold">Menu Items</h2>
          <p className="text-sm text-slate-600">
            Manage all your products and services
          </p>
        </div>
        <ItemFormDialog>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Add Item
          </Button>
        </ItemFormDialog>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <div className="flex-1 max-w-sm relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={filterSection} onValueChange={setFilterSection}>
          <SelectTrigger className="w-50">
            <SelectValue placeholder="Filter by section" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sections</SelectItem>
            {sections.map((section) => (
              <SelectItem key={section.id} value={section.id}>
                {section.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16"></TableHead>
              <TableHead>Item Name</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>Visibility</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredListings.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-8 text-slate-500"
                >
                  No items found
                </TableCell>
              </TableRow>
            ) : (
              filteredListings.map((listing) => {
                const section = sections.find(
                  (s) => s.id === listing.business_section_id,
                );

                return (
                  <TableRow key={listing.id}>
                    <TableCell>
                      {listing.image_url ? (
                        <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-slate-100">
                          <Image
                            src={listing.image_url}
                            alt={listing.title}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center">
                          <Package className="h-6 w-6 text-slate-400" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{listing.title}</p>
                        {listing.description && (
                          <p className="text-sm text-slate-600 truncate max-w-xs">
                            {listing.description}
                          </p>
                        )}
                        {missingFormIds.includes(listing.id) ? (
                          <Link
                            href="/dashboard/forms"
                            className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800"
                          >
                            <AlertTriangle className="w-3 h-3" />
                            Hidden — needs a request form
                          </Link>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{section?.name || "—"}</span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          listing.type === "product" ? "default" : "secondary"
                        }
                      >
                        {listing.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {listing.pricing_type === "quote" ? (
                        <span className="text-slate-500">Quote dependent</span>
                      ) : listing.pricing_type === "rate" && listing.rate_unit ? (
                        `R${parseFloat(listing.price).toFixed(2)} ${listing.rate_unit}`
                      ) : (
                        `R${parseFloat(listing.price).toFixed(2)}`
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <AvailabilityToggle
                          listingId={listing.id}
                          initialAvailability={listing.availability ?? true}
                        />
                        <span className="text-xs text-slate-500">
                          {listing.availability ?? true ? "Visible" : "Hidden"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <ItemFormDialog listing={listing}>
                          <Button variant="outline" size="sm">
                            <Edit className="h-4 w-4" />
                          </Button>
                        </ItemFormDialog>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeletingListing(listing)}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deletingListing}
        onOpenChange={(open) => !open && setDeletingListing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deletingListing?.title}"? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingListing(null)}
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
