# Dashboard home upgrades + missing quote payment-confirmation email

Date: 2026-07-09

## Context

Three related requests for the business and customer dashboard "home" screens, plus one email bug:

1. Business owners have no way to share their public storefront link with customers from the dashboard.
2. The business dashboard home shows product orders in full, but service chats/quotes are only a bare count — no preview list. The customer dashboard home shows quotes and chats, but no product orders at all.
3. When a customer accepts a quote, an email correctly says "quote accepted, checkout initiated." But once TradeSafe actually confirms the milestone payment, no follow-up "payment confirmed" email is ever sent for quotes/milestones (the product-order path has this; the quote/milestone path never did).

## 1. Share store button (business dashboard home)

- New client component `components/dashboard/ShareStoreButton.tsx`, rendered next to the "Dashboard" heading in `app/dashboard/page.tsx`.
- `app/dashboard/page.tsx` resolves the current business row itself (same auth + query pattern already used in `app/api/dashboard/chats/route.ts`) to obtain `business.id`, and builds the storefront link `${origin}/browse/${business.id}` (the existing public route pattern — `businesses` has no slug field, only `id`).
- Click behavior: try `navigator.share({ title: businessName, url })` first; if unsupported or the user cancels, fall back to `navigator.clipboard.writeText(url)` and flip the button label to "Copied!" for ~2 seconds before reverting. No toast library exists in this repo (confirmed — no `sonner`/`useToast` usage anywhere), so this stays a self-contained inline state toggle, no new dependency.

## 2. Business dashboard home — surface service chats & quotes

Today `app/dashboard/page.tsx` has: revenue stat, active-orders stat, a chat **count-only** stat card (`/api/dashboard/chats`, service conversations only), a full Active Orders (product) list, and the milestone calendar. There is no quotes visibility and no chat preview list.

Add two new sections to the main column, styled like the existing Active Orders cards:

- **Active Quotes** — reuse the existing (currently unused by the home page) `/api/dashboard/quotes` endpoint. Filter to non-terminal statuses (`status !== "rejected" && status !== "completed"`), same filter the customer dashboard already uses for its own Active Quotes section. Each row links to `/dashboard/chats/[conversationId]`.
- **Recent Chats** — extend the existing `/api/dashboard/chats` fetch (already called for the stat count) to also keep the top ~4 conversation rows and render them as a list (business name/listing title, last-message date), mirroring the style already used on the customer dashboard's "Recent Chats" section. Each row links to `/dashboard/chats/[id]`.

No schema or API contract changes needed — both endpoints already return everything required.

## 3. Customer dashboard home — surface active product orders

`app/customer-dashboard/page.tsx` currently shows Active Quotes, Recent Chats, and Cart, but no product orders (those only exist on the separate `/customer-dashboard/orders` page).

- Add `total_amount` to the `productOrders` entries returned by `app/api/customer-dashboard/route.ts` (currently the `enrichedOrders` mapping omits amount — everything else needed, e.g. `status`, `businessName`, `createdAt`, is already there).
- Add a new **Active Orders** section to the customer dashboard home, styled like the order rows on `/customer-dashboard/orders` (`OrderRow` in `app/customer-dashboard/orders/page.tsx`): short order id, business name, date, amount, status badge. Filter to active orders (`status !== "funds_released" && status !== "cancelled"`), same convention already used on the business side. Each row links to `/customer-dashboard/orders/[id]`.

## 4. Missing "payment confirmed" email for quote/milestone payments

`actions/handle-payment-success.ts`'s product-order branch already has a rigorous flow: verify funds with TradeSafe via `verifyTradeSafeFundsDeposited` (checking against the existing `FUNDED_TRADE_SAFE_STATES` set) before doing anything, then calls `sendProductOrderEmails(order.id)` only once funds are confirmed.

The quote/milestone branch of the same function updates `service_milestone_allocations` state and creates the escrow row, but **never sends any email** — this is the actual gap, not a case of an email firing too early. (The existing "quote accepted" email at `actions/respond-to-quote.ts:290` is correctly worded — "checkout initiated, you'll be notified when payment is confirmed" — and does not claim payment succeeded.)

Fix:

- New template `lib/email/templates/milestone-payment-received.tsx`, mirroring the existing `milestone-funds-released.tsx` pattern (buyer/seller variants via a `role` prop, using the shared `EmailLayout`/theme helpers).
- New function `sendMilestonePaymentReceivedEmails(allocationId: string)` in `lib/email/send-email.ts`, following the same pattern as `sendMilestoneFundsReleasedEmails` (reuses `getMilestoneCtx`, sends buyer + seller in parallel, catches/logs errors without throwing).
- Call site: in `actions/handle-payment-success.ts`'s quote/milestone branch, after computing `remoteState` from the TradeSafe response. Guard the send on:
  - `FUNDED_TRADE_SAFE_STATES.has(remoteState)` — only send once TradeSafe has actually confirmed funds (reusing the set already defined in this file for the product-order path).
  - The allocation was **not already** in a funded state before this call (compare against `localAllocation.state`, fetched earlier in the function, before the update) — prevents a duplicate email if the success page/route is hit more than once for the same transaction (e.g. browser refresh or back button after redirect).
- No changes to any state-transition, escrow-creation, or TradeSafe mutation logic — this is strictly an additive notification call, in line with the project's guidance not to modify escrow/TradeSafe logic beyond what's explicitly requested.

## Out of scope

- No merging of product-order messaging (`escrow_transaction_messages`) into the "chats" concept — that stays scoped to each order's own detail page, unchanged.
- No change to the "quote accepted" email content or timing — it was already correct.
- No new toast/notification library.
