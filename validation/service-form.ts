import { z } from "zod";

export const serviceFormFieldTypeSchema = z.enum([
  "text",
  "textarea",
  "select",
  "multiselect",
  "checkbox",
  "number",
  "date",
]);

export const serviceFormFieldSchema = z.object({
  id: z.string().uuid().optional(),
  fieldKey: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-zA-Z0-9_]+$/),
  label: z.string().trim().min(1).max(120),
  fieldType: serviceFormFieldTypeSchema,
  placeholder: z.string().max(240).optional().default(""),
  options: z.array(z.string().trim().min(1).max(120)).default([]),
  required: z.boolean().default(false),
  displayOrder: z.number().int().min(0).default(0),
});

export const upsertServiceFormSchema = z.object({
  sectionId: z.string().uuid(),
  title: z.string().trim().min(3).max(160),
  description: z.string().max(1000).optional().default(""),
  fields: z.array(serviceFormFieldSchema).min(1).max(50),
});

export const submitServiceFormSchema = z.object({
  conversationId: z.string().uuid(),
  formId: z.string().uuid(),
  responses: z.array(
    z.object({
      fieldId: z.string().uuid().optional(),
      fieldKey: z.string().trim().min(2).max(64),
      value: z.string().max(5000).optional().default(""),
      values: z.array(z.string().max(5000)).optional().default([]),
    }),
  ),
});

export const submitServiceFormAndStartConversationSchema = z.object({
  listingId: z.string().uuid(),
  sectionId: z.string().uuid().optional(),
  formId: z.string().uuid(),
  responses: z.array(
    z.object({
      fieldId: z.string().uuid().optional(),
      fieldKey: z.string().trim().min(2).max(64),
      value: z.string().max(5000).optional().default(""),
      values: z.array(z.string().max(5000)).optional().default([]),
    }),
  ),
});

export type UpsertServiceFormInput = z.infer<typeof upsertServiceFormSchema>;
export type SubmitServiceFormInput = z.infer<typeof submitServiceFormSchema>;
export type SubmitServiceFormAndStartConversationInput = z.infer<
  typeof submitServiceFormAndStartConversationSchema
>;
