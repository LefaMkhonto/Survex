import { z } from "zod";

export const businessOnboardingSchema = z
  .object({
    name: z
      .string()
      .min(2, { message: "Business name must be at least 2 characters" })
      .max(100, { message: "Business name must not exceed 100 characters" }),
    categories: z
      .array(z.string())
      .min(1, { message: "Please select at least one category" })
      .max(5, { message: "You can select up to 5 categories" }),
    description: z
      .string()
      .min(10, { message: "Description must be at least 10 characters" })
      .max(500, { message: "Description must not exceed 500 characters" }),
    logo_url: z.string().min(1, { message: "Please upload a logo image" }),
    header_image: z
      .string()
      .min(1, { message: "Please upload a header image" }),
    city: z
      .string()
      .max(100, { message: "City must not exceed 100 characters" })
      .optional(),
    suburb: z
      .string()
      .max(100, { message: "Suburb must not exceed 100 characters" })
      .optional(),
    province: z
      .string()
      .max(100, { message: "Province must not exceed 100 characters" })
      .optional(),
    delivery: z.boolean(),
    deliveryFee: z
      .string()
      .refine((val) => val === "" || !isNaN(parseFloat(val)), {
        message: "Delivery fee must be a valid number",
      })
      .refine((val) => val === "" || parseFloat(val) >= 0, {
        message: "Delivery fee must be 0 or greater",
      })
      .optional(),
    conditional_delivery: z.boolean().optional(),
    delivery_price_threshold: z
      .string()
      .refine((val) => val === "" || !isNaN(parseFloat(val)), {
        message: "Delivery threshold must be a valid number",
      })
      .refine((val) => val === "" || parseFloat(val) > 0, {
        message: "Delivery threshold must be greater than 0",
      })
      .optional(),
    delivery_discount_percentage: z
      .string()
      .refine((val) => val === "" || !isNaN(parseFloat(val)), {
        message: "Discount percentage must be a valid number",
      })
      .refine(
        (val) => val === "" || (parseFloat(val) >= 0 && parseFloat(val) <= 100),
        {
          message: "Discount percentage must be between 0 and 100",
        },
      )
      .optional(),
  })
  .refine(
    (data) => {
      if (data.delivery && (!data.deliveryFee || data.deliveryFee === "")) {
        return false;
      }
      return true;
    },
    {
      message: "Delivery fee is required when delivery is enabled",
      path: ["deliveryFee"],
    },
  )
  .refine(
    (data) => {
      if (
        data.conditional_delivery &&
        (!data.delivery_price_threshold || data.delivery_price_threshold === "")
      ) {
        return false;
      }
      return true;
    },
    {
      message:
        "Delivery threshold is required when conditional delivery is enabled",
      path: ["delivery_price_threshold"],
    },
  )
  .refine(
    (data) => {
      if (
        data.conditional_delivery &&
        (!data.delivery_discount_percentage ||
          data.delivery_discount_percentage === "")
      ) {
        return false;
      }
      return true;
    },
    {
      message:
        "Discount percentage is required when conditional delivery is enabled",
      path: ["delivery_discount_percentage"],
    },
  );

export type BusinessOnboarding = z.infer<typeof businessOnboardingSchema>;
