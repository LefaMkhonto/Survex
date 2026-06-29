import { z } from "zod";

export const resetSchema = z.object({
  Email: z.string().email({ message: "Please type in a valid email" }),
});

export const newPasswordSchema = z.object({
  Password: z.string().min(8, { message: "Minimum of 8 characters required" }),
});
