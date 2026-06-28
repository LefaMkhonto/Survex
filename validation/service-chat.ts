import { z } from "zod";

export const conversationParticipantRoleSchema = z.enum([
  "CUSTOMER",
  "BUSINESS",
]);

export const createServiceConversationSchema = z.object({
  listingId: z.string().uuid(),
});

export const sendServiceMessageSchema = z
  .object({
    conversationId: z.string().uuid(),
    body: z
      .string()
      .trim()
      .max(5000, { message: "Message is too long" })
      .default(""),
    imageDataUrls: z.array(z.string()).max(5).default([]),
  })
  .superRefine((values, ctx) => {
    if (!values.body.trim() && values.imageDataUrls.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["body"],
        message: "Message cannot be empty",
      });
    }
  });

export type CreateServiceConversationInput = z.infer<
  typeof createServiceConversationSchema
>;

export type SendServiceMessageInput = z.infer<typeof sendServiceMessageSchema>;
