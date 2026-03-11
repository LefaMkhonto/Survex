import { z } from "zod";

export const listingSchema = z.object({
  business_section_id: z.string().uuid({ message: "Please select a section" }),
  title: z
    .string()
    .min(3, { message: "Item name must be at least 3 characters" })
    .max(150, { message: "Item name must not exceed 150 characters" }),
  type: z
    .enum(["product", "service"], {
      message: "Please select item type (product or service)",
    })
    .default("product"),
  description: z
    .string()
    .min(10, { message: "Description must be at least 10 characters" })
    .max(1000, { message: "Description must not exceed 1000 characters" }),
  price: z
    .string()
    .refine((val) => !isNaN(parseFloat(val)), {
      message: "Price must be a valid number",
    })
    .refine((val) => parseFloat(val) >= 0, {
      message: "Price must be 0 or greater",
    }),
  image_url: z.string().default(""),
  availability: z.boolean().default(true),
  preparation_time: z.string().default(""),
});

export type Listing = z.infer<typeof listingSchema>;
