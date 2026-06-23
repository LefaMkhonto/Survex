"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updateAccountSchema, withdrawSchema } from "@/validation/finances";
import type { UpdateAccountValues, WithdrawValues } from "@/validation/finances";
import { updateTradeSafeAccount, withdrawFunds } from "@/actions/finances";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface BankAccount {
  accountNumber: string;
  accountType: string;
  bank: string;
  bankName: string;
  branchCode: string;
}

interface FinancesClientProps {
  tokenId: string;
  givenName: string;
  familyName: string;
  balance: number;
  bankAccount: BankAccount | null;
}

export default function FinancesClient({
  givenName,
  familyName,
  balance,
  bankAccount,
}: FinancesClientProps) {
  const [updateFeedback, setUpdateFeedback] = useState<{ success?: string; error?: string } | null>(null);
  const [withdrawFeedback, setWithdrawFeedback] = useState<{ success?: string; error?: string } | null>(null);

  const updateForm = useForm<UpdateAccountValues>({
    resolver: zodResolver(updateAccountSchema),
    defaultValues: {
      givenName: givenName,
      familyName: familyName,
      accountNumber: bankAccount?.accountNumber ?? "",
      accountType: (bankAccount?.accountType as UpdateAccountValues["accountType"]) ?? undefined,
      bank: (bankAccount?.bank as UpdateAccountValues["bank"]) ?? undefined,
    },
  });

  const withdrawForm = useForm<WithdrawValues, unknown, WithdrawValues>({
    resolver: zodResolver(withdrawSchema) as never,
    defaultValues: {
      amount: 0,
    },
  });

  async function onUpdateSubmit(values: UpdateAccountValues) {
    setUpdateFeedback(null);
    const result = await updateTradeSafeAccount(values);
    setUpdateFeedback(result);
    setTimeout(() => setUpdateFeedback(null), 4000);
  }

  async function onWithdrawSubmit(values: WithdrawValues) {
    setWithdrawFeedback(null);
    const result = await withdrawFunds(values);
    setWithdrawFeedback(result);
    setTimeout(() => setWithdrawFeedback(null), 4000);
    if (result.success) {
      withdrawForm.reset();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Finances</h1>

      {/* Balance stat card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <p className="text-xs text-slate-500 mb-1">Available Balance</p>
        <p className="text-3xl font-bold text-slate-900">R{balance.toFixed(2)}</p>
      </div>

      {/* Card 1 — Account Details (read-only) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="font-semibold text-slate-900 mb-4">Account Details</h2>
        {bankAccount ? (
          <div className="space-y-3">
            <div>
              <p className="text-xs text-slate-500">Given Name</p>
              <p className="text-sm text-slate-900">{givenName || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Family Name</p>
              <p className="text-sm text-slate-900">{familyName || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Bank</p>
              <p className="text-sm text-slate-900">{bankAccount.bankName || bankAccount.bank}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Account Number</p>
              <p className="text-sm text-slate-900">{bankAccount.accountNumber}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Account Type</p>
              <p className="text-sm text-slate-900">{bankAccount.accountType}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Branch Code</p>
              <p className="text-sm text-slate-900">{bankAccount.branchCode}</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500">No bank account linked</p>
        )}
      </div>

      {/* Card 2 — Update Account Details */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="font-semibold text-slate-900 mb-4">Update Account Details</h2>
        <Form {...updateForm}>
          <form onSubmit={updateForm.handleSubmit(onUpdateSubmit)} className="space-y-4">
            <FormField
              control={updateForm.control}
              name="givenName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Given Name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={updateForm.control}
              name="familyName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Family Name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={updateForm.control}
              name="accountNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Account Number</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={updateForm.control}
              name="accountType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Account Type</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select account type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="CHEQUE">Cheque</SelectItem>
                      <SelectItem value="SAVINGS">Savings</SelectItem>
                      <SelectItem value="TRANSMISSION">Transmission</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={updateForm.control}
              name="bank"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bank</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select bank" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="ABSA">ABSA</SelectItem>
                      <SelectItem value="FNB">FNB</SelectItem>
                      <SelectItem value="NEDBANK">Nedbank</SelectItem>
                      <SelectItem value="STANDARD_BANK">Standard Bank</SelectItem>
                      <SelectItem value="CAPITEC">Capitec</SelectItem>
                      <SelectItem value="TYMEBANK">TymeBank</SelectItem>
                      <SelectItem value="INVESTEC">Investec</SelectItem>
                      <SelectItem value="AFRICAN_BANK">African Bank</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type="submit" disabled={updateForm.formState.isSubmitting}>
              {updateForm.formState.isSubmitting ? "Updating…" : "Update Details"}
            </Button>

            {updateFeedback?.success && (
              <p className="text-sm text-emerald-600">{updateFeedback.success}</p>
            )}
            {updateFeedback?.error && (
              <p className="text-sm text-red-600">{updateFeedback.error}</p>
            )}
          </form>
        </Form>
      </div>

      {/* Card 3 — Withdraw Funds */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="font-semibold text-slate-900 mb-1">Withdraw Funds</h2>
        <p className="text-xs text-slate-500 mb-4">Available: R{balance.toFixed(2)}</p>
        <Form {...withdrawForm}>
          <form onSubmit={withdrawForm.handleSubmit(onWithdrawSubmit)} className="space-y-4">
            <FormField
              control={withdrawForm.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    <Label>Amount</Label>
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0.01}
                      step={0.01}
                      placeholder="0.00"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type="submit" disabled={withdrawForm.formState.isSubmitting}>
              {withdrawForm.formState.isSubmitting ? "Processing…" : "Withdraw"}
            </Button>

            {withdrawFeedback?.success && (
              <p className="text-sm text-emerald-600">{withdrawFeedback.success}</p>
            )}
            {withdrawFeedback?.error && (
              <p className="text-sm text-red-600">{withdrawFeedback.error}</p>
            )}
          </form>
        </Form>
      </div>
    </div>
  );
}
