import * as z from "zod";

// Review submission validation (buyer-only in v1)
export const reviewSchema = z.object({
  transactionType: z.enum(["product", "service"], {
    error: 'Transaction type must be "product" or "service"',
  }),
  transactionId: z.string().uuid("Invalid transaction ID"),
  rating: z
    .number()
    .min(0.5, "Rating minimum is 0.5")
    .max(5, "Rating maximum is 5")
    .refine((v) => v % 0.5 === 0, { message: "Rating must be a multiple of 0.5" }),
  comment: z
    .string()
    .max(1000, "Comment must be under 1000 characters")
    .optional()
    .default(""),
});

// Review filter for analytics
export const reviewFilterSchema = z.object({
  businessId: z.string().uuid(),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  minRating: z.number().int().min(1).max(5).optional(),
});

export type Review = z.infer<typeof reviewSchema>;
export type ReviewFilter = z.infer<typeof reviewFilterSchema>;
