"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";

type AnalyticsPayload = {
  data: {
    kpis: {
      totalViews: number;
      totalTransactions: number;
      revenue: number;
      profit: number;
      conversionRate: number;
      responseRate: number;
      averageRating: number;
      reviewCount: number;
      costOfSales: number;
      ratingDistribution: Record<string, number>;
      cancelledCount: number;
      cancelledByType: { products: number; services: number };
      disputedCount: number;
      disputedByType: { products: number; services: number };
    };
    reviews: Array<{
      id: string;
      rating: number;
      comment: string;
      createdAt: string;
      transactionType: string;
      reviewerName: string;
    }>;
  };
};

type RevenuePoint = {
  period: string;
  product: number;
  service: number;
  revenue: number;
};
type ViewsTxPoint = {
  period: string;
  views: number;
  productTx: number;
  serviceTx: number;
  transactions: number;
};
type CostPoint = { period: string; costs: number };
type ProfitPoint = {
  period: string;
  revenue: number;
  costs: number;
  profit: number;
};
type Trends = {
  revenue: RevenuePoint[];
  viewsVsTransactions: ViewsTxPoint[];
  costs: CostPoint[];
  profit: ProfitPoint[];
};

type DemographicItem = { label: string; revenue: number; count: number };
type Demographics = {
  gender: DemographicItem[];
  ageGroup: DemographicItem[];
  employmentStatus: DemographicItem[];
  ethnicity: DemographicItem[];
  province: DemographicItem[];
};

function formatCurrency(value: number) {
  return `R${(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Turn a bucket timestamp ("2026-06-19 00:00:00+00") into a short axis label. */
function formatPeriod(period: string, groupBy: string) {
  const d = new Date(period);
  if (Number.isNaN(d.getTime())) return period;
  if (groupBy === "month") {
    return d.toLocaleDateString("en-ZA", { month: "short", year: "2-digit" });
  }
  return d.toLocaleDateString("en-ZA", { day: "numeric", month: "short" });
}

/** Compact currency for the Y axis, e.g. R1.2k. */
function formatCompactCurrency(value: number) {
  if (Math.abs(value) >= 1000) {
    return `R${(value / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })}k`;
  }
  return `R${value}`;
}

const revenueConfig = {
  product: { label: "Products", color: "#10b981" },
  service: { label: "Services", color: "#6366f1" },
} satisfies ChartConfig;

const viewsTxConfig = {
  views: { label: "Views", color: "#3b82f6" },
  productTx: { label: "Product sales", color: "#f59e0b" },
  serviceTx: { label: "Service sales", color: "#f97316" },
} satisfies ChartConfig;

const costConfig = {
  costs: { label: "Cost of sales", color: "#f43f5e" },
} satisfies ChartConfig;

const profitConfig = {
  profit: { label: "Profit", color: "#8b5cf6" },
} satisfies ChartConfig;

/** A single currency row inside a chart tooltip (swatch · label · amount). */
function CurrencyTooltipRow({
  name,
  color,
  value,
}: {
  name?: ReactNode;
  color?: string;
  value: number;
}) {
  return (
    <div className="flex flex-1 items-center justify-between gap-3">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
          style={{ backgroundColor: color }}
        />
        {name}
      </span>
      <span className="font-mono font-medium tabular-nums text-foreground">
        {formatCurrency(value)}
      </span>
    </div>
  );
}

function StarRating({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <span
          key={s}
          className={s <= rating ? "text-yellow-400" : "text-slate-200"}
        >
          ★
        </span>
      ))}
    </span>
  );
}

function HorizontalBar({
  label,
  value,
  max,
  count,
  colorClass,
}: {
  label: string;
  value: number;
  max: number;
  count: number;
  colorClass: string;
}) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="max-w-[55%] truncate font-medium">{label}</span>
        <span className="text-xs text-slate-500">
          {formatCurrency(value)} · {count} {count === 1 ? "buyer" : "buyers"}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all ${colorClass}`}
          style={{ width: `${Math.max(2, pct)}%` }}
        />
      </div>
    </div>
  );
}

function DemographicChart({
  title,
  data,
  colorClass,
}: {
  title: string;
  data: DemographicItem[];
  colorClass: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.revenue));

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-400">No data yet</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {data.map((item) => (
          <HorizontalBar
            key={item.label}
            label={item.label}
            value={item.revenue}
            max={max}
            count={item.count}
            colorClass={colorClass}
          />
        ))}
      </CardContent>
    </Card>
  );
}

