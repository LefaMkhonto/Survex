# Finances / Wallet Pages — Design Spec

**Date:** 2026-06-23  
**Status:** Approved

## Overview

Add a Finances page to both the business dashboard (`/dashboard/finances`) and the customer dashboard (`/customer-dashboard/finances`). Each page exposes three functions: view TradeSafe account details, update those details, and withdraw funds. Both pages share the same Approach A pattern used throughout the codebase: RSC page for server-side data loading → client component for interactivity → server actions for mutations.

---

## Architecture

### New files

| File | Purpose |
|------|---------|
| `actions/finances.ts` | Two server actions: `updateTradeSafeAccount`, `withdrawFunds` |
| `validation/finances.ts` | Zod schemas for both forms |
| `app/dashboard/finances/page.tsx` | Business RSC page |
| `components/dashboard/finances/FinancesClient.tsx` | Business client component |
| `app/customer-dashboard/finances/page.tsx` | Customer RSC page |
| `components/dashboard/finances/CustomerFinancesClient.tsx` | Customer client component |

### Modified files

| File | Change |
|------|--------|
| `app/dashboard/layout.tsx` | Add Finances nav item |
| `app/customer-dashboard/layout.tsx` | Add Finances nav item |
| `components/dashboard/Sidebar.tsx` | Add `wallet: Wallet` to `ICON_MAP` |

---

## Data Flow

### RSC page (both dashboards, same pattern)

1. Get authenticated user via `createClient().auth.getUser()` — redirect `/login` if missing.
2. Query `profiles` for `tradesafe_token` by user ID using Drizzle.
3. If token is empty string or null → render error card: "No TradeSafe account linked — contact support."
4. Call `getClientToken(tradesafe_token)` — on failure render error card with caught message.
5. Pass typed props to the client component: `tokenId`, `givenName`, `familyName`, `bankAccount` (accountNumber, accountType, bank, bankName, branchCode), `balance`.

### Server actions (`actions/finances.ts`)

Both actions:
- Use `"use server"` directive.
- Get Supabase user via `createClient().auth.getUser()`.
- Look up `profiles.tradesafe_token` from the DB.
- Call the existing GraphQL helper.
- Return `{ success?: string; error?: string }`.

**`updateTradeSafeAccount(values)`**
- Validates with `updateAccountSchema` (Zod).
- Calls `updateToken({ id: tradesafe_token, ...values })` from `@/src/graphql/mutations/update-client-token`.

**`withdrawFunds(values)`**
- Validates with `withdrawSchema` (Zod): amount must be > 0.
- Calls `tokenAccountWithdraw({ id: tradesafe_token, value: amount })` from `@/src/graphql/mutations/token-account-withdraw`.
- Note: balance enforcement is advisory on the client side; TradeSafe will reject if insufficient funds.

---

## Validation Schemas (`validation/finances.ts`)

```ts
// updateAccountSchema
{
  givenName: z.string().min(1).optional(),
  familyName: z.string().min(1).optional(),
  accountNumber: z.string().min(1).optional(),
  accountType: z.enum(["CHEQUE", "SAVINGS", "TRANSMISSION"]).optional(),
  bank: z.enum([
    "ABSA", "FNB", "NEDBANK", "STANDARD_BANK",
    "CAPITEC", "TYMEBANK", "INVESTEC", "AFRICAN_BANK"
  ]).optional(),
}

// withdrawSchema
{
  amount: z.coerce.number().positive(),
}
```

---

## Component Structure

### `FinancesClient` / `CustomerFinancesClient`

Three stacked cards, no tabs.

**Card 1 — Account Details (read-only)**
- Displays: given name, family name, bank name, account number, account type, branch code.
- Balance displayed prominently at top of page as a stat card.
- Data sourced from RSC props (no client-side fetch needed).

**Card 2 — Update Account Details**
- `react-hook-form` + Zod resolver.
- Fields: given name, family name (text inputs), account number (text input), account type (select: CHEQUE | SAVINGS | TRANSMISSION), bank (select: ABSA, FNB, NEDBANK, STANDARD_BANK, CAPITEC, TYMEBANK, INVESTEC, AFRICAN_BANK).
- On submit: calls `updateTradeSafeAccount` server action.
- Inline success/error message below the submit button — no page redirect.

**Card 3 — Withdraw Funds**
- Shows current balance (`R{balance}`) at card top.
- Single amount input (numeric).
- On submit: calls `withdrawFunds` server action.
- Inline success/error feedback.

---

## Styling

Both pages use the same design tokens as the rest of the dashboards:
- Cards: `bg-white rounded-xl border border-slate-200 p-5`
- Page wrapper: `max-w-7xl mx-auto p-6 space-y-6`
- Section headings: `font-semibold text-slate-900`
- Success feedback: `text-emerald-600 text-sm`
- Error feedback: `text-red-600 text-sm`

The two pages are visually identical except for the page heading and the enclosing layout route.

---

## Navigation

Add to business dashboard nav (in `app/dashboard/layout.tsx`):
```ts
{ href: "/dashboard/finances", icon: "wallet", label: "Finances" }
```

Add to customer dashboard nav (in `app/customer-dashboard/layout.tsx`):
```ts
{ href: "/customer-dashboard/finances", icon: "wallet", label: "Finances" }
```

Add to `Sidebar.tsx` `ICON_MAP`:
```ts
wallet: Wallet  // from lucide-react
```

---

## Error States

| Scenario | Handling |
|----------|---------|
| No `tradesafe_token` on profile | Error card on RSC page: "No TradeSafe account linked" |
| `getClientToken` throws | Error card on RSC page with caught error message |
| Form validation fails | `react-hook-form` inline field errors |
| Server action returns `error` | Inline error message below form submit button |
| Server action returns `success` | Inline success message below form submit button |

---

## Constraints

- Do not modify `src/db/schema.ts`.
- Do not touch escrow, webhook, order, or quote logic.
- Use only existing GraphQL helpers (`getClientToken`, `updateToken`, `tokenAccountWithdraw`).
- The TradeSafe client (`getTradeSafeClient`) is only called server-side — never exposed to the client.
