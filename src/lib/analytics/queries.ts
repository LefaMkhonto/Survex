import { db } from "@/src/db";
import {
  listing_views,
  orders,
  quotes,
  service_milestones,
  service_milestone_allocations,
  escrow_transactions,
  cost_entries,
  cost_items,
  reviews,
  service_conversations,
  profiles,
} from "@/src/db/schema";
import {
  and,
  count,
  eq,
  gte,
  lte,
  sum,
  sql,
  countDistinct,
  avg,
  desc,
} from "drizzle-orm";
import {
  calculateConversionRate,
  calculateProfit,
  calculateResponseRate,
  parseNumeric,
} from "./calculations";

/**
 * Deduplicated milestone -> release-date mapping.
 *
 * `service_milestone_allocations` has no unique constraint on `milestone_id`
 * (schema allows more than one allocation row per milestone, e.g. a retried
 * release), so any query that joins allocations onto milestones to date/sum
 * revenue must pick exactly one allocation per milestone first — otherwise a
 * milestone with multiple allocation rows double-counts its revenue. We pick
 * the allocation with the most recent `released_at` per milestone.
 *
 * All CURRENT write paths set `released_at` when a milestone reaches
 * FUNDS_RELEASED, but there is no DB constraint guaranteeing it. Rather than
 * INNER JOIN-ing only on non-null `released_at` (which would silently drop
 * any legacy/partially-migrated milestone from every revenue figure and
 * trend on the dashboard — worse than an imprecise date), we include every
 * allocation row and fall back to `service_milestones.updated_at` when
 * `released_at` is null. This fallback is deliberately imperfect
 * (`updated_at` can shift for unrelated reasons) but a milestone still
 * showing up with an approximate date beats it vanishing from the seller's
 * numbers entirely. Callers downstream still filter on
 * `service_milestones.status = 'FUNDS_RELEASED'`, so rows for milestones
 * that were never released are excluded there, not here.
 */
function releaseDatesSubquery() {
  return db
    .selectDistinctOn([service_milestone_allocations.milestone_id], {
      milestone_id: service_milestone_allocations.milestone_id,
      released_at: sql<string>`coalesce(${service_milestone_allocations.released_at}, ${service_milestones.updated_at})`.as(
        "released_at",
      ),
    })
    .from(service_milestone_allocations)
    .innerJoin(
      service_milestones,
      eq(service_milestones.id, service_milestone_allocations.milestone_id),
    )
    .orderBy(
      service_milestone_allocations.milestone_id,
      sql`${service_milestone_allocations.released_at} desc nulls last`,
    )
    .as("release_dates");
}

/** Raw-SQL equivalent of releaseDatesSubquery(), for use inside sql`` CTEs. */
const RELEASE_DATES_CTE = sql`
  release_dates as (
    select distinct on (sma.milestone_id)
      sma.milestone_id,
      coalesce(sma.released_at, sm.updated_at) as released_at
    from service_milestone_allocations sma
    join service_milestones sm on sm.id = sma.milestone_id
    order by sma.milestone_id, sma.released_at desc nulls last
  )
`;

/**
 * Get date range based on period selection
 */
function getDateRange(
  period: "7days" | "30days" | "90days" | "custom" | "all",
  startDate?: Date,
  endDate?: Date,
): { from: Date; to: Date } {
  const to = endDate || new Date();
  let from: Date;

  switch (period) {
    case "7days":
      from = new Date(to);
      from.setDate(from.getDate() - 7);
      break;
    case "30days":
      from = new Date(to);
      from.setDate(from.getDate() - 30);
      break;
    case "90days":
      from = new Date(to);
      from.setDate(from.getDate() - 90);
      break;
    case "custom":
      if (!startDate) throw new Error("startDate required for custom period");
      from = startDate;
      break;
    case "all":
      from = new Date("2000-01-01"); // far past
      break;
    default:
      throw new Error(`Invalid period: ${period}`);
  }

  return { from, to };
}

/**
 * Get total views (all businesses)
 */
export async function getTotalViews(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<number> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const result = await db
    .select({ total: count() })
    .from(listing_views)
    .where(
      and(
        eq(listing_views.business_id, businessId),
        gte(listing_views.created_at, from.toISOString()),
        lte(listing_views.created_at, to.toISOString()),
      ),
    );

  return result[0]?.total || 0;
}

/**
 * Get views by listing
 */
export async function getViewsByListing(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ listingId: string; views: number }[]> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const results = await db
    .select({
      listingId: listing_views.listing_id,
      views: count(),
    })
    .from(listing_views)
    .where(
      and(
        eq(listing_views.business_id, businessId),
        gte(listing_views.created_at, from.toISOString()),
        lte(listing_views.created_at, to.toISOString()),
      ),
    )
    .groupBy(listing_views.listing_id);

  return results;
}

/**
 * Get total completed transactions (product + service)
 */
