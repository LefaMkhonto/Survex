# Finances tab: withdrawal guide, banks cleanup, withdrawal email

Date: 2026-07-10

## Context

Three related requests for the Finances tab (`app/dashboard/finances`, `app/customer-dashboard/finances`):

1. No user-facing explanation exists for how withdrawals work (fees, bank details requirement).
2. The bank `<Select>` on the "Update Account Details" form shows repeated/near-duplicate entries.
3. No email is sent when a withdrawal is submitted.

Investigation findings (confirmed against the live `banks` table and the codebase):

- The Finances pages (`FinancesClient.tsx`, `CustomerFinancesClient.tsx`) are a thin wrapper around TradeSafe's GraphQL API with zero local persistence — no withdrawals/bank-account tables in `src/db/schema.ts`. `withdrawFunds` (`actions/finances.ts`) is fully synchronous: it calls TradeSafe's `tokenAccountWithdraw` mutation and returns success/error immediately. There is no async completion step, worker, or webhook involved for withdrawals.
- The bank dropdown already queries the `banks` DB table (not hardcoded) — the *data* has real duplicates. Of 25 rows, 7 are redundant (same bank under two spellings/codes, including one byte-for-byte duplicate). No unique constraint exists on `banks.value`.
- `validation/finances.ts` hardcodes an 8-value bank enum that doesn't match the table — 10 of the table's ~18 distinct banks currently fail to save even though they're selectable in the dropdown.
- There is no existing help/tooltip/accordion pattern in the dashboard, but there is an existing `/guides` system (`app/guides/*`, shared components in `app/guides/_components/guide.tsx`) used for exactly this kind of how-to content, including a `Shot` component for guide screenshots that are manually captured (finance-related shots elsewhere in the guides are already marked manual, since they need a real TradeSafe token).
- No withdrawal fee is implemented anywhere in code today (no deduction, no display). Per the user, TradeSafe deducts a real R5.75 fee per withdrawal today, outside of anything Survex's code does — this only needs to be documented, not built.

## 1. Withdrawal guide

New guide page at `app/guides/withdrawing-funds/page.tsx`, following the existing `Guide`/`Step`/`Note`/`Shot` pattern (see `app/guides/disputes-and-arbitration/page.tsx` for the reference structure). Added to the `GUIDES` array in `app/guides/page.tsx` (eyebrow: "For buyers & sellers · Finances").

Content, short (4–5 steps):

1. What the Finances tab is for — income withdrawals for businesses, refund withdrawals for customers.
2. You must save your bank account details (Update Account Details form) before a withdrawal can succeed.
3. Every withdrawal costs a flat R5.75 fee, deducted from the amount — since the fee is per-withdrawal, not per-Rand, withdrawing everything in one go instead of several smaller withdrawals keeps more money in your pocket.
4. How to submit a withdrawal and what the balance/amount fields mean.
5. A confirmation email is sent once the withdrawal is submitted.

Since there's no in-tab entry point into `/guides`, add a small "How withdrawals work" link near the page heading in both `FinancesClient.tsx` and `CustomerFinancesClient.tsx`, pointing to `/guides/withdrawing-funds`.

### Screenshots (manual capture, per the existing guide-shots convention)

`SHOTS_CAPTURED = true` in `app/guides/_components/guide.tsx`, so each `<Shot>` renders an `<img>` expecting a file at `public/guide-shots/{id}-{viewport}.png` to already exist. These need a real TradeSafe token, so — same as the other finance-related shots in this repo — they must be captured manually rather than by the automated Playwright pipeline. Shots to add:

| Shot id | Route | What to capture |
|---|---|---|
| `withdraw-01-guide-link` | `/dashboard/finances` (or customer) | The Finances page showing the new "How withdrawals work" link near the heading |
| `withdraw-02-account-details` | `/dashboard/finances` | The "Update Account Details" form with the bank dropdown open, showing the cleaned-up bank list |
| `withdraw-03-withdraw-form` | `/dashboard/finances` | The "Withdraw Funds" card with an amount entered, before submitting |
| `withdraw-04-confirmation` | `/dashboard/finances` | The success message after a withdrawal is submitted |
| `withdraw-05-email` | n/a (email client) | The withdrawal-completed email itself, for the guide's closing note |

Desktop viewport only, `as="seller"` for the business-side shots; a customer-side equivalent isn't required since the guide covers both roles with shared copy and the flows are visually identical.

