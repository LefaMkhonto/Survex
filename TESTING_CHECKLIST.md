# Survex — Post-Hosting Manual Test Checklist

Test these features in order of business-criticality. A bug in section 1 (payments) is catastrophic; a bug in section 8 (analytics) is cosmetic.

For each test, use **two separate browser sessions** (or incognito) — one logged in as a **seller** and one as a **customer**.

---

## Known Limitations (deliberate, tracked — not bugs)

- **Listing views are not shown on the seller dashboard.** `actions/track-listing-view.ts` logs a `listing_views` row on every listing page load. Signed-in visitors are deduped for 30 minutes; anonymous visitors are not, because there is no cookie or session id to tell one visitor refreshing five times from five different visitors apart — deduping by listing ID alone would collapse all anonymous traffic into a single view and undercount badly instead. Rather than show a number known to be inflated, the "Lookers who booked" KPI and the raw view count on the "Views and bookings" chart were removed from `components/dashboard/analytics/AnalyticsDashboardClient.tsx` (now titled "Bookings", showing only accurate booking counts). `totalViews` is still returned by `/api/analytics` and computed in `src/lib/analytics/queries.ts::getTotalViews` — only the seller-facing display was pulled.
  **To re-enable:** give anonymous visitors a first-party cookie-based visitor id (set on first listing view, read back on subsequent ones) so the dedupe query in `track-listing-view.ts` can match anonymous repeats the same way it already matches signed-in ones. Once that's in place, restore the Views KPI and chart bar.

---

## 0. Pre-Deployment Prerequisites (do these BEFORE testing — they gate the whole checklist)

These are operational, not features. If any is missing, sections below will appear "broken" when the code is actually fine.

- [ ] **Run the background worker** — `npm run worker` must run as a **separate, always-on process** alongside the web app. Without it, milestone start-delivery (`retry_auto_start`), 24h auto-accept, auto-cancel, and reconciliation never fire, and §6/§8 will appear stuck.
- [ ] **Apply DB migrations** — run `npx drizzle-kit migrate` (includes `0024` job-dedup partial unique index).
- [ ] **Set URL env vars to the deployed domain** — `NEXTAUTH_URL` and `NEXT_PUBLIC_BASE_URL`. ⚠️ `/account-details` does a server-side fetch to `NEXTAUTH_URL`; if it points at localhost, account details break in production. Email links use `NEXT_PUBLIC_BASE_URL`.
- [ ] **`TRADESAFE_WEBHOOK_SECRET` is set** — required: webhook verification now fails closed in production when it is missing.
- [ ] **Supabase Storage buckets exist** — `listing-images`, `business-images`, and `dispute-evidence` (the last is required for dispute evidence uploads).
- [ ] **TradeSafe dashboard configured** — webhook URL → `https://<domain>/api/tradesafe/webhook`; payment success/failure redirects → the deployed domain.
- [ ] **Other env present** — `DATABASE_URL`, Supabase anon + **service-role** keys, `RESEND_API_KEY`, `ADMIN_EMAILS` (for §13).

---

## 1. Authentication & Account Setup (Must work before anything else)

- [ ] **Sign up** — create a new account with a valid email; confirm the welcome email arrives in your inbox
- [ ] **Email confirmation** — click the confirmation link in the email; verify you are redirected back to the app and logged in
- [ ] **Login** — log in with the confirmed account; verify session persists after page refresh
- [ ] **Logout** — click sign out; verify you are redirected to the landing page and the session is gone
- [ ] **Password reset** — click "Forgot password", enter your email, receive the reset email, set a new password, log in with the new password
- [ ] **Middleware route guard** — while logged out, try navigating directly to `/dashboard` and `/customer-dashboard`; verify you are redirected to `/login`

---

## 2. Onboarding (Gate to all other flows)

- [ ] **Business onboarding** — after sign-up, complete the business onboarding form (name, category, description, logo upload); verify the business is created and you land on the seller dashboard
- [ ] **Customer onboarding** — create a second account and complete the customer onboarding form (name, demographics, address); verify you land on the customer dashboard
- [ ] **Logo/header image upload** — during business onboarding, upload a logo image; verify it appears cropped and saved correctly (Supabase `business-images` bucket)
- [ ] **Onboarding skip guard** — while logged in but not onboarded, try to access `/dashboard`; verify you are redirected to `/onboarding`