export async function getTotalTransactions(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ products: number; services: number; total: number }> {
  const { from, to } = getDateRange(period, startDate, endDate);

  // Product transactions (orders with status='funds_released')
  const productResult = await db
    .select({ total: count() })
    .from(orders)
    .where(
      and(
        eq(orders.business_id, businessId),
        eq(orders.status, "funds_released"),
        gte(orders.completed_at, from.toISOString()),
        lte(orders.completed_at, to.toISOString()),
      ),
    );

  // Service transactions: count distinct quotes that had at least one
  // FUNDS_RELEASED milestone in the period. Milestones use TradeSafe states,
  // so the completed status is 'FUNDS_RELEASED', not 'accepted'.
  // Date filter uses service_milestone_allocations.released_at (the moment
  // funds actually released) rather than service_milestones.updated_at,
  // which shifts whenever the milestone row is touched for any reason.
  const releaseDates = releaseDatesSubquery();
  const servicesResult = await db
    .select({ total: countDistinct(quotes.id) })
    .from(quotes)
    .innerJoin(
      service_conversations,
      eq(quotes.conversation_id, service_conversations.id),
    )
    .innerJoin(service_milestones, eq(quotes.id, service_milestones.quote_id))
    .innerJoin(releaseDates, eq(releaseDates.milestone_id, service_milestones.id))
    .where(
      and(
        eq(service_conversations.business_id, businessId),
        eq(service_milestones.status, "FUNDS_RELEASED"),
        gte(releaseDates.released_at, from.toISOString()),
        lte(releaseDates.released_at, to.toISOString()),
      ),
    );

  const products = productResult[0]?.total || 0;
  const services = servicesResult[0]?.total || 0;

  return { products, services, total: products + services };
}

/**
 * Get total revenue (completed transactions only)
 */
export async function getTotalRevenue(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ products: number; services: number; total: number }> {
  const { from, to } = getDateRange(period, startDate, endDate);

  // Product revenue
  const productResult = await db
    .select({ total: sum(orders.total_amount) })
    .from(orders)
    .where(
      and(
        eq(orders.business_id, businessId),
        eq(orders.status, "funds_released"),
        gte(orders.completed_at, from.toISOString()),
        lte(orders.completed_at, to.toISOString()),
      ),
    );

  // Service revenue: sum milestones with FUNDS_RELEASED (TradeSafe canonical
  // completed state). Date filter uses
  // service_milestone_allocations.released_at (set exactly when funds
  // release), not service_milestones.updated_at, which shifts whenever the
  // milestone row is touched for any reason.
  const releaseDatesForRevenue = releaseDatesSubquery();
  const serviceResult = await db
    .select({ total: sum(service_milestones.amount) })
    .from(service_milestones)
    .innerJoin(quotes, eq(service_milestones.quote_id, quotes.id))
    .innerJoin(
      service_conversations,
      eq(quotes.conversation_id, service_conversations.id),
    )
    .innerJoin(
      releaseDatesForRevenue,
      eq(releaseDatesForRevenue.milestone_id, service_milestones.id),
    )
    .where(
      and(
        eq(service_conversations.business_id, businessId),
        eq(service_milestones.status, "FUNDS_RELEASED"),
        gte(releaseDatesForRevenue.released_at, from.toISOString()),
        lte(releaseDatesForRevenue.released_at, to.toISOString()),
      ),
    );

  const products = parseNumeric(productResult[0]?.total);
  const services = parseNumeric(serviceResult[0]?.total);

  return { products, services, total: products + services };
}

/**
 * Get conversion rate
 */
