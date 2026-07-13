import type { MetadataRoute } from "next";
import { db } from "@/src/db";
import { businesses, listing } from "@/src/db/schema";
import { eq } from "drizzle-orm";

const BASE_URL = "https://survex.co.za";

const GUIDE_SLUGS = [
  "buying-a-product",
  "delivering-a-service",
  "disputes-and-arbitration",
  "listing-a-product",
  "listing-a-service",
  "requesting-a-quote",
  "withdrawing-funds",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${BASE_URL}/browse`, changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE_URL}/guides`, changeFrequency: "monthly", priority: 0.5 },
    ...GUIDE_SLUGS.map((slug) => ({
      url: `${BASE_URL}/guides/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];

  const activeListings = await db
    .select({
      id: listing.id,
      businessId: listing.business_id,
    })
    .from(listing)
    .where(eq(listing.availability, true));

  const businessIdsWithActiveListings = new Set(
    activeListings.map((l) => l.businessId).filter((id): id is string => Boolean(id)),
  );

  const businessRows =
    businessIdsWithActiveListings.size > 0
      ? await db
          .select({
            id: businesses.id,
            updatedAt: businesses.updated_at,
          })
          .from(businesses)
      : [];

  const businessRoutes: MetadataRoute.Sitemap = businessRows
    .filter((b) => businessIdsWithActiveListings.has(b.id))
    .map((b) => ({
      url: `${BASE_URL}/browse/${b.id}`,
      lastModified: b.updatedAt ? new Date(b.updatedAt) : undefined,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

  const listingRoutes: MetadataRoute.Sitemap = activeListings
    .filter((l) => l.businessId)
    .map((l) => ({
      url: `${BASE_URL}/browse/${l.businessId}/listing/${l.id}`,
      changeFrequency: "weekly",
      priority: 0.6,
    }));

  return [...staticRoutes, ...businessRoutes, ...listingRoutes];
}