export default function AnalyticsDashboardClient() {
  const [period, setPeriod] = useState("30days");
  const [groupBy, setGroupBy] = useState("day");
  const [analytics, setAnalytics] = useState<AnalyticsPayload["data"] | null>(
    null,
  );
  const [trends, setTrends] = useState<Trends | null>(null);
  const [demographics, setDemographics] = useState<Demographics | null>(null);
  const [loading, setLoading] = useState(true);

  const [costItems, setCostItems] = useState<
    Array<{ id: string; name: string; unit: string }>
  >([]);
  const [costEntries, setCostEntries] = useState<
    Array<{
      id: string;
      itemName: string;
      monthBucket: string;
      totalCost: string;
    }>
  >([]);

  const [newItemName, setNewItemName] = useState("");
  const [newItemUnit, setNewItemUnit] = useState("unit");
  const [selectedCostItemId, setSelectedCostItemId] = useState("");
  const [costPerUnit, setCostPerUnit] = useState("");
  const [quantity, setQuantity] = useState("");
  const [monthBucket, setMonthBucket] = useState(
    new Date().toISOString().slice(0, 7),
  );

  async function loadAnalytics() {
    setLoading(true);
    try {
      const [analyticsRes, trendsRes, costItemsRes, costEntriesRes, demoRes] =
        await Promise.all([
          fetch(`/api/analytics?period=${period}`),
          fetch(`/api/analytics/trends?period=${period}&groupBy=${groupBy}`),
          fetch(`/api/analytics/cost-items`),
          fetch(`/api/analytics/cost-entries`),
          fetch(`/api/analytics/demographics?period=${period}`),
        ]);

      const analyticsJson = (await analyticsRes.json()) as AnalyticsPayload;
      const trendsJson = await trendsRes.json();
      const itemsJson = await costItemsRes.json();
      const entriesJson = await costEntriesRes.json();
      const demoJson = await demoRes.json();

      setAnalytics(analyticsJson.data);
      setTrends(trendsJson.data);
      setCostItems(itemsJson.data || itemsJson.costItems || []);
      setCostEntries(entriesJson.data || []);
      setDemographics(demoJson.data || null);

      if (
        (itemsJson.data || itemsJson.costItems || [])[0] &&
        !selectedCostItemId
      ) {
        setSelectedCostItemId(
          (itemsJson.data || itemsJson.costItems || [])[0].id,
        );
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAnalytics();
  }, [period, groupBy]);

  const revenueData = trends?.revenue ?? [];
  const viewsTxData = trends?.viewsVsTransactions ?? [];
  const costData = trends?.costs ?? [];
  const profitData = trends?.profit ?? [];
  const hasRevenue = revenueData.some((p) => p.revenue !== 0);
  const hasViewsTx = viewsTxData.some(
    (p) => p.views !== 0 || p.transactions !== 0,
  );
  const hasCosts = costData.some((p) => p.costs !== 0);
  const hasProfit = profitData.some((p) => p.profit !== 0);

  async function addCostItem() {
    if (!newItemName.trim()) return;
    await fetch("/api/analytics/cost-items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newItemName, unit: newItemUnit }),
    });
    setNewItemName("");
    await loadAnalytics();
  }

  async function addCostEntry() {
    if (!selectedCostItemId || !costPerUnit || !quantity || !monthBucket)
      return;
    const entryDate = `${monthBucket}-01T00:00:00.000Z`;
    await fetch("/api/analytics/cost-entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        costItemId: selectedCostItemId,
        costPerUnit: Number(costPerUnit),
        quantity: Number(quantity),
        monthBucket,
        entryDate,
      }),
    });
    setCostPerUnit("");
    setQuantity("");
    await loadAnalytics();
  }

  if (loading) {
    return (
      <div className="py-10 text-sm text-slate-600">Loading analytics...</div>
    );
  }

  if (!analytics) {
    return (
      <div className="py-10 text-sm text-red-600">
        Could not load analytics.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header & Period Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Business Analytics</h1>
        <div className="flex flex-wrap gap-2">
          <Select
            value={period}
            onValueChange={(v) => {
              setPeriod(v);
              // "All time" with daily bars would render thousands of columns —
              // force monthly grouping so the chart stays usable.
              if (v === "all") setGroupBy("month");
            }}
          >
            <SelectTrigger className="w-32 sm:w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7days">Last 7 days</SelectItem>
              <SelectItem value="30days">Last 30 days</SelectItem>
              <SelectItem value="90days">Last 90 days</SelectItem>
              <SelectItem value="all">All time</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={groupBy}
            onValueChange={setGroupBy}
            disabled={period === "all"}
          >
            <SelectTrigger className="w-24 sm:w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Daily</SelectItem>
              <SelectItem value="week">Weekly</SelectItem>
              <SelectItem value="month">Monthly</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-7">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs sm:text-sm font-medium text-slate-500">Revenue</CardTitle>
          </CardHeader>
          <CardContent className="text-lg sm:text-2xl font-bold">
            {analytics.kpis.revenue > 0 ? formatCurrency(analytics.kpis.revenue) : <span className="text-sm text-slate-400">No sales yet</span>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs sm:text-sm font-medium text-slate-500">Profit</CardTitle>
          </CardHeader>
          <CardContent className="text-lg sm:text-2xl font-bold">
            {analytics.kpis.revenue > 0 ? formatCurrency(analytics.kpis.profit) : <span className="text-sm text-slate-400">No sales yet</span>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs sm:text-sm font-medium text-slate-500">Conversion Rate</CardTitle>
          </CardHeader>
          <CardContent className="text-lg sm:text-2xl font-bold">
            {analytics.kpis.totalViews > 0 ? `${analytics.kpis.conversionRate.toFixed(2)}%` : <span className="text-sm text-slate-400">No views yet</span>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs sm:text-sm font-medium text-slate-500">Response Rate</CardTitle>
          </CardHeader>
          <CardContent className="text-lg sm:text-2xl font-bold">
            {analytics.kpis.responseRate > 0 ? `${analytics.kpis.responseRate.toFixed(2)}%` : <span className="text-sm text-slate-400">No enquiries yet</span>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs sm:text-sm font-medium text-slate-500">Avg Rating</CardTitle>
          </CardHeader>
          <CardContent className="text-lg sm:text-2xl font-bold">
            {analytics.kpis.reviewCount > 0 ? `${analytics.kpis.averageRating.toFixed(2)} / 5` : <span className="text-sm text-slate-400">No reviews yet</span>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs sm:text-sm font-medium text-slate-500">Cancelled</CardTitle>
          </CardHeader>
          <CardContent>
            {analytics.kpis.cancelledCount > 0 ? (
              <div>
                <p className="text-lg sm:text-2xl font-bold text-red-600">{analytics.kpis.cancelledCount}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {analytics.kpis.cancelledByType.products}P · {analytics.kpis.cancelledByType.services}S
                </p>
              </div>
            ) : (
              <p className="text-lg sm:text-2xl font-bold text-slate-300">0</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs sm:text-sm font-medium text-slate-500">Disputes</CardTitle>
          </CardHeader>
          <CardContent>
            {analytics.kpis.disputedCount > 0 ? (
              <div>
                <p className="text-lg sm:text-2xl font-bold text-amber-600">{analytics.kpis.disputedCount}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {analytics.kpis.disputedByType.products}P · {analytics.kpis.disputedByType.services}S
                </p>
              </div>
            ) : (
              <p className="text-lg sm:text-2xl font-bold text-slate-300">0</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Trend Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Revenue Over Time — stacked product vs service */}
        <Card>
          <CardHeader>
            <CardTitle>Revenue Over Time</CardTitle>
            <p className="text-xs text-slate-500">
              Money received from completed product orders and service
              milestones, per {groupBy}.
            </p>
          </CardHeader>
          <CardContent>
            {hasRevenue ? (
              <ChartContainer
                config={revenueConfig}
                className="aspect-auto h-[240px] w-full"
              >
                <BarChart data={revenueData} margin={{ left: 4, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="period"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    minTickGap={24}
                    tickFormatter={(v) => formatPeriod(v, groupBy)}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={48}
                    tickFormatter={formatCompactCurrency}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(_, p) =>
                          formatPeriod(String(p?.[0]?.payload?.period), groupBy)
                        }
                        formatter={(value, name) => (
                          <CurrencyTooltipRow
                            name={revenueConfig[name as keyof typeof revenueConfig]?.label}
                            color={revenueConfig[name as keyof typeof revenueConfig]?.color}
                            value={Number(value)}
                          />
                        )}
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="product" stackId="rev" fill="var(--color-product)" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="service" stackId="rev" fill="var(--color-service)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            ) : (
              <p className="py-16 text-center text-sm text-slate-500">
                Not enough data yet
              </p>
            )}
          </CardContent>
        </Card>

        {/* Views vs Transactions — views bar beside stacked product/service sales */}
        <Card>
          <CardHeader>
            <CardTitle>Views vs Transactions</CardTitle>
            <p className="text-xs text-slate-500">
              Listing views compared with completed sales (products + services),
              per {groupBy}.
            </p>
          </CardHeader>
          <CardContent>
            {hasViewsTx ? (
              <ChartContainer
                config={viewsTxConfig}
                className="aspect-auto h-[240px] w-full"
              >
                <BarChart data={viewsTxData} margin={{ left: 4, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="period"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    minTickGap={24}
                    tickFormatter={(v) => formatPeriod(v, groupBy)}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={32}
                    allowDecimals={false}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(_, p) =>
                          formatPeriod(String(p?.[0]?.payload?.period), groupBy)
                        }
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="views" fill="var(--color-views)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="productTx" stackId="tx" fill="var(--color-productTx)" />
                  <Bar dataKey="serviceTx" stackId="tx" fill="var(--color-serviceTx)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            ) : (
              <p className="py-16 text-center text-sm text-slate-500">
                Not enough data yet
              </p>
            )}
          </CardContent>
        </Card>

        {/* Cost of Sales Over Time */}
        <Card>
          <CardHeader>
            <CardTitle>Cost of Sales Over Time</CardTitle>
            <p className="text-xs text-slate-500">
              Costs you logged below, per {groupBy}.
            </p>
          </CardHeader>
          <CardContent>
            {hasCosts ? (
              <ChartContainer
                config={costConfig}
                className="aspect-auto h-[240px] w-full"
              >
                <BarChart data={costData} margin={{ left: 4, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="period"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    minTickGap={24}
                    tickFormatter={(v) => formatPeriod(v, groupBy)}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={48}
                    tickFormatter={formatCompactCurrency}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(_, p) =>
                          formatPeriod(String(p?.[0]?.payload?.period), groupBy)
                        }
                        formatter={(value) => (
                          <CurrencyTooltipRow
                            name="Cost of sales"
                            color={costConfig.costs.color}
                            value={Number(value)}
                          />
                        )}
                      />
                    }
                  />
                  <Bar dataKey="costs" fill="var(--color-costs)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            ) : (
              <p className="py-16 text-center text-sm text-slate-500">
                No costs logged yet
              </p>
            )}
          </CardContent>
        </Card>

        {/* Profit Over Time */}
        <Card>
          <CardHeader>
            <CardTitle>Profit Over Time</CardTitle>
            <p className="text-xs text-slate-500">
              Revenue minus logged costs, per {groupBy}. Bars below the line are
              a loss.
            </p>
          </CardHeader>
          <CardContent>
            {hasProfit ? (
              <ChartContainer
                config={profitConfig}
                className="aspect-auto h-[240px] w-full"
              >
                <BarChart data={profitData} margin={{ left: 4, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="period"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    minTickGap={24}
                    tickFormatter={(v) => formatPeriod(v, groupBy)}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={48}
                    tickFormatter={formatCompactCurrency}
                  />
                  <ReferenceLine y={0} stroke="var(--border)" />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(_, p) =>
                          formatPeriod(String(p?.[0]?.payload?.period), groupBy)
                        }
                        formatter={(value) => (
                          <CurrencyTooltipRow
                            name="Profit"
                            color={profitConfig.profit.color}
                            value={Number(value)}
                          />
                        )}
                      />
                    }
                  />
                  <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                    {profitData.map((entry) => (
                      <Cell
                        key={entry.period}
                        fill={entry.profit >= 0 ? "#8b5cf6" : "#f43f5e"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ChartContainer>
            ) : (
              <p className="py-16 text-center text-sm text-slate-500">
                Not enough data yet
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Reviews Section */}
      <div>
        <h2 className="mb-4 text-lg font-semibold">Reviews</h2>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {/* Rating Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Rating Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 p-4 text-center">
                  <p className="text-3xl font-bold">
                    {analytics.kpis.averageRating.toFixed(1)}
                  </p>
                  <StarRating rating={Math.round(analytics.kpis.averageRating)} />
                  <p className="mt-1 text-xs text-slate-500">
                    {analytics.kpis.reviewCount} {analytics.kpis.reviewCount === 1 ? "review" : "reviews"}
                  </p>
                </div>
                <div className="space-y-1.5">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const value = Number(
                      (analytics.kpis.ratingDistribution as Record<number, number>)?.[star] || 0,
                    );
                    const max = Math.max(
                      1,
                      ...Object.values(analytics.kpis.ratingDistribution || {}).map(Number),
                    );
                    return (
                      <div key={star} className="flex items-center gap-2 text-sm">
                        <span className="w-8 text-right text-xs text-slate-500">{star}★</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-yellow-400"
                            style={{ width: `${(value / max) * 100}%` }}
                          />
                        </div>
                        <span className="w-5 text-right text-xs">{value}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recent Reviews List */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Reviews</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 overflow-y-auto max-h-80">
              {(analytics.reviews || []).length === 0 ? (
                <p className="text-sm text-slate-400">No reviews yet.</p>
              ) : (
                (analytics.reviews || []).map((review) => (
                  <div key={review.id} className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium leading-none">
                          {review.reviewerName || "Anonymous"}
                        </p>
                        <StarRating rating={review.rating} />
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-600">
                          {review.transactionType}
                        </span>
                        <span className="text-xs text-slate-400">
                          {new Date(review.createdAt).toLocaleDateString("en-ZA", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </div>
                    </div>
                    {review.comment && (
                      <p className="text-sm text-slate-600">{review.comment}</p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Accounting / Revenue by Demographics */}
      <div>
        <h2 className="mb-1 text-lg font-semibold">Customer Demographics</h2>
        <p className="mb-4 text-sm text-slate-500">
          Revenue breakdown by buyer profile — based on information customers
          submit when creating their account.
        </p>
        {!demographics ? (
          <p className="text-sm text-slate-400">Could not load demographics.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <DemographicChart
              title="Revenue by Gender"
              data={demographics.gender}
              colorClass="bg-violet-500"
            />
            <DemographicChart
              title="Revenue by Age Group"
              data={demographics.ageGroup}
              colorClass="bg-blue-500"
            />
            <DemographicChart
              title="Revenue by Employment Status"
              data={demographics.employmentStatus}
              colorClass="bg-emerald-500"
            />
            <DemographicChart
              title="Revenue by Ethnicity"
              data={demographics.ethnicity}
              colorClass="bg-amber-500"
            />
            <DemographicChart
              title="Revenue by Province"
              data={demographics.province}
              colorClass="bg-rose-500"
            />
          </div>
        )}
      </div>

      {/* Cost of Sales Tracker */}
      <div>
        <h2 className="mb-4 text-lg font-semibold">Cost of Sales</h2>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              <Input
                placeholder="New cost item (e.g. Fuel)"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
              />
              <Input
                placeholder="Unit (e.g. litre)"
                value={newItemUnit}
                onChange={(e) => setNewItemUnit(e.target.value)}
              />
              <Button onClick={() => void addCostItem()}>Add Cost Item</Button>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
              <Select
                value={selectedCostItemId}
                onValueChange={setSelectedCostItemId}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Cost item" />
                </SelectTrigger>
                <SelectContent>
                  {costItems.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name} ({item.unit})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder="Cost per unit"
                value={costPerUnit}
                onChange={(e) => setCostPerUnit(e.target.value)}
              />
              <Input
                placeholder="Quantity"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
              <Input
                type="month"
                value={monthBucket}
                onChange={(e) => setMonthBucket(e.target.value)}
              />
              <Button onClick={() => void addCostEntry()}>
                Submit Monthly Cost
              </Button>
            </div>

            <div className="overflow-x-auto -mx-6 px-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Month</TableHead>
                    <TableHead className="text-right">Total Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {costEntries.slice(0, 8).map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>{entry.itemName}</TableCell>
                      <TableCell>{entry.monthBucket}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(Number(entry.totalCost || 0))}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
