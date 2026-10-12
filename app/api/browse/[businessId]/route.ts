import { NextResponse } from "next/server";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { db } from "@/src/db";
import {
  businesses,
  business_sections,
  categories,
  listing,
  service_forms,
} from "@/src/db/schema";
import { createClient } from "@/lib/supabase/server";
import { isBusinessLive } from "@/src/lib/store-visibility";
import { getSignedUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";

type ListingRow = typeof listing.$inferSelect;

const toNumberOrNull = (value: string | number | null | undefined) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const choosePreferredPrice = (
  primary: string | number | null | undefined,
  secondary: string | number | null | undefined,
) => {
  const primaryValue = toNumberOrNull(primary);
  const secondaryValue = toNumberOrNull(secondary);

  if (primaryValue !== null && primaryValue > 0) return primaryValue;
  if (secondaryValue !== null && secondaryValue > 0) return secondaryValue;
  if (primaryValue !== null) return primaryValue;
  if (secondaryValue !== null) return secondaryValue;
  return 0;
};

const resolvePriceLabel = (
  item: ListingRow,
  sectionTypeById: Map<string, string>,
) => {
  const listingType = (item.type || "").toLowerCase();
  const sectionType = item.business_section_id
    ? sectionTypeById.get(item.business_section_id)
    : "";
  const isService = listingType === "service" || sectionType === "service";

  if (!isService) {
    const productPrice = choosePreferredPrice(item.price, item.base_price);
    return `R${productPrice.toFixed(2)}`;
  }

  if (item.pricing_type === "rate") {
    return `${choosePreferredPrice(item.rate_amount, item.price).toFixed(2)} ${item.rate_unit || ""}`.trim();
  }

  if (item.pricing_type === "quote") return "Get a Quote";

  return `From R${choosePreferredPrice(item.price_from, item.price).toFixed(2)}`;
};

const getListingImageReferences = (item: ListingRow) =>
  [
    ...(Array.isArray(item.images) ? item.images : []),
    ...(item.image_url ? [item.image_url] : []),
  ].filter((value): value is string => Boolean(value));

const resolveSignedListingImages = async (item: ListingRow) => {
  const imageReferences = getListingImageReferences(item);
  if (imageReferences.length === 0) return [] as string[];

  const signedImages = await Promise.all(
    imageReferences.map(async (ref) => {
      try {
        return await getSignedUrlForBucketFile({
          bucket: STORAGE_BUCKETS.listingImages,
          filePathOrUrl: ref,
        });
      } catch {
        return "";
      }
    }),
  );
  return signedImages.filter(Boolean);
};

const resolveBusinessImageUrl = async (
  raw: string | null | undefined,
): Promise<string> => {
  if (!raw) return "";
  try {
    return await getSignedUrlForBucketFile({
      bucket: STORAGE_BUCKETS.businessImages,
      filePathOrUrl: raw,
    });
  } catch {
    return "";
  }
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ businessId: string }> },
) {
  try {
    const { businessId } = await params;

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, businessId),
    });

    if (!business) {
      return NextResponse.json(
        { error: "Business not found" },
        { status: 404 },
      );
    }

    // Stores with nothing customers can buy are only visible to their owner.
    const isLive = await isBusinessLive(business.id);
    let isOwner = false;
    if (business.profiles_id) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isOwner = Boolean(user && user.id === business.profiles_id);
    }

    if (!isLive && !isOwner) {
      return NextResponse.json(
        { error: "Store not available" },
        { status: 404 },
      );
    }

    const sections = await db.query.business_sections.findMany({
      where: eq(business_sections.business_id, business.id),
      orderBy: [asc(business_sections.display_order)],
    });

    const allListings = await db.query.listing.findMany({
      where: and(
        eq(listing.business_id, business.id),
        or(eq(listing.availability, true), isNull(listing.availability)),
      ),
      orderBy: [asc(listing.display_order)],
    });

    const activeServiceForms = await db.query.service_forms.findMany({
      where: and(
        eq(service_forms.business_id, business.id),
        eq(service_forms.is_active, true),
      ),
    });

    const activeServiceSectionIds = new Set(
      activeServiceForms
        .map((form) => form.section_id)
        .filter((id): id is string => Boolean(id)),
    );

    const activeServiceListingIds = new Set(
      activeServiceForms
        .map((form) => form.listing_id)
        .filter((id): id is string => Boolean(id)),
    );

    const sectionTypeById = new Map(
      sections.map((s) => [s.id, (s.type || "").toLowerCase()]),
    );

    const serviceListings = allListings.filter((item) => {
      const listingType = (item.type || "").toLowerCase();
      const sectionType = item.business_section_id
        ? sectionTypeById.get(item.business_section_id)
        : "";
      const isService = listingType === "service" || sectionType === "service";
      if (!isService) return false;
      const hasSectionForm =
        Boolean(item.business_section_id) &&
        activeServiceSectionIds.has(item.business_section_id as string);
      const hasListingForm = activeServiceListingIds.has(item.id);
      return hasSectionForm || hasListingForm;
    });

    const productListings = allListings.filter((item) => {
      const listingType = (item.type || "").toLowerCase();
      const sectionType = item.business_section_id
        ? sectionTypeById.get(item.business_section_id)
        : "";
      return listingType === "product" || sectionType === "product";
    });

    const signedImagesByListingId = new Map<string, string[]>(
      await Promise.all(
        allListings.map(async (item): Promise<[string, string[]]> => [
          item.id,
          await resolveSignedListingImages(item),
        ]),
      ),
    );

    const mapListingForDisplay = (item: ListingRow) => ({
      ...item,
      image_urls: signedImagesByListingId.get(item.id) || [],
      price_label: resolvePriceLabel(item, sectionTypeById),
    });

    // Resolve category labels
    const categoryValues = Array.isArray(business.category) ? business.category : [];
    const categoryRows = categoryValues.length > 0
      ? await db.query.categories.findMany({
          columns: { value: true, label: true },
        })
      : [];
    const categoryLabelMap = new Map(categoryRows.map((r) => [r.value, r.label]));
    const categoryLabels = categoryValues.map(
      (v) => categoryLabelMap.get(v) ?? v,
    );

    // Resolve business brand images in parallel
    const [logoUrl, bannerUrl] = await Promise.all([
      resolveBusinessImageUrl(business.logo_url),
      resolveBusinessImageUrl(business.header_image),
    ]);

    return NextResponse.json({
      business: { ...business, categoryLabels },
      isLive,
      isOwner,
      sections,
      serviceListings: serviceListings.map(mapListingForDisplay),
      productListings: productListings.map(mapListingForDisplay),
      logoUrl,
      bannerUrl,
    });
  } catch (error) {
    console.error("Error fetching browse business data:", error);
    return NextResponse.json(
      { error: "Failed to fetch business details" },
      { status: 500 },
    );
  }
}
