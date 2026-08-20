import { z } from "zod";

export const quoteStatusSchema = z.enum([
  "pending",
  "accepted",
  "declined",
  "expired",
  "payment_failed",
  "TERMINATED",
]);

export const quoteLineItemSchema = z.object({
  description: z.string().trim().min(1).max(500),
  amount: z.number().nonnegative().optional(),
  quantity: z.number().positive().optional(),
  unitPrice: z.number().nonnegative().optional(),
  displayOrder: z.number().int().min(0).default(0),
});

export const quoteMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1000).optional().default(""),
  percentage: z.number().min(0).max(100).optional(),
  amount: z
    .number()
    .min(50, "Milestone amount must be at least R50")
    .optional(),
  expectedDate: z.string().datetime().optional(),
  displayOrder: z.number().int().min(0).default(0),
});

export const createQuoteSchema = z.object({
  conversationId: z.string().uuid(),
  notes: z.string().max(4000).optional().default(""),
  terms: z.string().max(4000).optional().default(""),
  lineItems: z.array(quoteLineItemSchema).min(1).max(100),
  milestones: z.array(quoteMilestoneSchema).min(1).max(20),
  scheduledStart: z.string().datetime().optional(),
  scheduledEnd: z.string().datetime().optional(),
});

export const respondToQuoteSchema = z.object({
  quoteId: z.string().uuid(),
  action: z.enum(["ACCEPT", "DECLINE", "REQUEST_CHANGES"]),
  message: z.string().trim().max(5000).optional().default(""),
});

export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;
export type RespondToQuoteInput = z.infer<typeof respondToQuoteSchema>;