---

## 3. Product Listing (Seller)

- [ ] **Create a section** — in the Dashboard → Menu, create a new section (e.g. "Handmade Crafts"); verify it appears
- [ ] **Create a product listing** — add a product with title, price, description, and at least one image; verify it saves and appears in the section
- [ ] **Edit a listing** — edit the product's price and title; verify changes persist
- [ ] **Upload listing image** — upload an image; verify it appears in the listing card and detail page (Supabase `listing-images` bucket)
- [ ] **Delete a listing** — delete the product; verify it disappears from the menu
- [ ] **Delete a section** — delete the section; verify it and its listings are gone

---

## 4. Browse & Public Marketplace

- [ ] **Browse page** — visit `/browse` as a customer; verify businesses appear
- [ ] **Search/filter** — type a category or business name in the search; verify results filter correctly
- [ ] **Business profile page** — click a business; verify the profile loads with correct logo, header, description, and listings
- [ ] **Listing detail page** — click a product listing; verify title, price, description, and images are correct
- [ ] **Add to cart** — click "Add to cart" on a product; verify the cart icon updates
- [ ] **Listing view tracking** — view a listing and then check the seller's analytics; verify the view count incremented

---

## 5. Product Checkout & Payment (Most critical money path)

- [ ] **Cart page** — visit `/customer-dashboard/cart`; verify items are listed with correct quantities and prices
- [ ] **Quantity controls** — increase and decrease item quantities; verify totals update
- [ ] **Remove from cart** — remove an item; verify it disappears
- [ ] **Fee breakdown** — verify the Survex 2.5% fee and TradeSafe fee are shown before checkout
- [ ] **Delivery address entry** — complete the delivery address form at checkout
- [ ] **Checkout redirect** — click "Proceed to checkout"; verify you are redirected to Peach Payments
- [ ] **Successful payment** — complete a test payment; verify you land on `/payment/success` and the order appears in `/customer-dashboard/orders`
- [ ] **Payment failure** — use a failing test card; verify you land on `/payment/error` and no order is created
- [ ] **Order appears for seller** — after successful payment, verify the order appears in the seller's `/dashboard/orders`

---

## 6. Product Order Lifecycle (Escrow flow — business-critical)

- [ ] **Order detail page (customer)** — open the order; verify status is "Payment confirmed" / `PENDING_CONFIRMATION`
- [ ] **Order detail page (seller)** — open the same order; verify you see a "Mark as delivered" button
- [ ] **Mark as delivered** — seller clicks "Mark as delivered"; verify status changes to "In transit" and the customer sees the delivery confirmation button
- [ ] **Confirm delivery (customer)** — customer clicks "Confirm delivery"; verify status changes to "Completed" and escrow is released
- [ ] **Dispute delivery** — in a separate test, after the seller marks as delivered, the customer clicks "Dispute"; verify status changes to "Disputed" and both parties see the dispute UI
- [ ] **Cancel request (buyer)** — before delivery, buyer requests cancellation; verify seller receives the request and can accept or reject
- [ ] **Cancel accept (seller)** — seller accepts cancellation; verify the order is cancelled and escrow is returned
- [ ] **Cancel reject (seller)** — seller rejects cancellation; verify the order remains active
- [ ] **Order chat** — send a message in the product order chat; verify it appears for both seller and customer
- [ ] **Escrow emails** — verify emails arrive at the correct parties for: in-transit, delivery confirmation, dispute, cancel request, cancel decision

---

## 7. Service Listing & Quote Flow

