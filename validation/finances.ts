import { z } from "zod";

export const updateAccountSchema = z.object({
  givenName: z.string().min(1).optional(),
  familyName: z.string().min(1).optional(),
  accountNumber: z.string().min(1).optional(),
  accountType: z.enum(["CHEQUE", "SAVINGS", "TRANSMISSION"]).optional(),
  bank: z.enum([
    "ABSA",
    "FNB",
    "NEDBANK",
    "STANDARD_BANK",
    "CAPITEC",
    "TYMEBANK",
    "INVESTEC",
    "AFRICAN_BANK",
  ]).optional(),
});

export const withdrawSchema = z.object({
  amount: z.coerce.number().positive(),
});

export type UpdateAccountValues = z.infer<typeof updateAccountSchema>;
export type WithdrawValues = z.infer<typeof withdrawSchema>;
