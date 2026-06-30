import { z } from "zod";

export const listingSectionTypeSchema = z.enum(["product", "service"]);

const baseImagesSchema = z.array(z.string()).max(10).default([]);

const customizationOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  priceAdjustment: z.string().default("0"),
});

const customizationGroupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  selectionType: z.enum(["single", "multiple"]),
  required: z.boolean().default(false),
  options: z.array(customizationOptionSchema).default([]),
});

const listingNameSchema = z
  .string()
  .min(3, { message: "Item name must be at least 3 characters" })
  .max(150, { message: "Item name must not exceed 150 characters" });

const listingDescriptionSchema = z
  .string()
  .min(10, { message: "Description must be at least 10 characters" })
  .max(4000, { message: "Description must not exceed 4000 characters" });

const currencyStringSchema = z
  .string()
  .refine((val) => val.trim() !== "" && !Number.isNaN(Number(val)), {
    message: "Price must be a valid number",
  })
  .refine((val) => Number(val) >= 0, {
    message: "Price must be 0 or greater",
  });

export const serviceListingSchema = z
  .object({
    business_section_id: z
      .string()
      .uuid({ message: "Please select a section" }),
    name: listingNameSchema,
    description: listingDescriptionSchema,
    images: baseImagesSchema,
    pricingType: z.enum(["rate", "from", "quote"]),
    rateAmount: z.string().default(""),
    rateUnit: z.string().default(""),
    priceFrom: z.string().default(""),
    availability: z.boolean().default(true),
  })
  .superRefine((values, ctx) => {
    if (values.pricingType === "rate") {
      if (!values.rateAmount.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["rateAmount"],
          message: "Rate amount is required for rate-based pricing",
        });
      }

      if (!values.rateUnit.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["rateUnit"],
          message: "Rate unit is required for rate-based pricing",
        });
      }
    }

    if (values.pricingType === "from" && !values.priceFrom.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["priceFrom"],
        message: "Price from is required for starting-from pricing",
      });
    }
  });

export const productListingSchema = z.object({
  business_section_id: z.string().uuid({ message: "Please select a section" }),
  name: listingNameSchema,
  description: listingDescriptionSchema,
  images: baseImagesSchema,
  basePrice: currencyStringSchema,
  customisationGroups: z.array(customizationGroupSchema).default([]),
  availability: z.boolean().default(true),
});

export type ServiceListingInput = z.infer<typeof serviceListingSchema>;
export type ProductListingInput = z.infer<typeof productListingSchema>;
export type CustomisationGroupInput = z.infer<typeof customizationGroupSchema>;
