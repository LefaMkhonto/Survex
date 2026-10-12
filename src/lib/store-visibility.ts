import { sql, type SQL, type AnyColumn } from "drizzle-orm";
import { db } from "@/src/db";

/**
 * Store visibility — the single definition of "can a customer see this store".
 *
 * A business is LIVE when it has at least one listing a customer can actually
 * act on:
 *   - an available PRODUCT, or
 *   - an available SERVICE that has an active request form (service_forms row
 *     with is_active = true, linked by listing_id or by the listing's section).
 *
 * A service without an active form is not bookable, which is why the public
 * storefront (/api/browse/[businessId]) already drops it. This module mirrors
 * that route's rules exactly — keep them in sync:
 *   - type is compared case-insensitively, on the listing's own type OR its
 *     section's type (a listing in a "product" section counts as a product);
 *   - availability NULL counts as available;
 *   - forms must belong to the same business.
 *
 * Businesses that are not live are hidden from Browse, search and the sitemap,
 * and their storefront shows a "still being set up" page to everyone but the
 * owner.
 */

/** SQL predicate (no surrounding EXISTS) for "listing row `l` is visible". */
const VISIBLE_LISTING_PREDICATE = sql`
  coalesce(l.availability, true)
  and (
    lower(coalesce(l.type, '')) = 'product'
    or lower(coalesce(bs.type, '')) = 'product'
    or (
      (lower(coalesce(l.type, '')) = 'service' or lower(coalesce(bs.type, '')) = 'service')
      and exists (
        select 1 from service_forms sf
        where sf.business_id = l.business_id
          and sf.is_active = true
          and (
            sf.listing_id = l.id
            or (l.business_section_id is not null and sf.section_id = l.business_section_id)
          )
      )
    )
  )
`;

/**
 * Drizzle `where` condition: true when the business identified by
 * `businessIdColumn` (e.g. `businesses.id`) is live.
 */
export function businessIsLiveCondition(businessIdColumn: AnyColumn): SQL {
  return sql`exists (
    select 1 from listing l
    left join business_sections bs on bs.id = l.business_section_id
    where l.business_id = ${businessIdColumn}
      and ${VISIBLE_LISTING_PREDICATE}
  )`;
}

export type StoreReadiness = {
  /** Available products customers can see and buy. */
  liveProducts: number;
  /** Available services that have an active request form. */
  liveServices: number;
  /** Available services hidden because they have no active request form. */
  servicesMissingForm: { id: string; title: string }[];
  /** Listings switched off (availability = false), any type. */
  unavailableListings: number;
  /** Total listings of any kind, available or not. */
  totalListings: number;
  /** True when customers can find and buy from the store. */
  isLive: boolean;
};

/** Everything the seller-facing setup checklist needs about visibility. */
export async function getStoreReadiness(
  businessId: string,
): Promise<StoreReadiness> {
  const rows = (await db.execute(sql`
    select
      l.id,
      l.title,
      coalesce(l.availability, true) as available,
      (lower(coalesce(l.type, '')) = 'product' or lower(coalesce(bs.type, '')) = 'product') as is_product,
      (lower(coalesce(l.type, '')) = 'service' or lower(coalesce(bs.type, '')) = 'service') as is_service,
      (${VISIBLE_LISTING_PREDICATE}) as visible
    from listing l
    left join business_sections bs on bs.id = l.business_section_id
    where l.business_id = ${businessId}
  `)) as unknown as Array<{
    id: string;
    title: string;
    available: boolean;
    is_product: boolean;
    is_service: boolean;
    visible: boolean;
  }>;

  let liveProducts = 0;
  let liveServices = 0;
  let unavailableListings = 0;
  const servicesMissingForm: { id: string; title: string }[] = [];

  for (const row of rows) {
    if (!row.available) {
      unavailableListings += 1;
      continue;
    }
    if (row.is_product) {
      if (row.visible) liveProducts += 1;
    } else if (row.is_service) {
      if (row.visible) liveServices += 1;
      else servicesMissingForm.push({ id: row.id, title: row.title });
    }
  }

  return {
    liveProducts,
    liveServices,
    servicesMissingForm,
    unavailableListings,
    totalListings: rows.length,
    isLive: liveProducts + liveServices > 0,
  };
}

/** Cheap single-store check, for storefront / listing pages. */
export async function isBusinessLive(businessId: string): Promise<boolean> {
  const rows = (await db.execute(sql`
    select exists (
      select 1 from listing l
      left join business_sections bs on bs.id = l.business_section_id
      where l.business_id = ${businessId}
        and ${VISIBLE_LISTING_PREDICATE}
    ) as live
  `)) as unknown as Array<{ live: boolean }>;
  return Boolean(rows[0]?.live);
}

/** Every listing a customer can see, across all businesses (for the sitemap). */
export async function getVisibleListings(): Promise<
  { id: string; business_id: string }[]
> {
  return (await db.execute(sql`
    select l.id, l.business_id
    from listing l
    left join business_sections bs on bs.id = l.business_section_id
    where l.business_id is not null
      and ${VISIBLE_LISTING_PREDICATE}
  `)) as unknown as { id: string; business_id: string }[];
}

/** Whether one listing is visible to customers (listing detail page/API). */
export async function isListingVisible(listingId: string): Promise<boolean> {
  const rows = (await db.execute(sql`
    select exists (
      select 1 from listing l
      left join business_sections bs on bs.id = l.business_section_id
      where l.id = ${listingId}
        and ${VISIBLE_LISTING_PREDICATE}
    ) as visible
  `)) as unknown as Array<{ visible: boolean }>;
  return Boolean(rows[0]?.visible);
}
