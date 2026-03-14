import * as z from "zod";

export const customerOnboardingSchema = z.object({
  birthdate: z.string().optional().or(z.literal("")),
  gender: z.string().optional().or(z.literal("")),
  ethnicity: z.string().optional().or(z.literal("")),
  employment_status: z.string().optional().or(z.literal("")),
  street: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  town: z.string().optional().or(z.literal("")),
  province: z.string().optional().or(z.literal("")),
  postalCode: z.string().optional().or(z.literal("")),
});
