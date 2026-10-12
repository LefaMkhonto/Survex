// scripts/analytics-check.ts
// Seeds an isolated fake seller with known data, calls the REAL analytics
// query functions, and asserts hand-computed expectations. Cleans up in finally.
// Run: npm run analytics:check   (dev DB only)
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq, inArray } from "drizzle-orm";
import {
  profiles,
  businesses,
  listing,
  orders,
  escrow_transactions,
  service_conversations,
  quotes,
  service_milestones,
  service_milestone_allocations,
  cost_items,
  cost_entries,
  reviews,
  listing_views,
} from "../src/db/schema";

const dbUrl = process.env.DATABASE_URL ?? "";
if (!dbUrl || /prod/i.test(dbUrl)) {
  console.error("ERROR: DATABASE_URL missing or looks like production. Aborting.");
  process.exit(1);
}
console.log("DB host:", new URL(dbUrl).hostname);

const pg = postgres(dbUrl, { prepare: false });
const sdb = drizzle(pg);

// ---------- assertion helpers ----------
let passed = 0;
let failed = 0;
const failures: string[] = [];
function check(name: string, actual: unknown, expected: unknown, tol = 0) {
  let ok: boolean;
  if (typeof actual === "number" && typeof expected === "number") {
    ok = Math.abs(actual - expected) <= tol + 1e-9;
  } else {
    ok = JSON.stringify(actual) === JSON.stringify(expected);
  }
  if (ok) {
    passed++;
    console.log(`PASS  ${name}  (${JSON.stringify(actual)})`);
  } else {
    failed++;
    const msg = `FAIL  ${name}  expected=${JSON.stringify(expected)} actual=${JSON.stringify(actual)}`;
    failures.push(msg);
    console.log(msg);
  }
}

const DAY = 86400_000;
const ago = (d: number) => new Date(Date.now() - d * DAY).toISOString();
const rnd = () => randomUUID().replace(/-/g, "").slice(0, 10);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// ids to clean
const tag = rnd();
let businessId: string | null = null;
const profileIds: string[] = [];
// profiles.id has no FK to auth.users in this DB (verified by direct insert), so
// fake profiles are created directly - no Supabase auth users needed.
async function makeUser(_label: string): Promise<string> {
  const id = randomUUID();
  profileIds.push(id);
  return id;
}