export async function getConversionRate(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<number> {
  const views = await getTotalViews(businessId, period, startDate, endDate);
  const transactions = await getTotalTransactions(
    businessId,
    period,
    startDate,
    endDate,
  );
  return calculateConversionRate(transactions.total, views);
}

/**
 * Pro-rated per-calendar-month cost-of-sales for [from, to].
 *
 * cost_entries.entry_date is always stamped to the 1st of the month by the
 * client, so a plain [from, to] range filter is "all or nothing" per month:
 * if the 1st happens to land inside the window the WHOLE month's cost counts,
 * otherwise NONE of it does — even for a rolling 7/30/90-day KPI window that
 * only really overlaps part of that month. Instead we pull each calendar
 * month's total cost that overlaps the window at all, then pro-rate it by
 * the fraction of that month's days that actually fall inside [from, to] —
 * a month fully inside the window still contributes its full total, a month
 * only partially inside the window contributes a proportional slice.
 *
 * INVARIANT: for a given businessId + [from, to], summing the values of the
 * map this returns MUST equal getTotalCostOfSales(...) for that same range
 * (to within rounding of a cent). getTotalCostOfSales and getCostTrend both
 * derive their cost figures from THIS one function — never duplicate this
 * arithmetic elsewhere, or the KPI card and the trend chart can drift apart
 * again (as happened before this fix).
 *
 * Returns a Map keyed by "YYYY-MM" (matching `date_trunc('month', ...)`
 * truncated to 7 chars) to the pro-rated cost for that month.
 */
async function getProRatedMonthlyCosts(
  businessId: string,
  from: Date,
  to: Date,
): Promise<Map<string, number>> {
  const monthRows = await db.execute(sql`
    select date_trunc('month', ce.entry_date)::text as month,
           coalesce(sum(ce.total_cost), 0)::numeric as costs
    from cost_entries ce
    where ce.business_id = ${businessId}
      and ce.entry_date >= date_trunc('month', ${from.toISOString()}::timestamptz)
      and ce.entry_date <= ${to.toISOString()}::timestamptz
    group by 1
  `);

  const msPerDay = 24 * 60 * 60 * 1000;
  const result = new Map<string, number>();
  (
    monthRows as unknown as Array<{ month: string; costs: string | number }>
  ).forEach((row) => {
    const monthKey = row.month.slice(0, 7);
    const monthTotal = parseNumeric(row.costs);
    if (monthTotal === 0) {
      result.set(monthKey, 0);
      return;
    }
    const [year, monthNum] = monthKey.split("-").map(Number);
    const monthStart = new Date(Date.UTC(year, monthNum - 1, 1));
    const monthEnd = new Date(Date.UTC(year, monthNum, 1)); // exclusive
    const overlapStart = new Date(
      Math.max(monthStart.getTime(), from.getTime()),
    );
    const overlapEnd = new Date(Math.min(monthEnd.getTime(), to.getTime()));
    const overlapDays = Math.max(
      0,
      (overlapEnd.getTime() - overlapStart.getTime()) / msPerDay,
    );
    const daysInMonth = (monthEnd.getTime() - monthStart.getTime()) / msPerDay;
    result.set(monthKey, monthTotal * (overlapDays / daysInMonth));
  });

  return result;
}

/**
 * Get total cost of sales
 *
 * Sums the pro-rated per-month costs from getProRatedMonthlyCosts — see
 * that function's doc comment for why the pro-rating exists and the
 * invariant it must maintain against getCostTrend.
 */
export async function getTotalCostOfSales(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<number> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const monthlyCosts = await getProRatedMonthlyCosts(businessId, from, to);
  let total = 0;
  monthlyCosts.forEach((value) => {
    total += value;
  });

  return Math.round(total * 100) / 100;
}

/**
 * Get cost breakdown by item
 */
export async function getCostBreakdown(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<
  { itemId: string; itemName: string; totalCost: number; quantity: number }[]
> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const results = await db
    .select({
      itemId: cost_items.id,
      itemName: cost_items.name,
      totalCost: sum(cost_entries.total_cost),
      quantity: sum(cost_entries.quantity),
    })
    .from(cost_entries)
    .innerJoin(cost_items, eq(cost_entries.cost_item_id, cost_items.id))
    .where(
      and(
        eq(cost_entries.business_id, businessId),
        gte(cost_entries.entry_date, from.toISOString()),
        lte(cost_entries.entry_date, to.toISOString()),
      ),
    )
    .groupBy(cost_items.id, cost_items.name);

  return results.map((row) => ({
    itemId: row.itemId,
    itemName: row.itemName,
    totalCost: parseNumeric(row.totalCost),
    quantity: parseNumeric(row.quantity),
  }));
}

/**
 * Get profit (revenue - cost of sales)
 *
 * Costs come from getTotalCostOfSales, which pro-rates calendar-month cost
 * entries against the requested [from, to] window (see its doc comment) so
 * this comparison is apples-to-apples with the equally window-filtered
 * revenue figure — no extra work needed here.
 */
export async function getProfit(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ revenue: number; costs: number; profit: number }> {
  const revenue = await getTotalRevenue(businessId, period, startDate, endDate);
  const costs = await getTotalCostOfSales(
    businessId,
    period,
    startDate,
    endDate,
  );
  const profit = calculateProfit(revenue.total, costs);

  return {
    revenue: revenue.total,
    costs,
    profit,
  };
}

/**
 * Get response rate (conversations with at least one business reply)
 */
export async function getResponseRate(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ rate: number; responded: number; total: number }> {
  const { from, to } = getDateRange(period, startDate, endDate);

  // Total conversations
  const totalResult = await db
    .select({ total: count() })
    .from(service_conversations)
    .where(
      and(
        eq(service_conversations.business_id, businessId),
        gte(service_conversations.created_at, from.toISOString()),
        lte(service_conversations.created_at, to.toISOString()),
      ),
    );

  // Conversations with first_business_reply_at set
  const respondedResult = await db
    .select({ total: count() })
    .from(service_conversations)
    .where(
      and(
        eq(service_conversations.business_id, businessId),
        sql`${service_conversations.first_business_reply_at} IS NOT NULL`,
        gte(service_conversations.created_at, from.toISOString()),
        lte(service_conversations.created_at, to.toISOString()),
      ),
    );

  const total = totalResult[0]?.total || 0;
  const responded = respondedResult[0]?.total || 0;

  // Return the raw counts alongside the rate so callers can distinguish "no
  // enquiries at all" (total === 0) from "enquiries received, none answered"
  // (total > 0, rate === 0) — a single percentage collapses those two very
  // different situations into the same 0.
  return { rate: calculateResponseRate(responded, total), responded, total };
}

/**
 * Get average rating from reviews
 */
export async function getAverageRating(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ average: number; count: number }> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const result = await db
    .select({ average: avg(reviews.rating), count: count() })
    .from(reviews)
    .where(
      and(
        eq(reviews.business_id, businessId),
        gte(reviews.created_at, from.toISOString()),
        lte(reviews.created_at, to.toISOString()),
      ),
    );

  // avg(reviews.rating) from Postgres is already the mean of the ratings —
  // it must NOT be run back through calculateAverageRating(total, count),
  // which divides by count a second time. That double division is what
  // silently turned four 5-star reviews into an average of 1.25.
  const reviewCount = result[0]?.count || 0;
  const average = reviewCount === 0 ? 0 : parseNumeric(result[0]?.average);

  return { average, count: reviewCount };
}

