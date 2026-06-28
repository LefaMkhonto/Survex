import { db } from "@/src/db";
import {
  listing_views,
  orders,
  quotes,
  service_milestones,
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
  calculateAverageRating,
  parseNumeric,
} from "./calculations";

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
  // Date filter uses updated_at (always set) because completed_at is only
  // populated when explicitly passed to updateTradeSafeAllocationState.
  const servicesResult = await db
    .select({ total: countDistinct(quotes.id) })
    .from(quotes)
    .innerJoin(
      service_conversations,
      eq(quotes.conversation_id, service_conversations.id),
    )
    .innerJoin(service_milestones, eq(quotes.id, service_milestones.quote_id))
    .where(
      and(
        eq(service_conversations.business_id, businessId),
        eq(service_milestones.status, "FUNDS_RELEASED"),
        gte(service_milestones.updated_at, from.toISOString()),
        lte(service_milestones.updated_at, to.toISOString()),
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
  // completed state). Date filter uses updated_at as fallback because
  // completed_at is often null (worker passes releasedAt not completedAt).
  const serviceResult = await db
    .select({ total: sum(service_milestones.amount) })
    .from(service_milestones)
    .innerJoin(quotes, eq(service_milestones.quote_id, quotes.id))
    .innerJoin(
      service_conversations,
      eq(quotes.conversation_id, service_conversations.id),
    )
    .where(
      and(
        eq(service_conversations.business_id, businessId),
        eq(service_milestones.status, "FUNDS_RELEASED"),
        gte(service_milestones.updated_at, from.toISOString()),
        lte(service_milestones.updated_at, to.toISOString()),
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
 * Get total cost of sales
 */
export async function getTotalCostOfSales(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<number> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const result = await db
    .select({ total: sum(cost_entries.total_cost) })
    .from(cost_entries)
    .where(
      and(
        eq(cost_entries.business_id, businessId),
        gte(cost_entries.entry_date, from.toISOString()),
        lte(cost_entries.entry_date, to.toISOString()),
      ),
    );

  return parseNumeric(result[0]?.total);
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
): Promise<number> {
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

  return calculateResponseRate(responded, total);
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

  return {
    average: calculateAverageRating(
      parseNumeric(result[0]?.average),
      result[0]?.count || 0,
    ),
    count: result[0]?.count || 0,
  };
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

  const results = await db
    .select({ rating: reviews.rating, count: count() })
    .from(reviews)
    .where(
      and(
        eq(reviews.business_id, businessId),
        gte(reviews.created_at, from.toISOString()),
        lte(reviews.created_at, to.toISOString()),
      ),
    )
    .groupBy(reviews.rating);

  const distribution: { [key: number]: number } = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  results.forEach((row) => {
    distribution[row.rating as 1 | 2 | 3 | 4 | 5] = row.count;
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

  async function queryByDimension(dimension: string): Promise<DemographicBreakdown> {
    if (!ALLOWED_DIMENSIONS.has(dimension)) {
      throw new Error(`Invalid dimension: ${dimension}`);
    }
    const rows = await db.execute(sql`
      with product_rev as (
        select
          ${sql.raw(dimension === "age_group"
            ? `case
                when extract(year from age(now(), p.birthdate)) < 18 then 'Under 18'
                when extract(year from age(now(), p.birthdate)) between 18 and 24 then '18 - 24'
                when extract(year from age(now(), p.birthdate)) between 25 and 34 then '25 - 34'
                when extract(year from age(now(), p.birthdate)) between 35 and 44 then '35 - 44'
                when extract(year from age(now(), p.birthdate)) between 45 and 54 then '45 - 54'
                else '55+'
              end`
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
            ? `case
                when extract(year from age(now(), p.birthdate)) < 18 then 'Under 18'
                when extract(year from age(now(), p.birthdate)) between 18 and 24 then '18 - 24'
                when extract(year from age(now(), p.birthdate)) between 25 and 34 then '25 - 34'
                when extract(year from age(now(), p.birthdate)) between 35 and 44 then '35 - 44'
                when extract(year from age(now(), p.birthdate)) between 45 and 54 then '45 - 54'
                else '55+'
              end`
            : `nullif(trim(p.${dimension}), '')`
          )} as dim,
          coalesce(sm.amount, 0) as revenue
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
        join profiles p on p.id = sc.customer_profile_id
        where sc.business_id = ${businessId}
          and sm.status = 'FUNDS_RELEASED'
          and sm.updated_at >= ${from.toISOString()}::timestamptz
          and sm.updated_at <= ${to.toISOString()}::timestamptz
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
      with product_revenue as (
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
        select date_trunc(${unit}, sm.updated_at) as bucket,
               0::numeric as product_amount,
               coalesce(sum(sm.amount), 0) as service_amount
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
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
        select date_trunc(${unit}, sm.updated_at) as bucket, coalesce(sum(sm.amount), 0) as amount
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
        where sc.business_id = ${businessId}
          and sm.status = 'FUNDS_RELEASED'
          and sm.updated_at >= ${from.toISOString()}::timestamptz
          and sm.updated_at <= ${to.toISOString()}::timestamptz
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
      with views as (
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
        select date_trunc(${unit}, sm.updated_at) as bucket, count(distinct q.id)::int as tx
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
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
        select date_trunc(${unit}, sm.updated_at) as bucket, count(distinct q.id)::int as tx
        from service_milestones sm
        join quotes q on q.id = sm.quote_id
        join service_conversations sc on sc.id = q.conversation_id
        where sc.business_id = ${businessId}
          and sm.status = 'FUNDS_RELEASED'
          and sm.updated_at >= ${from.toISOString()}::timestamptz
          and sm.updated_at <= ${to.toISOString()}::timestamptz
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
 * Products: orders.status = 'cancelled' (date-filtered by updated_at).
 * Services: distinct quotes that have at least one milestone with
 *   status = 'CANCELED' (TradeSafe canonical state). A quote is counted
 *   even if other milestones on the same quote completed — partial cancellation.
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
      .select({ total: count() })
      .from(orders)
      .where(
        and(
          eq(orders.business_id, businessId),
          eq(orders.status, "cancelled"),
          gte(orders.updated_at, from.toISOString()),
          lte(orders.updated_at, to.toISOString()),
        ),
      ),
    db.execute(sql`
      select count(distinct q.id)::int as total
      from service_milestones sm
      join quotes q on q.id = sm.quote_id
      join service_conversations sc on sc.id = q.conversation_id
      where sc.business_id = ${businessId}
        and sm.status = 'CANCELED'
        and sm.updated_at >= ${from.toISOString()}::timestamptz
        and sm.updated_at <= ${to.toISOString()}::timestamptz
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
 * Products: orders.status = 'disputed' (date-filtered by updated_at).
 * Services: escrow_transactions.dispute_count > 0 joined via service_milestones
 *   → quotes → service_conversations (business_id filter).
 */
export async function getDisputedOrdersCount(
  businessId: string,
  period: "7days" | "30days" | "90days" | "custom" | "all" = "30days",
  startDate?: Date,
  endDate?: Date,
): Promise<{ products: number; services: number; total: number }> {
  const { from, to } = getDateRange(period, startDate, endDate);

  const [productResult, serviceRows] = await Promise.all([
    db
      .select({ total: count() })
      .from(orders)
      .where(
        and(
          eq(orders.business_id, businessId),
          eq(orders.status, "disputed"),
          gte(orders.updated_at, from.toISOString()),
          lte(orders.updated_at, to.toISOString()),
        ),
      ),
    db.execute(sql`
      select count(distinct q.id)::int as total
      from quotes q
      join service_conversations sc on sc.id = q.conversation_id
      join service_milestones sm on sm.quote_id = q.id
      join escrow_transactions et on et.milestone_id = sm.id
      where sc.business_id = ${businessId}
        and et.dispute_count > 0
        and et.updated_at >= ${from.toISOString()}::timestamptz
        and et.updated_at <= ${to.toISOString()}::timestamptz
    `),
  ]);

  const products = productResult[0]?.total || 0;
  const services = Number(
    (serviceRows as unknown as Array<{ total: number }>)[0]?.total || 0,
  );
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

  let rows;
  if (period === "all") {
    rows = await db.execute(sql`
      select date_trunc(${unit}, ce.entry_date)::text as period,
             coalesce(sum(ce.total_cost), 0)::numeric as costs
      from cost_entries ce
      where ce.business_id = ${businessId}
        and ce.entry_date is not null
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
      costs as (
        select date_trunc(${unit}, ce.entry_date) as bucket,
               coalesce(sum(ce.total_cost), 0) as costs
        from cost_entries ce
        where ce.business_id = ${businessId}
          and ce.entry_date >= ${from.toISOString()}::timestamptz
          and ce.entry_date <= ${to.toISOString()}::timestamptz
        group by 1
      )
      select b.bucket::text as period,
             coalesce(c.costs, 0)::numeric as costs
      from buckets b
      left join costs c on c.bucket = b.bucket
      order by b.bucket asc;
    `);
  }

  return (
    rows as unknown as Array<{ period: string; costs: string | number | null }>
  ).map((r) => ({
    period: r.period,
    costs: parseNumeric(r.costs),
  }));
}