- [ ] **Create a service listing** — in Dashboard → Menu, add a service listing (title, description, price estimate)
- [ ] **Service form builder** — in Dashboard → Forms, create an intake form with at least one text field and one select field; verify the preview renders correctly
- [ ] **Browse service listing** — as a customer, find the service on the browse page and click "Get a quote"
- [ ] **Submit intake form** — complete and submit the service intake form; verify a new conversation is created
- [ ] **Conversation appears for seller** — in Dashboard → Chats, verify the new conversation appears with the customer's intake form responses
- [ ] **Send messages** — exchange messages in the conversation from both seller and customer sides
- [ ] **Send a quote** — seller sends a quote with at least two line items and prices; verify the customer sees it in their chat
- [ ] **Accept quote (customer)** — customer accepts the quote; verify status updates and milestones are created
- [ ] **Decline quote (customer)** — in a separate test, customer declines the quote; verify the conversation shows the declined state
- [ ] **Send a quote with a proposed date/time** — seller picks a date and a 30-min time slot in the quote builder; verify the customer sees "Proposed date & time" on the quote card, correctly formatted in their own local timezone
- [ ] **Send a quote with no date/time** — leave the date and time blank; verify the quote sends normally, no "Proposed date & time" row appears, no "Add to Google Calendar" button appears anywhere, and nothing crashes
- [ ] **Accept a quote with a date/time** — customer accepts a quote that has a proposed slot; verify an "Add to Google Calendar" button appears on the now-accepted quote card, opens in a new tab, and the Google Calendar event is prefilled with the correct title, start/end time, business name, quote notes, conversation link and location
- [ ] **Accept a quote with no date/time** — verify no "Add to Google Calendar" button appears on the accepted quote card
- [ ] **"Near me" toggle on Browse — permission granted** — click "Near me" and allow location; verify the button shows the resolved area and results narrow to businesses whose city/suburb matches
- [ ] **"Near me" toggle on Browse — permission denied** — block the location prompt; verify an inline message appears and the manual area dropdown lets you filter instead
- [ ] **"Near me" toggle on Browse — geolocation unsupported** — in a browser/context without geolocation; verify the unsupported message and manual dropdown fallback appear rather than an error
- [ ] **"Near me" combines with name search** — with a name search active, toggle "Near me"; verify BOTH filters apply together and the result count reflects both

---

## 8. Service Milestones & Escrow

- [ ] **Milestone list** — after quote acceptance, verify milestones appear in the seller's Dashboard → Milestones and the customer's calendar
- [ ] **Milestone calendar** — verify dates display correctly on the calendar widget
- [ ] **Update milestone date** — seller updates a milestone's expected date; verify it saves
- [ ] **Milestone payment** — customer pays for a milestone; verify a TradeSafe allocation is created and the milestone status updates
- [ ] **Complete milestone** — seller marks a milestone as complete; customer confirms; verify escrow releases for that milestone
- [ ] **Dispute milestone** — customer disputes a milestone; verify the dispute flow opens

---

## 9. Seller Dashboard

- [ ] **Dashboard home** — verify summary stats (open orders, pending quotes, unread messages) are accurate
- [ ] **Orders tab** — verify all product orders are listed with correct statuses
- [ ] **Quotes tab** — verify all incoming service quote requests appear
- [ ] **Chats tab** — verify all service conversations appear
- [ ] **Milestones page** — verify the milestone calendar loads without error
- [ ] **Finances page** — verify revenue charts load and transaction history is accurate
- [ ] **Analytics page** — verify all charts render (revenue trends, demographics, top listings, review scores)

---

## 10. Customer Dashboard

- [ ] **Dashboard home** — verify recent orders and conversations are shown
- [ ] **Orders tab** — verify all orders appear with correct statuses
- [ ] **Quotes tab** — verify received service quotes appear
- [ ] **Chats tab** — verify service conversations appear
- [ ] **Cart tab** — verify cart persists across page refreshes
- [ ] **Calendar tab** — verify milestone dates display correctly
- [ ] **Finances tab** — verify payment history and escrow balances are accurate

---

## 11. Account Settings

- [ ] **Update profile** — change name, phone, and address; verify changes save and persist after page reload
- [ ] **Upload profile photo** — upload an avatar image; verify it appears in the account settings
- [ ] **Change username** — navigate to `/account-details/change-username`, change the username; verify it updates
- [ ] **Password change** — initiate a password reset while logged in; verify the new password works

---

## 12. Guides

- [ ] **Guides index** — visit `/guides`; verify all guide cards are listed
- [ ] **Open each guide** — open "Buying a Product", "Listing a Product", "Listing a Service", "Requesting a Quote", "Delivering a Service", "Disputes and Arbitration"; verify each loads without error and the step screenshots display

---

## 13. Admin (Disputes)

- [ ] **Admin route guard** — verify non-admin users cannot access `/admin`
- [ ] **Disputes list** — log in as an admin user; verify open disputes are listed at `/admin/disputes`
- [ ] **Dispute detail** — open a dispute; verify evidence from both parties is visible
- [ ] **Arbitration resolution** — apply a resolution; verify both parties receive the cancel-decision email

