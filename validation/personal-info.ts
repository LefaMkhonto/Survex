import { z } from "zod";

export const personalInfoSchema = z.object({
  name: z
    .string()
    .min(1, { message: "Name is required" })
    .max(25, { message: "Max 25 characters" }),
  surname: z
    .string()
    .min(1, { message: "Surname is required" })
    .max(25, { message: "Max 25 characters" }),
  phone_number: z
    .string()
    .refine((v) => v.length === 10, { message: "Must be 10 digits" })
    .refine((v) => !isNaN(Number(v)), { message: "Digits only" }),
});
