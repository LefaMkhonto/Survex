import { NextResponse } from "next/server";
import { and, avg, count, eq, or } from "drizzle-orm";
import { db } from "@/src/db";
import {
  businesses,
  listing,
  business_sections,
  service_forms,
  reviews,
  quotes,
  service_conversations,
  orders,
  order_items,
} from "@/src/db/schema";
import { createClient } from "@/lib/supabase/server";
import { getSignedUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";
import { isListingVisible } from "@/src/lib/store-visibility";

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

  if (primaryValue !== null && primaryValue > 0) {
    return primaryValue;
  }

  if (secondaryValue !== null && secondaryValue > 0) {
    return secondaryValue;
  }

  if (primaryValue !== null) {
    return primaryValue;
  }

  if (secondaryValue !== null) {
    return secondaryValue;
  }

  return 0;
};

const resolvePriceLabel = ({
  listingType,
  isService,
  pricingType,
  rateAmount,
  fallbackPrice,
  rateUnit,
  priceFrom,
  basePrice,
}: {
  listingType: string;
  isService: boolean;
  pricingType: string;
  rateAmount: string | number | null;
  fallbackPrice: string | number | null;
  rateUnit: string | null;
  priceFrom: string | number | null;
  basePrice: string | number | null;
}) => {
  if (!isService) {
    return `R${choosePreferredPrice(fallbackPrice, basePrice).toFixed(2)}`;
  }

  if (pricingType === "rate") {
    return `${choosePreferredPrice(rateAmount, fallbackPrice).toFixed(2)} ${rateUnit || ""}`.trim();
  }

  if (pricingType === "from") {
    return `From R${choosePreferredPrice(priceFrom, fallbackPrice).toFixed(2)}`;
  }

  if (pricingType === "quote") {
    return "Get a Quote";
  }

  if (listingType === "service") {
    return "Get a Quote";
  }

  return `R${choosePreferredPrice(fallbackPrice, basePrice).toFixed(2)}`;
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ businessId: string; listingId: string }> },
) {
  try {
    const { businessId, listingId } = await params;

    const listingItem = await db.query.listing.findFirst({
      where: eq(listing.id, listingId),
    });

    if (!listingItem || listingItem.business_id !== businessId) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, businessId),
    });

    if (!business) {
      return NextResponse.json(
        { error: "Business not found" },
        { status: 404 },
      );
    }

    const section = listingItem.business_section_id
      ? await db.query.business_sections.findFirst({
          where: eq(business_sections.id, listingItem.business_section_id),
        })
      : null;

    const listingType = (listingItem.type || "").toLowerCase();
    const sectionType = section ? (section.type || "").toLowerCase() : "";
    const isService = listingType === "service" || sectionType === "service";

    const imagesArray = Array.isArray(listingItem.images) ? listingItem.images : [];
    const listingImages = (
      imagesArray.length > 0
        ? imagesArray
        : listingItem.image_url
          ? [listingItem.image_url]
          : []
    ).filter((value): value is string => Boolean(value));

    const signedImages = await Promise.all(
      listingImages.map(async (imagePath) => {
        try {
          return await getSignedUrlForBucketFile({
            bucket: STORAGE_BUCKETS.listingImages,
            filePathOrUrl: imagePath,
          });
        } catch {
          return "";
        }
      }),
    );

    // Aggregate reviews for this listing
    let avgRating: number | null = null;
    let reviewCount = 0;

    if (isService) {
      const [row] = await db
        .select({ avgRating: avg(reviews.rating), reviewCount: count(reviews.id) })
        .from(reviews)
        .innerJoin(quotes, eq(reviews.transaction_id, quotes.id))
        .innerJoin(
          service_conversations,
          and(
            eq(service_conversations.id, quotes.conversation_id),
            eq(service_conversations.listing_id, listingId),
          ),
        )
        .where(eq(reviews.transaction_type, "service"));
      avgRating = row?.avgRating ? Number(row.avgRating) : null;
      reviewCount = Number(row?.reviewCount ?? 0);
    } else {
      const [row] = await db
        .select({ avgRating: avg(reviews.rating), reviewCount: count(reviews.id) })
        .from(reviews)
        .innerJoin(orders, eq(reviews.transaction_id, orders.id))
        .innerJoin(
          order_items,
          and(
            eq(order_items.order_id, orders.id),
            eq(order_items.listing_id, listingId),
          ),
        )
        .where(eq(reviews.transaction_type, "product"));
      avgRating = row?.avgRating ? Number(row.avgRating) : null;
      reviewCount = Number(row?.reviewCount ?? 0);
    }

    const activeServiceForm = isService
      ? await db.query.service_forms.findFirst({
          where: and(
            eq(service_forms.business_id, business.id),
            eq(service_forms.is_active, true),
            listingItem.business_section_id
              ? or(
                  eq(service_forms.section_id, listingItem.business_section_id),
                  eq(service_forms.listing_id, listingItem.id),
                )
              : eq(service_forms.listing_id, listingItem.id),
          ),
        })
      : null;

    // Customers may only see listings they can actually act on: available,
    // and (for services) with an active request form. A visible listing also
    // means the store is live. The owner can always preview their own listing.
    // Rule lives in src/lib/store-visibility.ts so browse, sitemap and this
    // page can't disagree.
    const isVisible = await isListingVisible(listingItem.id);

    if (!isVisible) {
      let isOwner = false;
      if (business.profiles_id) {
        const supabase = await createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        isOwner = Boolean(user && user.id === business.profiles_id);
      }
      if (!isOwner) {
        return NextResponse.json(
          { error: "Listing not found" },
          { status: 404 },
        );
      }
    }

    return NextResponse.json({
      business,
      section,
      listing: {
        ...listingItem,
        image_urls: signedImages.filter(Boolean),
        is_service: isService,
        can_start_service_flow: Boolean(activeServiceForm),
        avg_rating: avgRating,
        review_count: reviewCount,
        price_label: resolvePriceLabel({
          listingType,
          isService,
          pricingType: (listingItem.pricing_type || "").toLowerCase(),
          rateAmount: listingItem.rate_amount,
          fallbackPrice: listingItem.price,
          rateUnit: listingItem.rate_unit,
          priceFrom: listingItem.price_from,
          basePrice: listingItem.base_price,
        }),
      },
    });
  } catch (error) {
    console.error("Error fetching browse listing details:", error);
    return NextResponse.json(
      { error: "Failed to fetch listing details" },
      { status: 500 },
    );
  }
}