---

## 14. Edge Cases & Error States

- [ ] **Invalid login** — enter wrong credentials; verify a clear error message is shown (no stack trace exposed)
- [ ] **Duplicate email sign-up** — try to sign up with an existing email; verify a user-friendly error
- [ ] **Empty cart checkout** — try to proceed to checkout with an empty cart; verify it is blocked
- [ ] **Unauthenticated cart** — add items to cart while logged out; verify you are prompted to log in before checkout
- [ ] **Session expiry** — let the session expire (or clear cookies manually) while on a protected page; verify you are redirected to login rather than seeing an error
- [ ] **Image upload size limit** — try uploading an oversized image; verify a clear error rather than a silent failure
- [ ] **Mobile layout** — test all major flows (browse, listing detail, cart, checkout, order detail, chat) on a mobile viewport (375px); verify nothing overflows or is unclickable

---

## 15. Security & Negative Paths (must-pass before launch)

These verify the trust boundaries hardened during the logic audit. They are **expected to fail safely** — a "pass" means the malicious/edge action is **rejected**.

- [ ] **Forged payment success (product)** — start a product checkout to obtain your order's `transactionId`, then, **without paying**, POST `/api/payment/success?transactionId=<that id>`. Verify the response is an error ("Payment has not been confirmed by TradeSafe yet"), the order does **NOT** become `funds_received`, no escrow row is created, and the seller is **not** notified. (Funds are verified against TradeSafe before any order is marked paid.)
- [ ] **Unsigned webhook rejected (production)** — with `TRADESAFE_WEBHOOK_SECRET` set, POST an unsigned/garbage body to `/api/tradesafe/webhook`. Verify it returns **401 Invalid signature** and no state changes.
- [ ] **Account link reachable** — logged in as a customer, click **Account** in the dashboard nav (`/account-details`). Verify it **opens** (does not bounce to `/`) and that "Update profile" works (§11 depends on this).
- [ ] **Tampered webhook signature** — POST a valid-looking body with a wrong `x-tradesafe-signature`. Verify 401 and no state change.
- [ ] **Cross-account access** — as customer A, try to open customer B's order/conversation/allocation URL directly. Verify you are blocked (not shown another user's data).
- [ ] **Pay a locked milestone** — try to pay milestone N while milestone N-1 is not yet `FUNDS_RELEASED`. Verify it is rejected ("Previous milestone must be released first").
- [ ] **Double-pay a milestone** — try to start payment again on a milestone already paid / in progress. Verify it is rejected ("already been paid or is already in progress").
- [ ] **Cancelled cannot be resurrected** — on a `CANCELLED` escrow, attempt seller "mark delivered". Verify it is rejected (no transition back to `PENDING_CONFIRMATION`).
- [ ] **Service arbitration loop** — with the worker running: dispute a milestone → escalate to Survex arbitration → both parties submit evidence (`dispute-evidence` bucket) → admin proposes a resolution → both consent (release or refund executes) **or** one rejects (escalates to TradeSafe via `allocationDisputeDelivery`).

---

## Priority Summary

| Priority | Section | Why |
|----------|---------|-----|
| P0 — Blocker | 0. Prerequisites | Worker/env/buckets must be set or everything looks broken |
| P0 — Blocker | 15. Security & negative paths | Trust boundaries — money and account safety |
| P0 — Blocker | 1. Auth | Nothing works without a session |
| P0 — Blocker | 2. Onboarding | Gates every other flow |
| P0 — Blocker | 5. Checkout & Payment | Core revenue path |
| P0 — Blocker | 6. Order lifecycle & escrow | Core trust guarantee |
| P1 — Critical | 3. Product listing | Sellers can't transact without it |
| P1 — Critical | 4. Browse | Customers can't find anything |
| P1 — Critical | 7. Service quotes | Second core transaction type |
| P1 — Critical | 8. Milestones & service escrow | Service payment integrity |
| P2 — Important | 9. Seller dashboard | Sellers need visibility |
| P2 — Important | 10. Customer dashboard | Customers need visibility |
| P2 — Important | 14. Edge cases | Prevents silent failures and data loss |
| P3 — Nice to have | 11. Account settings | Quality of life |
| P3 — Nice to have | 13. Admin disputes | Low volume |
| P3 — Nice to have | 12. Guides | Documentation only |