async function main() {
  const { getTotalRevenue, getTotalTransactions, getProfit, getTotalCostOfSales,
    getCostTrend, getRevenueTrend, getProfitTrend, getViewsVsTransactionsTrend,
    getResponseRate, getAverageRating, getRatingDistribution,
    getCancelledOrdersCount, getDisputedOrdersCount, getDemographicsData,
    getTotalViews } = await import("../src/lib/analytics/queries");

  // ---------- seed ----------
  const sellerId = await makeUser("seller");
  const buyerA = await makeUser("buyerA");
  const buyerB = await makeUser("buyerB");
  const buyerC = await makeUser("buyerC");

  const createdC = ago(60); // buyer C: birthdate == created_at -> Unknown
  const upsertProfile = async (id: string, v: Record<string, unknown>) =>
    sdb.insert(profiles).values({ id, email: `analytics-check+${tag}-${id.slice(0, 6)}@example.test`, ...v })
      .onConflictDoUpdate({ target: profiles.id, set: v });

  await upsertProfile(sellerId, { name: "AC Seller", business_owner: true });
  await upsertProfile(buyerA, { name: "AC A", gender: "Female", province: "Gauteng", employment_status: "Employed", ethnicity: "Black African", birthdate: ago(30 * 365.25) });
  await upsertProfile(buyerB, { name: "AC B", gender: "Male", province: "Western Cape", employment_status: "Student", ethnicity: "White", birthdate: ago(20 * 365.25 + 30) });
  await upsertProfile(buyerC, { name: "AC C", gender: "Male", province: "Gauteng", employment_status: "Employed", ethnicity: "Black African", birthdate: createdC, created_at: createdC });

  const [biz] = await sdb.insert(businesses).values({ name: `AC Biz ${tag}`, category: ["retail"], profiles_id: sellerId }).returning({ id: businesses.id });
  businessId = biz.id;

  const [prodListing] = await sdb.insert(listing).values({ title: "AC product", type: "product", price: "100.00", business_id: businessId }).returning({ id: listing.id });
  const [svcListing] = await sdb.insert(listing).values({ title: "AC service", type: "service", price: "500.00", business_id: businessId }).returning({ id: listing.id });

  const mkOrder = async (buyer: string, status: string, amount: string, completed: string | null) =>
    (await sdb.insert(orders).values({ profile_id: buyer, business_id: businessId!, status, total_amount: amount, completed_at: completed }).returning({ id: orders.id }))[0].id;

  const o1 = await mkOrder(buyerA, "funds_released", "100.00", ago(1));
  const o2 = await mkOrder(buyerB, "funds_released", "250.50", ago(2));
  const o3 = await mkOrder(buyerC, "funds_released", "80.00", ago(45));
  await mkOrder(buyerA, "pending", "999.00", null);
  const oCancel = await mkOrder(buyerA, "cancelled", "60.00", null);

  const mkEscrow = async (v: Record<string, unknown>) =>
    sdb.insert(escrow_transactions).values({
      buyer_id: buyerA, seller_id: sellerId, business_id: businessId!,
      tradesafe_transaction_id: `ac-tx-${rnd()}`, tradesafe_allocation_id: `ac-al-${rnd()}`, ...v,
    } as typeof escrow_transactions.$inferInsert);
  await mkEscrow({ order_id: oCancel, status: "CANCELLED", cancelled_at: ago(3) });
  await mkEscrow({ order_id: o1, status: "DISPUTED", dispute_count: 2 });

  // services
  const [conv1] = await sdb.insert(service_conversations).values({ listing_id: svcListing.id, business_id: businessId, customer_profile_id: buyerA, created_at: ago(10), first_business_reply_at: ago(9) }).returning({ id: service_conversations.id });
  const [conv2] = await sdb.insert(service_conversations).values({ listing_id: svcListing.id, business_id: businessId, customer_profile_id: buyerB, created_at: ago(5) }).returning({ id: service_conversations.id });
  const [qA] = await sdb.insert(quotes).values({ conversation_id: conv1.id, created_by_profile_id: sellerId, status: "accepted", total: "500.00", subtotal: "500.00" }).returning({ id: quotes.id });
  const [qB] = await sdb.insert(quotes).values({ conversation_id: conv2.id, created_by_profile_id: sellerId, status: "pending", total: "400.00", subtotal: "400.00" }).returning({ id: quotes.id });
  const mkMs = async (q: string, title: string, amount: string, status: string, order: number) =>
    (await sdb.insert(service_milestones).values({ quote_id: q, title, amount, status, display_order: order }).returning({ id: service_milestones.id }))[0].id;
  const m1 = await mkMs(qA.id, "m1", "300.00", "FUNDS_RELEASED", 0);
  const m2 = await mkMs(qA.id, "m2", "200.00", "FUNDS_RELEASED", 1);
  await mkMs(qB.id, "m3", "400.00", "pending", 0);
  const mkAlloc = (m: string, q: string, amount: string, released: string | null) =>
    sdb.insert(service_milestone_allocations).values({ milestone_id: m, quote_id: q, amount, released_at: released });
  await mkAlloc(m1, qA.id, "300.00", ago(1));
  await mkAlloc(m2, qA.id, "200.00", ago(3));
  await mkAlloc(m2, qA.id, "200.00", ago(3.5)); // duplicate allocation row

  // costs
  const now = new Date();
  const thisMonth1 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const prevMonth1 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const [ci] = await sdb.insert(cost_items).values({ business_id: businessId, name: "AC cost", unit: "unit" }).returning({ id: cost_items.id });
  const ym = (d: Date) => d.toISOString().slice(0, 7);
  await sdb.insert(cost_entries).values([
    { cost_item_id: ci.id, business_id: businessId, cost_per_unit: "100.00", quantity: "3.00", total_cost: "300.00", entry_date: thisMonth1.toISOString(), month_bucket: ym(thisMonth1) },
    { cost_item_id: ci.id, business_id: businessId, cost_per_unit: "200.00", quantity: "3.00", total_cost: "600.00", entry_date: prevMonth1.toISOString(), month_bucket: ym(prevMonth1) },
  ]);

  // reviews
  await sdb.insert(reviews).values([5, 4.5, 3].map((r, i) => ({
    transaction_type: "product", transaction_id: randomUUID(), business_id: businessId!,
    reviewer_profile_id: [buyerA, buyerB, buyerC][i], reviewee_profile_id: sellerId, rating: r,
  })));

  // views
  await sdb.insert(listing_views).values([
    { listing_id: prodListing.id, business_id: businessId, created_at: ago(1) },
    { listing_id: prodListing.id, business_id: businessId, created_at: ago(2) },
    { listing_id: svcListing.id, business_id: businessId, created_at: ago(6) },
    { listing_id: svcListing.id, business_id: businessId, created_at: ago(40) },
  ]);
  void o3; void o2;
  console.log("Seed complete. business =", businessId, "\n");

  // ---------- assertions ----------
  const id = businessId;
  const rev7 = await getTotalRevenue(id, "7days");
  check("revenue 7d products", rev7.products, 350.5, 0.001);
  check("revenue 7d services (no double count)", rev7.services, 500, 0.001);
  check("revenue 7d total", rev7.total, 850.5, 0.001);
  const rev30 = await getTotalRevenue(id, "30days");
  check("revenue 30d total", rev30.total, 850.5, 0.001);
  const rev90 = await getTotalRevenue(id, "90days");
  check("revenue 90d products (includes 45d order)", rev90.products, 430.5, 0.001);
  check("revenue 90d total", rev90.total, 930.5, 0.001);
  const revAll = await getTotalRevenue(id, "all");
  check("revenue all total", revAll.total, 930.5, 0.001);

  const tx7 = await getTotalTransactions(id, "7days");
  check("transactions 7d", tx7, { products: 2, services: 1, total: 3 });
  check("transactions 90d", await getTotalTransactions(id, "90days"), { products: 3, services: 1, total: 4 });
  check("transactions all", await getTotalTransactions(id, "all"), { products: 3, services: 1, total: 4 });

  // costs: independent pro-rating
  const msPerDay = DAY;
  const expectedCost = (from: Date, to: Date) => {
    let total = 0;
    for (const [m1d, amt] of [[prevMonth1, 600], [thisMonth1, 300]] as const) {
      const fromTrunc = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
      if (m1d.getTime() < fromTrunc.getTime() || m1d.getTime() > to.getTime()) continue;
      const mEnd = new Date(Date.UTC(m1d.getUTCFullYear(), m1d.getUTCMonth() + 1, 1));
      const os = Math.max(m1d.getTime(), from.getTime());
      const oe = Math.min(mEnd.getTime(), to.getTime());
      const overlap = Math.max(0, (oe - os) / msPerDay);
      total += amt * overlap / ((mEnd.getTime() - m1d.getTime()) / msPerDay);
    }
    return total;
  };
  const t0 = new Date();
  const from30 = new Date(t0.getTime() - 30 * DAY);
  const exp30 = expectedCost(from30, t0);
  const cost30 = await getTotalCostOfSales(id, "30days");
  check("cost of sales 30d vs independent pro-rate", cost30, Math.round(exp30 * 100) / 100, 0.05);
  const from7 = new Date(t0.getTime() - 7 * DAY);
  check("cost of sales 7d vs independent pro-rate", await getTotalCostOfSales(id, "7days"), expectedCost(from7, t0), 0.05);
  const from90 = new Date(t0.getTime() - 90 * DAY);
  check("cost of sales 90d vs independent pro-rate", await getTotalCostOfSales(id, "90days"), expectedCost(from90, t0), 0.05);
  check("cost of sales all (prev month full + current month pro-rated to now)", await getTotalCostOfSales(id, "all"), expectedCost(new Date("2000-01-01"), new Date()), 0.05);

  for (const per of ["7days", "30days", "90days"] as const) {
    const kpi = await getTotalCostOfSales(id, per);
    for (const g of ["day", "week", "month"] as const) {
      const trend = await getCostTrend(id, g, per);
      const s = sum(trend.map((t) => t.costs));
      check(`costTrend(${g},${per}) sum == KPI`, s, kpi, 0.01);
    }
  }

  const profit = await getProfit(id, "30days");
  check("profit = revenue - costs", profit.profit, Math.round((profit.revenue - profit.costs) * 100) / 100, 0.01);
  check("profit revenue", profit.revenue, 850.5, 0.001);

  for (const g of ["day", "week", "month"] as const) {
    const rt = await getRevenueTrend(id, g, "30days");
    check(`revenueTrend(${g},30d) sum`, sum(rt.map((r) => r.revenue)), 850.5, 0.01);
    check(`revenueTrend(${g},30d) product sum`, sum(rt.map((r) => r.product)), 350.5, 0.01);
    check(`revenueTrend(${g},30d) service sum`, sum(rt.map((r) => r.service)), 500, 0.01);
  }
  const rtAll = await getRevenueTrend(id, "month", "all");
  check("revenueTrend(month,all) sum", sum(rtAll.map((r) => r.revenue)), 930.5, 0.01);

  const pt = await getProfitTrend(id, "day", "30days");
  const ptCost = sum(pt.map((p) => p.costs));
  check("profitTrend(day,30d) revenue sum", sum(pt.map((p) => p.revenue)), 850.5, 0.01);
  check("profitTrend(day,30d) profit = rev - costs", sum(pt.map((p) => p.profit)), 850.5 - ptCost, 0.01);
  check("profitTrend(day,30d) costs == KPI", ptCost, cost30, 0.01);

  const vt = await getViewsVsTransactionsTrend(id, "day", "30days");
  check("viewsVsTx views sum 30d", sum(vt.map((v) => v.views)), 3);
  check("viewsVsTx productTx sum 30d", sum(vt.map((v) => v.productTx)), 2);
  check("viewsVsTx serviceTx sum 30d (distinct quotes per bucket)", sum(vt.map((v) => v.serviceTx)) >= 1, true);
  const vtAll = await getViewsVsTransactionsTrend(id, "month", "all");
  check("viewsVsTx views sum all", sum(vtAll.map((v) => v.views)), 4);
  check("viewsVsTx productTx sum all", sum(vtAll.map((v) => v.productTx)), 3);

  check("views 30d", await getTotalViews(id, "30days"), 3);
  check("views 7d", await getTotalViews(id, "7days"), 3);
  check("views 90d", await getTotalViews(id, "90days"), 4);

  const rr = await getResponseRate(id, "30days");
  check("response rate", rr, { rate: 50, responded: 1, total: 2 });

  const avg = await getAverageRating(id, "90days");
  check("avg rating", avg.average, 4.1667, 0.01);
  check("avg rating count", avg.count, 3);
  check("rating distribution", await getRatingDistribution(id, "90days"), { 1: 0, 2: 0, 3: 1, 4: 0, 5: 2 });

  const canc = await getCancelledOrdersCount(id, "30days");
  check("cancelled products", canc.products, 1);
  check("cancelled services", canc.services, 0);
  const disp = await getDisputedOrdersCount(id, "30days");
  check("disputed products", disp.products, 1);
  check("disputed services", disp.services, 0);

  // demographics
  for (const [per, expTotal, expUnknownRev] of [["7days", 850.5, 0], ["all", 930.5, 80]] as const) {
    const d = await getDemographicsData(id, per);
    for (const dim of ["gender", "ageGroup", "employmentStatus", "ethnicity", "province"] as const) {
      check(`demographics ${per} ${dim} revenue sum`, sum(d[dim].map((r) => r.revenue)), expTotal, 0.01);
    }
    const unk = d.ageGroup.find((r) => r.label === "Unknown");
    check(`demographics ${per} ageGroup Unknown revenue`, unk?.revenue ?? 0, expUnknownRev, 0.01);
    if (per === "all") {
      check("demographics all ageGroup has Unknown bucket", !!unk, true);
      check("demographics all ageGroup 25 - 34 (buyer A)", d.ageGroup.find((r) => r.label === "25 - 34")?.revenue, 600, 0.01);
      check("demographics all ageGroup 18 - 24 (buyer B)", d.ageGroup.find((r) => r.label === "18 - 24")?.revenue, 250.5, 0.01);
      check("demographics all gender Female", d.gender.find((r) => r.label === "Female")?.revenue, 600, 0.01);
      check("demographics all province Gauteng (A+C)", d.province.find((r) => r.label === "Gauteng")?.revenue, 680, 0.01);
    }
  }

  // dashboard home "money in this month"
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const nowCall = new Date();
  const home = await getTotalRevenue(id, "custom", startOfMonth, nowCall);
  const inMonth = (d: number) => Date.now() - d * DAY >= startOfMonth.getTime();
  const expProd = (inMonth(1) ? 100 : 0) + (inMonth(2) ? 250.5 : 0) + (inMonth(45) ? 80 : 0);
  const expSvc = (inMonth(1) ? 300 : 0) + (inMonth(3) ? 200 : 0);
  check("home money-in-month products", home.products, expProd, 0.001);
  check("home money-in-month services", home.services, expSvc, 0.001);
}

