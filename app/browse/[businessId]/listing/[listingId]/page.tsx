import { notFound } from "next/navigation";
import type { Metadata } from "next";
import StartServiceConversationButton from "@/components/browse/StartServiceConversationButton";
import AddToCartButton from "@/components/browse/AddToCartButton";
import { trackListingView } from "@/actions/track-listing-view";
import { cookies } from "next/headers";
import MarketingNav from "@/components/common/MarketingNav";
import Footer from "@/components/common/Footer";
import ImageCarousel from "@/components/browse/ImageCarousel";
import JsonLd from "@/components/common/JsonLd";
import { Star } from "lucide-react";
import { db } from "@/src/db";
import { businesses, listing } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { isListingVisible } from "@/src/lib/store-visibility";
import { getPublicUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";

type ListingDetailResponse = {
  business: {
    name: string;
  };
  section: {
    name: string;
  } | null;
  listing: {
    id: string;
    title: string;
    description: string | null;
    business_section_id: string | null;
    preparation_time: string | null;
    availability: boolean | null;
    pricing_type: string | null;
    base_price: string | number | null;
    price: string | number | null;
    customisation_groups: unknown;
    is_service: boolean;
    can_start_service_flow: boolean;
    image_urls: string[];
    price_label: string;
    avg_rating: number | null;
    review_count: number;
  };
};

type Params = {
  params: Promise<{ businessId: string; listingId: string }>;
};

const resolvePreferredPriceValue = (
  primary: string | number | null,
  secondary: string | number | null,
) => {
  const primaryValue = Number(primary);
  const secondaryValue = Number(secondary);

  if (Number.isFinite(primaryValue) && primaryValue > 0) {
    return primaryValue;
  }

  if (Number.isFinite(secondaryValue) && secondaryValue > 0) {
    return secondaryValue;
  }

  if (Number.isFinite(primaryValue)) {
    return primaryValue;
  }

  if (Number.isFinite(secondaryValue)) {
    return secondaryValue;
  }

  return 0;
};

const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  try {
    const { businessId, listingId } = await params;

    const listingItem = await db.query.listing.findFirst({
      where: eq(listing.id, listingId),
    });

    if (!listingItem || listingItem.business_id !== businessId) {
      return { title: "Listing not found" };
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, businessId),
    });

    if (!business) {
      return { title: "Listing not found" };
    }

    // Hidden listings (switched off, or store not live) must not be indexed
    // or leak their details; the page itself 404s for customers.
    if (!(await isListingVisible(listingItem.id))) {
      return { title: "Listing not found", robots: { index: false, follow: false } };
    }

    const title = `${listingItem.title} — ${business.name}`;
    const description = listingItem.description
      ? truncate(listingItem.description, 160)
      : `${listingItem.title} from ${business.name} on Survex — escrow-protected payments.`;

    const imagesArray = Array.isArray(listingItem.images) ? listingItem.images : [];
    const imageRef = imagesArray[0] || listingItem.image_url;
    const ogImage = imageRef
      ? getPublicUrlForBucketFile({
          bucket: STORAGE_BUCKETS.listingImages,
          filePathOrUrl: imageRef,
        })
      : "";

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        images: ogImage ? [ogImage] : undefined,
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: ogImage ? [ogImage] : undefined,
      },
    };
  } catch {
    return { title: "Browse listing" };
  }
}