## 2. Banks cleanup

**Data cleanup** — delete 7 duplicate rows from the live `banks` table, keeping one canonical row per bank (preferring the spelling that already matches `validation/finances.ts`'s existing enum values where one exists):

| Delete (id) | value / label | Keep instead |
|---|---|---|
| `5db5cf78-c03e-4b13-ba46-74de323dfc13` | ABSA / Absa Bank | `c57372cd...` ABSA / ABSA |
| `dd371873-60dc-49bb-9684-33af31614207` | AFRICAN / African Bank | `c1df564c...` AFRICAN_BANK / African Bank |
| `ff898a08-6af5-4837-93b8-8884bd1569f4` | CAPITEC / Capitec | `b607eab0...` CAPITEC / Capitec Bank |
| `8f0d5dc8-b7dc-485c-b473-ee187142912c` | FNB / FNB | `f3064288...` FNB / First National Bank |
| `ec5c3e2b-dd0c-4881-b55a-358e3e68d42c` | INVESTEC / Investec | `20e88cc9...` INVESTEC / Investec Bank |
| `c6aafd3b-d2a6-4a37-a877-beff956415d2` | NEDBANK / Nedbank (exact dup) | `a2cb3387...` NEDBANK / Nedbank |
| `e18cf796-663a-4925-bfd9-e62605e3f713` | TYME / TymeBank | `049bb43e...` TYMEBANK / TymeBank |

Result: 18 distinct banks remain (ABSA, ACCESS, AFRICAN_BANK, BANKZERO, BIDVEST, CAPITEC, CAPITEC_BUSINESS, DISCOVERY, FNB, INVESTEC, ITHALA, MERCANTILE, NEDBANK, RMB, SASFIN, STANDARD_BANK, SBSA, TYMEBANK).

**Schema** — add `.unique()` to `banks.value` in `src/db/schema.ts`, generate a migration (`npx drizzle-kit generate`) and apply it (`npx drizzle-kit migrate`) after the data cleanup runs (a unique index can't be created while duplicates exist).

**Validation** — `validation/finances.ts`'s `bank` field changes from a hardcoded 8-value `z.enum` to `z.string().min(1).optional()`. `updateTradeSafeAccount` (`actions/finances.ts`) gains a server-side check: after `safeParse`, if `parsed.data.bank` is present, verify it exists in the live `banks` table (query `value`) before calling TradeSafe's `updateToken`; return `{ error: "Invalid bank selected" }` if not. This keeps the dropdown and the accepted values from drifting apart again, without needing async Zod validation.

## 3. Withdrawal-completed email

Withdrawals are synchronous and stateless locally — `withdrawFunds` already knows success/failure the moment TradeSafe's mutation returns. "Completed" here means *TradeSafe accepted the withdrawal request*, matching the existing UI copy ("Withdrawal submitted successfully") — not confirmation that funds have physically landed in the recipient's bank account, since Survex has no visibility into that.

- `WITHDRAWAL_FEE_ZAR = 5.75` constant added to `src/lib/money.ts` (single source of truth, reused by the email and the guide copy).
- New template `lib/email/templates/withdrawal-completed.tsx`, mirroring the structure of `milestone-payment-received.tsx` (single accent, no buyer/seller branching needed here — one recipient). Shows amount requested, the R5.75 fee, and the net amount, with a button linking to the relevant Finances page.
- New `sendWithdrawalCompletedEmail(profileId: string, amount: number)` in `lib/email/send-email.ts`, using the existing `getProfileEmail`/`getProfileName` helpers and the `renderAndSend` pattern. Looks up `profiles.business_owner` to link to `/dashboard/finances` (business) vs `/customer-dashboard/finances` (customer). Wrapped in try/catch that logs and swallows errors, consistent with every other function in this file.
- Call site: `actions/finances.ts`'s `withdrawFunds`, fire-and-forget (`.catch(() => null)`) right after `tokenAccountWithdraw` succeeds.

## Out of scope

- No change to escrow/TradeSafe transaction-lifecycle logic — this only touches the standalone Finances/withdrawal surface, per project guidance.
- No fee deduction logic added to `withdrawFunds` itself — the R5.75 is TradeSafe's existing behavior, not something Survex's code enforces or calculates against the withdrawal amount sent to TradeSafe.
- No defensive dedupe added to the banks `<Select>` query — the unique constraint prevents the underlying problem structurally, so query-level dedup would be redundant.