async function cleanup() {
  console.log("\n--- cleanup ---");
  const counts: Record<string, number> = {};
  try {
    if (businessId) {
      const bid = businessId;
      const orderIds = (await sdb.select({ id: orders.id }).from(orders).where(eq(orders.business_id, bid))).map((r) => r.id);
      const convIds = (await sdb.select({ id: service_conversations.id }).from(service_conversations).where(eq(service_conversations.business_id, bid))).map((r) => r.id);
      const quoteIds = convIds.length ? (await sdb.select({ id: quotes.id }).from(quotes).where(inArray(quotes.conversation_id, convIds))).map((r) => r.id) : [];
      const msIds = quoteIds.length ? (await sdb.select({ id: service_milestones.id }).from(service_milestones).where(inArray(service_milestones.quote_id, quoteIds))).map((r) => r.id) : [];
      const del = async (label: string, p: Promise<unknown>) => { const r = (await p) as { count?: number }; counts[label] = r.count ?? 0; };
      await del("escrow_transactions", sdb.delete(escrow_transactions).where(eq(escrow_transactions.business_id, bid)));
      if (msIds.length) await del("service_milestone_allocations", sdb.delete(service_milestone_allocations).where(inArray(service_milestone_allocations.milestone_id, msIds)));
      if (msIds.length) await del("service_milestones", sdb.delete(service_milestones).where(inArray(service_milestones.id, msIds)));
      if (quoteIds.length) await del("quotes", sdb.delete(quotes).where(inArray(quotes.id, quoteIds)));
      await del("service_conversations", sdb.delete(service_conversations).where(eq(service_conversations.business_id, bid)));
      await del("reviews", sdb.delete(reviews).where(eq(reviews.business_id, bid)));
      await del("listing_views", sdb.delete(listing_views).where(eq(listing_views.business_id, bid)));
      await del("cost_entries", sdb.delete(cost_entries).where(eq(cost_entries.business_id, bid)));
      await del("cost_items", sdb.delete(cost_items).where(eq(cost_items.business_id, bid)));
      if (orderIds.length) await del("orders", sdb.delete(orders).where(inArray(orders.id, orderIds)));
      await del("listing", sdb.delete(listing).where(eq(listing.business_id, bid)));
      await del("businesses", sdb.delete(businesses).where(eq(businesses.id, bid)));
    }
    if (profileIds.length) await (async () => { const r = await sdb.delete(profiles).where(inArray(profiles.id, profileIds)); counts.profiles = (r as { count?: number }).count ?? 0; })();
  } catch (e) {
    console.log("DB cleanup error:", e);
  }
  console.log("deleted rows:", JSON.stringify(counts));
  // verify nothing left
  if (businessId) {
    const left = await sdb.select({ id: businesses.id }).from(businesses).where(eq(businesses.id, businessId));
    const lp = profileIds.length ? await sdb.select({ id: profiles.id }).from(profiles).where(inArray(profiles.id, profileIds)) : [];
    console.log(`verify: businesses left=${left.length}, profiles left=${lp.length}`);
  }
}

main()
  .catch((e) => { failed++; failures.push(`EXCEPTION ${e?.message ?? e}`); console.error("EXCEPTION:", e); })
  .finally(async () => {
    await cleanup();
    await pg.end();
    console.log(`\n==== ${passed} passed, ${failed} failed ====`);
    failures.forEach((f) => console.log(f));
    process.exit(failed > 0 ? 1 : 0);
  });
