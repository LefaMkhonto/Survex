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
  type: z.enum(["product", "service"], {
    message: "Please select whether this section is for products or services",
  }),
});

export type Section = z.infer<typeof sectionSchema>;
