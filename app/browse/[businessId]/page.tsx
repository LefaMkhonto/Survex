import { notFound } from "next/navigation";
import Link from "next/link";
import { cookies } from "next/headers";
import { Store, MapPin, Truck, PackageCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import StartServiceConversationButton from "@/components/browse/StartServiceConversationButton";
import AddToCartButton from "@/components/browse/AddToCartButton";
import BusinessPageNav, {
  type NavSection,
} from "@/components/browse/BusinessPageNav";
import { Button } from "@/components/ui/button";
import MarketingNav from "@/components/common/MarketingNav";
import Footer from "@/components/common/Footer";

type ListingCard = {
  id: string;
  title: string;
  description: string | null;
  business_section_id: string | null;
  image_urls: string[];
  price_label: string;
  base_price?: string | null;
  customisation_groups?: unknown[];
};

type SectionRow = {
  id: string;
  name: string;
  type: string;
  display_order: number;
};

type BusinessData = {
  id: string;
  name: string;
  description: string | null;
  category: string[];
  categoryLabels?: string[];
  city: string | null;
  suburb: string | null;
  province: string | null;
  delivery: boolean | null;
  delivery_fee: string | null;
  conditional_delivery: boolean | null;
  delivery_price_threshold: string | null;
  delivery_discount_percentage: string | null;
};

type BusinessProfileResponse = {
  business: BusinessData;
  sections: SectionRow[];
  serviceListings: ListingCard[];
  productListings: ListingCard[];
  logoUrl: string;
  bannerUrl: string;
};

type Params = {
  params: Promise<{ businessId: string }>;
};

// ── Listing card ─────────────────────────────────────────────────────────────

function ListingCardUI({
  item,
  businessId,
  type,
  isAuthenticated,
  storefrontPath,
}: {
  item: ListingCard;
  businessId: string;
  type: "service" | "product";
  isAuthenticated: boolean;
  storefrontPath: string;
}) {
  return (
    <article className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-slate-300 hover:shadow-md transition-all duration-200">
      {item.image_urls?.[0] ? (
        <div className="overflow-hidden bg-slate-100 h-44">
          <img
            src={item.image_urls[0]}
            alt={item.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      ) : (
        <div className="h-44 bg-gradient-to-br from-slate-100 to-slate-50 flex items-center justify-center">
          <Store className="w-8 h-8 text-slate-300" />
        </div>
      )}

      <div className="p-4 space-y-3">
        <div>
          <h3 className="font-semibold text-slate-900 leading-snug">{item.title}</h3>
          {item.description && (
            <p className="text-sm text-slate-500 mt-1 line-clamp-2 leading-relaxed">
              {item.description}
            </p>
          )}
        </div>

        <p className="text-sm font-semibold text-primary">{item.price_label}</p>

        <div className="space-y-2">
          {type === "service" ? (
            <StartServiceConversationButton
              listingId={item.id}
              sectionId={item.business_section_id || undefined}
              isAuthenticated={isAuthenticated}
              storefrontPath={storefrontPath}
            />
          ) : (
            <AddToCartButton
              listingId={item.id}
              listingTitle={item.title}
              imageUrl={item.image_urls?.[0]}
              basePrice={item.base_price ?? undefined}
              customisationGroups={
                (item.customisation_groups as Parameters<
                  typeof AddToCartButton
                >[0]["customisationGroups"]) ?? []
              }
              isAuthenticated={isAuthenticated}
              storefrontPath={storefrontPath}
            />
          )}
          <Button variant="outline" asChild className="w-full rounded-xl">
            <Link href={`/browse/${businessId}/listing/${item.id}`}>
              View Details
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

// ── Delivery badge ────────────────────────────────────────────────────────────

function DeliveryInfo({ business }: { business: BusinessData }) {
  if (!business.delivery) {
    return (
      <div className="flex items-center gap-1.5 text-sm text-slate-400">
        <PackageCheck className="w-3.5 h-3.5 shrink-0" />
        <span>Collection only</span>
      </div>
    );
  }

  const fee = Number(business.delivery_fee || 0);
  const threshold = Number(business.delivery_price_threshold || 0);
  const discount = Number(business.delivery_discount_percentage || 0);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5 text-sm text-slate-700">
        <Truck className="w-3.5 h-3.5 text-primary shrink-0" />
        <span>
          Delivery available — <span className="font-medium">R{fee.toFixed(2)}</span>
        </span>
      </div>
      {business.conditional_delivery && threshold > 0 && (
        <p className="text-xs text-slate-500 pl-5">
          {discount > 0
            ? `${discount}% off delivery on orders over R${threshold.toFixed(2)}`
            : `Free delivery on orders over R${threshold.toFixed(2)}`}
        </p>
      )}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default async function BusinessProfilePage({ params }: Params) {
  const { businessId } = await params;
  const storefrontPath = `/browse/${businessId}`;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const isAuthenticated = Boolean(user);

  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/browse/${businessId}`, {
    headers: { Cookie: cookieHeader },
    cache: "no-store",
  });

  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Failed to fetch business details");

  const { business, sections, serviceListings, productListings, logoUrl, bannerUrl } =
    (await response.json()) as BusinessProfileResponse;

  // ── Build content groups by section ──────────────────────────────────────
  const sectionIds = new Set(sections.map((s) => s.id));

  type ContentGroup = {
    anchorId: string;
    label: string;
    listings: ListingCard[];
    listingTypes: Map<string, "service" | "product">;
  };

  const allListings = [
    ...serviceListings.map((l) => ({ listing: l, type: "service" as const })),
    ...productListings.map((l) => ({ listing: l, type: "product" as const })),
  ];

  const contentGroups: ContentGroup[] = [];

  for (const section of sections) {
    const inSection = allListings.filter(
      ({ listing }) => listing.business_section_id === section.id,
    );
    if (inSection.length === 0) continue;

    contentGroups.push({
      anchorId: `section-${section.id}`,
      label: section.name,
      listings: inSection.map(({ listing }) => listing),
      listingTypes: new Map(inSection.map(({ listing, type }) => [listing.id, type])),
    });
  }

  const ungroupedServices = serviceListings.filter(
    (l) => !l.business_section_id || !sectionIds.has(l.business_section_id),
  );
  if (ungroupedServices.length > 0) {
    contentGroups.push({
      anchorId: "section-services",
      label: "Services",
      listings: ungroupedServices,
      listingTypes: new Map(ungroupedServices.map((l) => [l.id, "service"])),
    });
  }

  const ungroupedProducts = productListings.filter(
    (l) => !l.business_section_id || !sectionIds.has(l.business_section_id),
  );
  if (ungroupedProducts.length > 0) {
    contentGroups.push({
      anchorId: "section-products",
      label: "Products",
      listings: ungroupedProducts,
      listingTypes: new Map(ungroupedProducts.map((l) => [l.id, "product"])),
    });
  }

  const navSections: NavSection[] = contentGroups.map((g) => ({
    id: g.anchorId,
    label: g.label,
  }));

  const categories: string[] = Array.isArray(business.categoryLabels) && business.categoryLabels.length > 0
    ? business.categoryLabels
    : Array.isArray(business.category) ? business.category : [];
  const locationParts = [business.suburb, business.city, business.province].filter(Boolean);

  return (
    <>
      <MarketingNav />

      {/* ── Banner ── */}
      <div className="w-full h-48 sm:h-60 lg:h-72 bg-gradient-to-br from-slate-700 to-slate-900 overflow-hidden">
        {bannerUrl ? (
          <img
            src={bannerUrl}
            alt={`${business.name} banner`}
            className="w-full h-full object-cover"
          />
        ) : null}
      </div>

      {/* ── Business identity — fully below the banner ── */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
          <div className="flex items-start gap-4">
            {/* Logo */}
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden shrink-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={`${business.name} logo`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-primary/10 flex items-center justify-center">
                  <span className="text-primary font-bold text-xl sm:text-2xl">
                    {business.name.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
            </div>

            {/* Name, meta, delivery */}
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight leading-tight">
                  {business.name}
                </h1>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5">
                  {/* Category chips */}
                  {categories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((cat) => (
                        <span
                          key={cat}
                          className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 capitalize"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Location */}
                  {locationParts.length > 0 && (
                    <div className="flex items-center gap-1 text-sm text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{locationParts.join(", ")}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Delivery */}
              <DeliveryInfo business={business} />
            </div>
          </div>

          {/* Description */}
          {business.description && (
            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              {business.description}
            </p>
          )}
        </div>
      </div>

      {/* ── Sticky category nav ── */}
      <BusinessPageNav sections={navSections} />

      {/* ── Content sections ── */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-12">
        {contentGroups.length === 0 ? (
          <div className="py-20 text-center">
            <Store className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No listings available yet.</p>
          </div>
        ) : (
          contentGroups.map((group) => (
            <section key={group.anchorId} id={group.anchorId} className="scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <h2 className="text-xl font-bold text-slate-900">{group.label}</h2>
                <span className="text-sm text-slate-400 font-medium">
                  {group.listings.length}{" "}
                  {group.listings.length === 1 ? "listing" : "listings"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {group.listings.map((item) => (
                  <ListingCardUI
                    key={item.id}
                    item={item}
                    businessId={business.id}
                    type={group.listingTypes.get(item.id) ?? "product"}
                    isAuthenticated={isAuthenticated}
                    storefrontPath={storefrontPath}
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </main>
      <Footer />
    </>
  );
}
