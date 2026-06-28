import * as z from "zod";

// Date range filter validation
export const analyticsDateFilterSchema = z.object({
  period: z.enum(["7days", "30days", "90days", "custom"]),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  groupBy: z.enum(["day", "week", "month"]).default("day"),
});

// Analytics metrics request validation
export const analyticsMetricsRequestSchema = z.object({
  businessId: z.string().uuid(),
  dateFilter: analyticsDateFilterSchema,
});

// Analytics filters (used in dashboard queries)
export const analyticsFiltersSchema = z.object({
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  groupBy: z.enum(["day", "week", "month"]).default("month"),
  period: z
    .enum(["7days", "30days", "90days", "custom", "all"])
    .default("30days"),
});

export type AnalyticDateFilter = z.infer<typeof analyticsDateFilterSchema>;
export type AnalyticsMetricsRequest = z.infer<
  typeof analyticsMetricsRequestSchema
>;
export type AnalyticsFilters = z.infer<typeof analyticsFiltersSchema>;
