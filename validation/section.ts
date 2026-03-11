import { z } from "zod";

export const sectionSchema = z.object({
  subcategory: z.string().min(1, { message: "Please select a subcategory" }),
  name: z
    .string()
    .min(3, { message: "Section name must be at least 3 characters" })
    .max(100, { message: "Section name must not exceed 100 characters" }),
  description: z
    .string()
    .max(500, { message: "Description must not exceed 500 characters" })
    .default(""),
  type: z.string().default("menu"),
});

export type Section = z.infer<typeof sectionSchema>;