/**
 * Get rating distribution (counts of 1-5 star reviews)
 */
export async function getRatingDistribution(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ [key: number]: number }> {
  const { from, to } = getDateRange(period, startDate, endDate);

  // Ratings allow 0.5 increments (e.g. 4.5), but the histogram UI only has
  // buckets for whole stars 1-5. Round each rating to the nearest whole star
  // (4.5 -> 5) and clamp into [1, 5] before grouping — otherwise fractional
  // ratings are grouped under a key (e.g. 4.5) the UI never reads and those
  // reviews silently vanish from the chart.
  const starBucket = sql<number>`least(5, greatest(1, round(${reviews.rating}::numeric)::int))`;

  const results = await db
    .select({ rating: starBucket, count: count() })
    .from(reviews)
    .where(
      and(
        eq(reviews.business_id, businessId),
        gte(reviews.created_at, from.toISOString()),
        lte(reviews.created_at, to.toISOString()),
      ),
    )
    .groupBy(starBucket);

  const distribution: { [key: number]: number } = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  results.forEach((row) => {
    const bucket = Number(row.rating) as 1 | 2 | 3 | 4 | 5;
    distribution[bucket] = (distribution[bucket] || 0) + row.count;
  });

  return distribution;
}

/**
 * Get recent reviews with reviewer name
 */
export async function getRecentReviews(
  businessId: string,
  limit: number = 10,
): Promise<
  {
    id: string;
    rating: number;
    comment: string;
    createdAt: string;
    transactionType: string;
    reviewerName: string;
  }[]
> {
  const results = await db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      createdAt: reviews.created_at,
      transactionType: reviews.transaction_type,
      reviewerName: profiles.name,
      reviewerSurname: profiles.surname,
    })
    .from(reviews)
    .leftJoin(profiles, eq(reviews.reviewer_profile_id, profiles.id))
    .where(eq(reviews.business_id, businessId))
    .orderBy(desc(reviews.created_at))
    .limit(limit);

  return results.map((row) => ({
    id: row.id,
    rating: row.rating,
    comment: row.comment ?? "",
    createdAt: row.createdAt,
    transactionType: row.transactionType,
    reviewerName: [row.reviewerName, row.reviewerSurname].filter(Boolean).join(" ") || "Anonymous",
  }));
}

type DemographicBreakdown = Array<{ label: string; revenue: number; count: number }>;

export async function getDemographicsData(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{
  gender: DemographicBreakdown;
  ageGroup: DemographicBreakdown;
  employmentStatus: DemographicBreakdown;
  ethnicity: DemographicBreakdown;
  province: DemographicBreakdown;
}> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const ALLOWED_DIMENSIONS = new Set(["gender", "age_group", "employment_status", "ethnicity", "province"]);

  // profiles.birthdate defaults to now() at signup, so a user who never
  // entered a real birthdate reads as ~0 years old and lands in "Under 18" —
  // the chart then falsely claims almost all buyers are children. Treat a
  // birthdate as implausible (bucket it "Unknown" instead) when the computed
  // age is under 13, or when the birthdate is literally the same calendar
  // day as account creation (the tell-tale sign of an unset default rather
  // than a real birthdate).
  const AGE_GROUP_CASE = `case
                when extract(year from age(now(), p.birthdate)) < 13
                  or p.birthdate::date = p.created_at::date then 'Unknown'
                when extract(year from age(now(), p.birthdate)) < 18 then 'Under 18'
                when extract(year from age(now(), p.birthdate)) between 18 and 24 then '18 - 24'
                when extract(year from age(now(), p.birthdate)) between 25 and 34 then '25 - 34'
                when extract(year from age(now(), p.birthdate)) between 35 and 44 then '35 - 44'
                when extract(year from age(now(), p.birthdate)) between 45 and 54 then '45 - 54'
                else '55+'
              end`;

  async function queryByDimension(dimension: string): Promise<DemographicBreakdown> {
    if (!ALLOWED_DIMENSIONS.has(dimension)) {
      throw new Error(`Invalid dimension: ${dimension}`);
    }
    const rows = await db.execute(sql`
      with ${RELEASE_DATES_CTE},
      product_rev as (
        select
          ${sql.raw(dimension === "age_group"
            ? AGE_GROUP_CASE
            : `nullif(trim(p.${dimension}), '')`
          )} as dim,
          coalesce(o.total_amount, 0) as revenue
        from orders o
        join profiles p on p.id = o.profile_id
        where o.business_id = ${businessId}
          and o.status = 'funds_released'
          and o.completed_at >= ${from.toISOString()}::timestamptz
          and o.completed_at <= ${to.toISOString()}::timestamptz
          and p.${sql.raw(dimension === "age_group" ? "birthdate" : dimension)} is not null
      ),
      service_rev as (
        select
          ${sql.raw(dimension === "age_group"
            ? AGE_GROUP_CASE
            : `nullif(trim(p.${dimension}), '')`
          )} as dim,
          coalesce(sm.amount, 0) as revenue
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
        join profiles p on p.id = sc.customer_profile_id
        join release_dates rd on rd.milestone_id = sm.id
        where sc.business_id = ${businessId}
          and sm.status = 'FUNDS_RELEASED'
          and rd.released_at >= ${from.toISOString()}::timestamptz
          and rd.released_at <= ${to.toISOString()}::timestamptz
          and p.${sql.raw(dimension === "age_group" ? "birthdate" : dimension)} is not null
      ),
      combined as (
        select * from product_rev
        union all
        select * from service_rev
      )
      select
        coalesce(dim, 'Unknown') as label,
        sum(revenue)::numeric as revenue,
        count(*)::int as count
      from combined
      group by 1
      order by 2 desc;
    `);

    return (rows as unknown as Array<{ label: string; revenue: string | number; count: number }>).map((r) => ({
      label: r.label,
      revenue: parseNumeric(r.revenue),
      count: Number(r.count),
    }));
  }

  const [gender, ageGroup, employmentStatus, ethnicity, province] = await Promise.all([
    queryByDimension("gender"),
    queryByDimension("age_group"),
    queryByDimension("employment_status"),
    queryByDimension("ethnicity"),
    queryByDimension("province"),
  ]);

  return { gender, ageGroup, employmentStatus, ethnicity, province };
}

