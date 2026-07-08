import { z } from "zod";
import { isAllowedAttachmentMime, MAX_ATTACHMENT_BYTES } from "@/src/lib/storage";

export const conversationParticipantRoleSchema = z.enum([
  "CUSTOMER",
  "BUSINESS",
]);

export const createServiceConversationSchema = z.object({
  listingId: z.string().uuid(),
});

const DATA_URL_PATTERN = /^data:([^;]+);base64,([\s\S]+)$/;

export const messageAttachmentSchema = z
  .object({
    dataUrl: z.string(),
    name: z.string().trim().min(1).max(255),
  })
  .superRefine((value, ctx) => {
    const match = value.dataUrl.match(DATA_URL_PATTERN);

    if (!match) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dataUrl"],
        message: "Invalid attachment data",
      });
      return;
    }

    const [, mimeType, base64Data] = match;

    if (!isAllowedAttachmentMime(mimeType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dataUrl"],
        message: `Unsupported attachment type: ${mimeType}`,
      });
      return;
    }

    const approximateBytes = Math.floor((base64Data.length * 3) / 4);
    if (approximateBytes > MAX_ATTACHMENT_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dataUrl"],
        message: "Attachment exceeds the 10MB size limit",
      });
    }
  });

export const sendServiceMessageSchema = z
  .object({
    conversationId: z.string().uuid(),
    body: z
      .string()
      .trim()
      .max(5000, { message: "Message is too long" })
      .default(""),
    attachments: z.array(messageAttachmentSchema).max(5).default([]),
  })
  .superRefine((values, ctx) => {
    if (!values.body.trim() && values.attachments.length === 0) {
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

export type MessageAttachmentInput = z.infer<typeof messageAttachmentSchema>;
export type SendServiceMessageInput = z.infer<typeof sendServiceMessageSchema>;
