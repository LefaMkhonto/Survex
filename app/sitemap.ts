import type { MetadataRoute } from "next";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import {
  businessIsLiveCondition,
  getVisibleListings,
} from "@/src/lib/store-visibility";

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

  const liveBusinesses = await db
    .select({
      id: businesses.id,
      updatedAt: businesses.updated_at,
    })
    .from(businesses)
    .where(businessIsLiveCondition(businesses.id));

  const businessRoutes: MetadataRoute.Sitemap = liveBusinesses.map((b) => ({
    url: `${BASE_URL}/browse/${b.id}`,
    lastModified: b.updatedAt ? new Date(b.updatedAt) : undefined,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const visibleListings = await getVisibleListings();

  // A visible listing implies a live business, but filter explicitly anyway.
  const liveBusinessIds = new Set(liveBusinesses.map((b) => b.id));
  const listingRoutes: MetadataRoute.Sitemap = visibleListings
    .filter((l) => liveBusinessIds.has(l.business_id))
    .map((l) => ({
      url: `${BASE_URL}/browse/${l.business_id}/listing/${l.id}`,
      changeFrequency: "weekly",
      priority: 0.6,
    }));

  return [...staticRoutes, ...businessRoutes, ...listingRoutes];
}