function getDateTruncUnit(
  groupBy: "day" | "week" | "month",
): "day" | "week" | "month" {
  return groupBy;
}

/**
 * Postgres interval literal for a groupBy unit. Used with generate_series so
 * that periods with no activity still appear as zero-value buckets (an even
 * time axis) rather than being silently dropped.
 */
function getBucketInterval(groupBy: "day" | "week" | "month"): string {
  return groupBy === "day" ? "1 day" : groupBy === "week" ? "1 week" : "1 month";
}

export async function getRevenueTrend(
  businessId: string,
  groupBy: "day" | "week" | "month" = "day",
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<
  Array<{ period: string; product: number; service: number; revenue: number }>
> {
  const { from, to } = getDateRange(period, startDate, endDate);
  const unit = getDateTruncUnit(groupBy);
  const interval = getBucketInterval(groupBy);

  // For "all time", skip generate_series — it would produce thousands of empty
  // daily buckets (2000-01-01 → now) that hang the browser render.
  // Instead, return only the buckets that have real data.
  let rows;
  if (period === "all") {
    rows = await db.execute(sql`
      with ${RELEASE_DATES_CTE},
      product_revenue as (
        select date_trunc(${unit}, o.completed_at) as bucket,
               coalesce(sum(o.total_amount), 0) as product_amount,
               0::numeric as service_amount
        from orders o
        where o.business_id = ${businessId}
          and o.status = 'funds_released'
          and o.completed_at is not null
        group by 1
      ),
      service_revenue as (
        select date_trunc(${unit}, rd.released_at) as bucket,
               0::numeric as product_amount,
               coalesce(sum(sm.amount), 0) as service_amount
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
        join release_dates rd on rd.milestone_id = sm.id
        where sc.business_id = ${businessId}
          and sm.status = 'FUNDS_RELEASED'
        group by 1
      ),
      combined as (
        select bucket, product_amount, service_amount from product_revenue
        union all
        select bucket, product_amount, service_amount from service_revenue
      )
      select bucket::text as period,
             sum(product_amount)::numeric as product,
             sum(service_amount)::numeric as service,
             (sum(product_amount) + sum(service_amount))::numeric as revenue
      from combined
      where bucket is not null
      group by 1
      order by 1 asc;
    `);
  } else {
    rows = await db.execute(sql`
      with buckets as (
        select generate_series(
          date_trunc(${unit}, ${from.toISOString()}::timestamptz),
          date_trunc(${unit}, ${to.toISOString()}::timestamptz),
          ${interval}::interval
        ) as bucket
      ),
      ${RELEASE_DATES_CTE},
      product_revenue as (
        select date_trunc(${unit}, o.completed_at) as bucket, coalesce(sum(o.total_amount), 0) as amount
        from orders o
        where o.business_id = ${businessId}
          and o.status = 'funds_released'
          and o.completed_at >= ${from.toISOString()}::timestamptz
          and o.completed_at <= ${to.toISOString()}::timestamptz
        group by 1
      ),
      service_revenue as (
        select date_trunc(${unit}, rd.released_at) as bucket, coalesce(sum(sm.amount), 0) as amount
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
        join release_dates rd on rd.milestone_id = sm.id
        where sc.business_id = ${businessId}
          and sm.status = 'FUNDS_RELEASED'
          and rd.released_at >= ${from.toISOString()}::timestamptz
          and rd.released_at <= ${to.toISOString()}::timestamptz
        group by 1
      )
      select b.bucket::text as period,
             coalesce(pr.amount, 0)::numeric as product,
             coalesce(sr.amount, 0)::numeric as service,
             (coalesce(pr.amount, 0) + coalesce(sr.amount, 0))::numeric as revenue
      from buckets b
      left join product_revenue pr on pr.bucket = b.bucket
      left join service_revenue sr on sr.bucket = b.bucket
      order by b.bucket asc;
    `);
  }

  return (
    rows as unknown as Array<{
      period: string;
      product: string | number | null;
      service: string | number | null;
      revenue: string | number | null;
    }>
  ).map((r) => ({
    period: r.period,
    product: parseNumeric(r.product),
    service: parseNumeric(r.service),
    revenue: parseNumeric(r.revenue),
  }));
}

export async function getViewsVsTransactionsTrend(
  businessId: string,
  groupBy: "day" | "week" | "month" = "day",
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<
  Array<{
    period: string;
    views: number;
    productTx: number;
    serviceTx: number;
    transactions: number;
  }>
> {
  const { from, to } = getDateRange(period, startDate, endDate);
  const unit = getDateTruncUnit(groupBy);
  const interval = getBucketInterval(groupBy);

  let rows;
  if (period === "all") {
    rows = await db.execute(sql`
      with ${RELEASE_DATES_CTE},
      views as (
        select date_trunc(${unit}, lv.created_at) as bucket, count(*)::int as views
        from listing_views lv
        where lv.business_id = ${businessId}
        group by 1
      ),
      product_tx as (
        select date_trunc(${unit}, o.completed_at) as bucket, count(*)::int as tx
        from orders o
        where o.business_id = ${businessId}
          and o.status = 'funds_released'
          and o.completed_at is not null
        group by 1
      ),
      service_tx as (
        select date_trunc(${unit}, rd.released_at) as bucket, count(distinct q.id)::int as tx
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
        join release_dates rd on rd.milestone_id = sm.id
        where sc.business_id = ${businessId}
          and sm.status = 'FUNDS_RELEASED'
        group by 1
      ),
      all_buckets as (
        select bucket from views
        union select bucket from product_tx
        union select bucket from service_tx
      )
      select ab.bucket::text as period,
             coalesce(v.views, 0)::int as views,
             coalesce(pt.tx, 0)::int as product_tx,
             coalesce(st.tx, 0)::int as service_tx,
             (coalesce(pt.tx, 0) + coalesce(st.tx, 0))::int as transactions
      from all_buckets ab
      left join views v on v.bucket = ab.bucket
      left join product_tx pt on pt.bucket = ab.bucket
      left join service_tx st on st.bucket = ab.bucket
      where ab.bucket is not null
      order by ab.bucket asc;
    `);
  } else {
    rows = await db.execute(sql`
      with buckets as (
        select generate_series(
          date_trunc(${unit}, ${from.toISOString()}::timestamptz),
          date_trunc(${unit}, ${to.toISOString()}::timestamptz),
          ${interval}::interval
        ) as bucket
      ),
      ${RELEASE_DATES_CTE},
      views as (
        select date_trunc(${unit}, lv.created_at) as bucket, count(*)::int as views
        from listing_views lv
        where lv.business_id = ${businessId}
          and lv.created_at >= ${from.toISOString()}::timestamptz
          and lv.created_at <= ${to.toISOString()}::timestamptz
        group by 1
      ),
      product_tx as (
        select date_trunc(${unit}, o.completed_at) as bucket, count(*)::int as tx
        from orders o
        where o.business_id = ${businessId}
          and o.status = 'funds_released'
          and o.completed_at >= ${from.toISOString()}::timestamptz
          and o.completed_at <= ${to.toISOString()}::timestamptz
        group by 1
      ),
      service_tx as (
        select date_trunc(${unit}, rd.released_at) as bucket, count(distinct q.id)::int as tx
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
        join release_dates rd on rd.milestone_id = sm.id
        where sc.business_id = ${businessId}
          and sm.status = 'FUNDS_RELEASED'
          and rd.released_at >= ${from.toISOString()}::timestamptz
          and rd.released_at <= ${to.toISOString()}::timestamptz
        group by 1
      )
      select b.bucket::text as period,
             coalesce(v.views, 0)::int as views,
             coalesce(pt.tx, 0)::int as product_tx,
             coalesce(st.tx, 0)::int as service_tx,
             (coalesce(pt.tx, 0) + coalesce(st.tx, 0))::int as transactions
      from buckets b
      left join views v on v.bucket = b.bucket
      left join product_tx pt on pt.bucket = b.bucket
      left join service_tx st on st.bucket = b.bucket
      order by b.bucket asc;
    `);
  }

  return (
    rows as unknown as Array<{
      period: string;
      views: number | null;
      product_tx: number | null;
      service_tx: number | null;
      transactions: number | null;
    }>
  ).map((r) => ({
    period: r.period,
    views: Number(r.views ?? 0),
    productTx: Number(r.product_tx ?? 0),
    serviceTx: Number(r.service_tx ?? 0),
    transactions: Number(r.transactions ?? 0),
  }));
}

/**
 * Count cancelled orders (product + service) in the period.
 *
 * Both sides are dated by escrow_transactions.cancelled_at, which is
 * populated on every cancel path, rather than orders.updated_at /
 * service_milestones.updated_at — those shift whenever the row is touched
 * for ANY reason, not just cancellation, so they were an unreliable "when
 * was this cancelled" signal.
 * Products: distinct escrow_transactions.order_id where cancelled_at falls
 *   in the period.
 * Services: distinct quotes that have at least one milestone whose escrow
 *   row has cancelled_at in the period. A quote is counted even if other
 *   milestones on the same quote completed — partial cancellation.
 */
export async function getCancelledOrdersCount(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ products: number; services: number; total: number }> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const [productResult, serviceRows] = await Promise.all([
    db
      .select({ total: countDistinct(escrow_transactions.order_id) })
      .from(escrow_transactions)
      // Join through orders.business_id rather than filtering on
      // escrow_transactions.business_id directly — that column is nullable
      // with no DB constraint tying it to the real owner, so it is the
      // weaker choice for a tenancy filter (matches the pattern used by
      // getDisputedOrdersCount below). The inner join also implicitly
      // requires order_id to be non-null.
      .innerJoin(orders, eq(orders.id, escrow_transactions.order_id))
      .where(
        and(
          eq(orders.business_id, businessId),
          gte(escrow_transactions.cancelled_at, from.toISOString()),
          lte(escrow_transactions.cancelled_at, to.toISOString()),
        ),
      ),
    db.execute(sql`
      select count(distinct q.id)::int as total
      from service_milestones sm
      join quotes q on q.id = sm.quote_id
      join service_conversations sc on sc.id = q.conversation_id
      join escrow_transactions et on et.milestone_id = sm.id
      where sc.business_id = ${businessId}
        and et.cancelled_at >= ${from.toISOString()}::timestamptz
        and et.cancelled_at <= ${to.toISOString()}::timestamptz
    `),
  ]);

  const products = productResult[0]?.total || 0;
  const services = Number(
    (serviceRows as unknown as Array<{ total: number }>)[0]?.total || 0,
  );
  return { products, services, total: products + services };
}

/**
 * Count disputed orders (product + service) in the period.
 *
 * Both sides now use escrow_transactions.dispute_count > 0 (a durable
 * counter that only ever increments) instead of orders.status = 'disputed',
 * which is a CURRENT state — once a dispute resolves the order's status
 * moves on, so a previously-disputed order silently disappears from
 * historical counts. Products vs services is split by which FK is set on
 * the escrow row (order_id vs milestone_id).
 * Date filter still uses escrow_transactions.updated_at because there is no
 * dedicated disputed_at column on escrow_transactions.
 */
export async function getDisputedOrdersCount(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ products: number; services: number; total: number }> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const rows = await db.execute(sql`
    select
      count(distinct case when et.order_id is not null then et.order_id end)::int as products,
      count(distinct case when et.milestone_id is not null then et.milestone_id end)::int as services
    from escrow_transactions et
    left join orders o on o.id = et.order_id
    left join service_milestones sm on sm.id = et.milestone_id
    left join quotes q on q.id = sm.quote_id
    left join service_conversations sc on sc.id = q.conversation_id
    where et.dispute_count > 0
      and et.updated_at >= ${from.toISOString()}::timestamptz
      and et.updated_at <= ${to.toISOString()}::timestamptz
      and (
        (et.order_id is not null and o.business_id = ${businessId})
        or (et.milestone_id is not null and sc.business_id = ${businessId})
      )
  `);

  const row = (
    rows as unknown as Array<{ products: number; services: number }>
  )[0];
  const products = Number(row?.products || 0);
  const services = Number(row?.services || 0);
  return { products, services, total: products + services };
}

