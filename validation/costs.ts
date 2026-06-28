import * as z from "zod";

// Cost item creation/update validation
export const costItemSchema = z.object({
  name: z.string().min(1, "Cost item name is required").max(255),
  unit: z.string().min(1, "Unit is required").max(100), // e.g., "kg", "unit", "litre"
  defaultCost: z.number().positive("Default cost must be positive").optional(),
});

// Cost entry submission validation
export const costEntrySchema = z.object({
  costItemId: z.string().uuid("Invalid cost item ID"),
  costPerUnit: z
    .number()
    .positive("Cost per unit must be positive")
    .multipleOf(0.01, "Cost must be valid currency"),
  quantity: z
    .number()
    .positive("Quantity must be positive")
    .multipleOf(0.01, "Quantity must have up to 2 decimal places"),
  entryDate: z.string().datetime("Invalid entry date").optional(), // defaults to now
  monthBucket: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Invalid month format (YYYY-MM)"), // YYYY-MM for the month
});

// Cost filter validation (for querying costs)
export const costFilterSchema = z.object({
  businessId: z.string().uuid(),
  startMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Invalid start month (YYYY-MM)")
    .optional(),
  endMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Invalid end month (YYYY-MM)")
    .optional(),
  costItemId: z.string().uuid().optional(),
});

export type CostItem = z.infer<typeof costItemSchema>;
export type CostEntry = z.infer<typeof costEntrySchema>;
export type CostFilter = z.infer<typeof costFilterSchema>;