export default async function ListingDetailPage({ params }: Params) {
  const { businessId, listingId } = await params;

  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(
    `${baseUrl}/api/browse/${businessId}/listing/${listingId}`,
    {
      headers: {
        Cookie: cookieHeader,
      },
      cache: "no-store",
    },
  );

  if (response.status === 404) {
    notFound();
  }

  if (!response.ok) {
    throw new Error("Failed to fetch listing details");
  }

  const {
    business,
    section,
    listing: listingItem,
  } = (await response.json()) as ListingDetailResponse;

  // Track the view (fire and forget, don't block page render)
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  trackListingView({
    listingId: listingId,
    businessId: businessId,
    impressionType: "view",
  });

  const isService = Boolean(listingItem.is_service);
  const canStartServiceFlow = Boolean(listingItem.can_start_service_flow);
  const imageUrls = Array.isArray(listingItem.image_urls)
    ? listingItem.image_urls
    : [];

  const rawListingRow = await db.query.listing.findFirst({
    where: eq(listing.id, listingId),
    columns: { images: true, image_url: true },
  });
  const rawImageRefs = rawListingRow
    ? [
        ...new Set(
          [
            ...(Array.isArray(rawListingRow.images) ? rawListingRow.images : []),
            ...(rawListingRow.image_url ? [rawListingRow.image_url] : []),
          ].filter(Boolean),
        ),
      ]
    : [];
  const publicImageUrls = rawImageRefs.map((ref) =>
    getPublicUrlForBucketFile({ bucket: STORAGE_BUCKETS.listingImages, filePathOrUrl: ref }),
  );

  const preferredProductPrice = resolvePreferredPriceValue(
    listingItem.price,
    listingItem.base_price,
  );

  return (
    <div className="min-h-screen bg-white">
      <MarketingNav />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://survex.co.za/" },
            { "@type": "ListItem", position: 2, name: "Browse", item: "https://survex.co.za/browse" },
            {
              "@type": "ListItem",
              position: 3,
              name: business.name,
              item: `https://survex.co.za/browse/${businessId}`,
            },
            {
              "@type": "ListItem",
              position: 4,
              name: listingItem.title,
              item: `https://survex.co.za/browse/${businessId}/listing/${listingId}`,
            },
          ],
        }}
      />
      {!isService && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Product",
            name: listingItem.title,
            description: listingItem.description || undefined,
            image: publicImageUrls.length > 0 ? publicImageUrls : undefined,
            offers: {
              "@type": "Offer",
              priceCurrency: "ZAR",
              price: preferredProductPrice,
              availability: listingItem.availability
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
            },
            ...(listingItem.review_count > 0 && listingItem.avg_rating !== null
              ? {
                  aggregateRating: {
                    "@type": "AggregateRating",
                    ratingValue: listingItem.avg_rating,
                    reviewCount: listingItem.review_count,
                  },
                }
              : {}),
          }}
        />
      )}

      {/* Breadcrumb */}
      <div className="border-b border-slate-200 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center">
          <p className="text-xs text-slate-500">
            {business.name} {section && `› ${section.name}`}
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Image gallery — carousel on mobile, grid on desktop */}
        <ImageCarousel imageUrls={imageUrls} title={listingItem.title} />

        {/* Listing Details */}
        <div className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-6">
            <div>
              <h1 className="text-2xl font-bold mb-2">{listingItem.title}</h1>

              {/* Rating */}
              {listingItem.review_count > 0 && listingItem.avg_rating !== null && (
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= Math.round(listingItem.avg_rating!)
                            ? "text-amber-400 fill-amber-400"
                            : "text-slate-300"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm font-semibold text-slate-900">
                    {listingItem.avg_rating.toFixed(1)}
                  </span>
                  <span className="text-sm text-slate-500">
                    ({listingItem.review_count} {listingItem.review_count === 1 ? "review" : "reviews"})
                  </span>
                </div>
              )}

              {section && (
                <p className="text-sm text-slate-600 mb-4">
                  Category: <span className="font-medium">{section.name}</span>
                </p>
              )}
            </div>

            <div>
              <h2 className="text-lg font-semibold mb-2">About</h2>
              <p className="text-slate-700 whitespace-pre-wrap">
                {listingItem.description || "No description provided"}
              </p>
            </div>

            {listingItem.preparation_time && (
              <div>
                <h2 className="text-lg font-semibold mb-2">Preparation Time</h2>
                <p className="text-slate-700">{listingItem.preparation_time}</p>
              </div>
            )}

            {isService && listingItem.pricing_type === "quote" && (
              <div className="rounded-lg border border-dashed bg-slate-50 px-4 py-3 text-sm text-slate-600">
                Price on request — get a custom quote.
              </div>
            )}
          </div>

          {/* Pricing & Actions Sidebar */}
          <div className="md:col-span-1">
            <div className="sticky top-20 bg-slate-50 rounded-xl border border-slate-200 p-6 space-y-4">
              <div>
                <p className="text-sm text-slate-600 mb-1">
                  {isService ? "From" : "Price"}
                </p>
                <p className="text-3xl font-bold text-slate-900">
                  {listingItem.price_label}
                </p>
              </div>

              {listingItem.availability ? (
                isService ? (
                  canStartServiceFlow ? (
                    <StartServiceConversationButton
                      listingId={listingItem.id}
                      sectionId={listingItem.business_section_id || undefined}
                    />
                  ) : (
                    <div className="text-center py-2 px-4 bg-slate-200 rounded-lg text-slate-600 text-sm font-medium">
                      Service form unavailable
                    </div>
                  )
                ) : (
                  <AddToCartButton
                    listingId={listingItem.id}
                    listingTitle={listingItem.title}
                    imageUrl={imageUrls[0] || undefined}
                    basePrice={String(preferredProductPrice)}
                    customisationGroups={
                      Array.isArray(listingItem.customisation_groups)
                        ? (listingItem.customisation_groups as any)
                        : []
                    }
                  />
                )
              ) : (
                <div className="text-center py-2 px-4 bg-slate-200 rounded-lg text-slate-600 text-sm font-medium">
                  Not Currently Available
                </div>
              )}

              <div className="text-xs text-slate-500 text-center">
                Listed by <span className="font-medium">{business.name}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
