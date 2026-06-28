import { z } from "zod";

export const completeProfileSchema = z.object({
  name: z
    .string()
    .min(1, { message: "Please fill in a name" })
    .max(25, { message: "Must contain a maximum of 25 characters" }),
  surname: z
    .string()
    .min(1, { message: "Please fill in a surname" })
    .max(25, { message: "Must contain a maximum of 25 characters" }),
  phone_number: z
    .string()
    .refine((num) => num.length === 10, {
      message: "Your phone number must be 10 digits long",
    })
    .refine((num) => !isNaN(parseFloat(num)), {
      message: "A number is required",
    }),
});