/**
 * Profit trend over time (revenue − costs per time bucket).
 * Merges getRevenueTrend and getCostTrend by matching period bucket strings.
 */
export async function getProfitTrend(
  businessId: string,
  groupBy: "day" | "week" | "month" = "day",
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<Array<{ period: string; revenue: number; costs: number; profit: number }>> {
  const [revenueTrend, costTrend] = await Promise.all([
    getRevenueTrend(businessId, groupBy, period, startDate, endDate),
    getCostTrend(businessId, groupBy, period, startDate, endDate),
  ]);

  // Union the period keys from both series so a bucket that has costs but no
  // revenue (or vice versa) is not dropped — otherwise profit reads too high.
  const revenueMap = new Map(revenueTrend.map((r) => [r.period, r.revenue]));
  const costMap = new Map(costTrend.map((c) => [c.period, c.costs]));
  const periods = Array.from(
    new Set([...revenueMap.keys(), ...costMap.keys()]),
  ).sort();

  return periods.map((p) => {
    const revenue = revenueMap.get(p) ?? 0;
    const costs = costMap.get(p) ?? 0;
    return { period: p, revenue, costs, profit: revenue - costs };
  });
}

export async function getCostTrend(
  businessId: string,
  groupBy: "day" | "week" | "month" = "day",
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<Array<{ period: string; costs: number }>> {
  const { from, to } = getDateRange(period, startDate, endDate);
  const unit = getDateTruncUnit(groupBy);
  const interval = getBucketInterval(groupBy);

  if (period === "all") {
    // "all" intentionally skips generate_series (see getRevenueTrend's
    // comment) to avoid building a dense bucket list across the platform's
    // whole history, so there is no fixed set of day/week buckets to spread
    // each month's cost across here — just report one point per bucket that
    // actually has cost entries. Each month's value is its PRO-RATED figure
    // (the current month only counts up to now), the same number
    // getTotalCostOfSales uses, so the chart and the KPI agree on "all".
    const rows = await db.execute(sql`
      select date_trunc(${unit}, date_trunc('month', ce.entry_date))::text as period,
             date_trunc('month', ce.entry_date)::text as month
      from cost_entries ce
      where ce.business_id = ${businessId}
        and ce.entry_date is not null
      group by 2
      order by 1 asc;
    `);
    const monthlyCosts = await getProRatedMonthlyCosts(businessId, from, to);

    const byPeriod = new Map<string, number>();
    (rows as unknown as Array<{ period: string; month: string }>).forEach(
      (r) => {
        byPeriod.set(
          r.period,
          (byPeriod.get(r.period) ?? 0) +
            (monthlyCosts.get(r.month.slice(0, 7)) ?? 0),
        );
      },
    );

    return Array.from(byPeriod, ([period, costs]) => ({
      period,
      costs: parseNumeric(costs),
    }));
  }

  // Same bucket boundaries the revenue/views trends use, so period keys line
  // up across the dashboard's charts.
  const bucketRows = await db.execute(sql`
    select generate_series(
      date_trunc(${unit}, ${from.toISOString()}::timestamptz),
      date_trunc(${unit}, ${to.toISOString()}::timestamptz),
      ${interval}::interval
    )::text as bucket
  `);
  const buckets = (bucketRows as unknown as Array<{ bucket: string }>).map(
    (r) => r.bucket,
  );

  if (groupBy === "month") {
    // Month buckets line up with entry_date (always the 1st of the month),
    // but the FIRST and LAST bucket can still only partially overlap
    // [from, to] (e.g. from = 2026-05-25 falls inside the May bucket, which
    // runs May 1 - Jun 1) — so this still needs the same pro-rating as
    // getTotalCostOfSales, via the shared getProRatedMonthlyCosts helper,
    // to stay consistent with the KPI card. (The previous version filtered
    // entry_date >= from's exact instant, which is virtually never midnight
    // on the 1st, so it silently excluded the boundary month's entry
    // entirely and rendered it as R0 — that bug is what this now fixes.)
    const monthlyCosts = await getProRatedMonthlyCosts(businessId, from, to);

    return buckets.map((bucket) => ({
      period: bucket,
      costs: parseNumeric(monthlyCosts.get(bucket.slice(0, 7)) ?? 0),
    }));
  }

  // groupBy is "day" or "week": cost_entries.entry_date is always stamped to
  // the 1st of the month by the client, so grouping directly at day/week
  // granularity would dump an entire month's cost onto a single bucket and
  // leave every other bucket in that month at zero — a spiky series that is
  // meaningless next to the smooth daily/weekly revenue line. Instead we
  // take each month's PRO-RATED contribution to [from, to] (the same figure
  // getTotalCostOfSales computes, via getProRatedMonthlyCosts — NOT the
  // month's full total) and evenly divide it across however many day/week
  // buckets of that month fall inside the requested window, producing a
  // smooth series whose sum reconciles exactly with the KPI card.
  const monthlyCosts = await getProRatedMonthlyCosts(businessId, from, to);

  const bucketsPerMonth = new Map<string, number>();
  buckets.forEach((bucket) => {
    const monthKey = bucket.slice(0, 7);
    bucketsPerMonth.set(monthKey, (bucketsPerMonth.get(monthKey) ?? 0) + 1);
  });

  // Rounding each bucket to cents independently drifts the series total away
  // from the KPI by up to half a cent per bucket (≈R0.45 over 90 days). So
  // round each month's share to cents once, give every bucket the floored
  // even split, and hand the leftover cents out one each to the month's first
  // buckets — each month then sums to exactly its rounded pro-rated total and
  // no bucket goes negative.
  const seenPerMonth = new Map<string, number>();

  return buckets.map((bucket) => {
    const monthKey = bucket.slice(0, 7);
    const monthTotalCents = Math.round((monthlyCosts.get(monthKey) ?? 0) * 100);
    const bucketCount = bucketsPerMonth.get(monthKey) ?? 1;
    const index = seenPerMonth.get(monthKey) ?? 0;
    seenPerMonth.set(monthKey, index + 1);
    const base = Math.floor(monthTotalCents / bucketCount);
    const leftover = monthTotalCents - base * bucketCount;
    const cents = base + (index < leftover ? 1 : 0);
    return { period: bucket, costs: cents / 100 };
  });
}
