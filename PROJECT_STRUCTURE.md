# Survex — Project Structure Reference

Survex is a South African SME marketplace (Bark.com-style) where businesses list **products** and **services**, chat with customers, and transact via **TradeSafe escrow**. Auth and image storage run through **Supabase**. All monetary values are in ZAR.

---

## Root-Level Files

| File | Purpose |
|------|---------|
| `package.json` | Project metadata, npm scripts (`dev`, `build`, `worker`, `guide:*`), all runtime and dev dependencies |
| `tsconfig.json` | TypeScript config; sets `@/*` path alias to the project root |
| `next.config.ts` | Next.js configuration (Turbopack, image domains, env vars exposed to client) |
| `drizzle.config.ts` | Drizzle Kit config — points to `src/db/schema.ts` and `DATABASE_URL` for push/generate/migrate |
| `components.json` | shadcn/ui config; sets style to `radix-nova`, marks `rsc: false` (client-side by default) |
| `CLAUDE.md` | Instructions for Claude Code — architecture overview, conventions, critical invariants |
| `STYLE_GUIDE.md` | Visual design rules for the UI (typography, colours, spacing, component patterns) |
| `GEMINI.md` | Instructions variant for Gemini CLI |
| `.gitignore` | Standard Next.js / Node ignores plus `.env` |
| `.env` | Local secrets — `DATABASE_URL`, Supabase keys, TradeSafe credentials, Resend key (not committed) |

---

## `app/` — Next.js App Router

All pages and API routes. The App Router uses file-based routing; each `page.tsx` is a server component unless it explicitly opts in to `"use client"`.

### Top-Level Pages

| File | Purpose |
|------|---------|
| `app/layout.tsx` | Root layout — sets `<html>`, global fonts, the `ConsentBanner`, and wraps every page |
| `app/globals.css` | Tailwind v4 base styles, CSS variables for the design system, custom utility classes |
| `app/page.tsx` | **Landing page** — hero, "Why Sell", "For Customers", "How It Works", "Founding Seller" sections. Detects auth state to route CTAs correctly |
| `app/favicon.ico` | Site icon |

### Auth Routes

| Path | Purpose |
|------|---------|
| `app/login/page.tsx` | Login page (renders `LoginForm`) |
| `app/sign-up/page.tsx` | Sign-up page (renders `SignUpForm`) |
| `app/new-password/page.tsx` | Password reset entry page (renders `new-password-form`) |
| `app/auth/callback/route.ts` | Supabase auth callback — exchanges PKCE code for session, redirects user |
| `app/auth/reset/route.ts` | Handles the password-reset email link, sets new-password cookie |

### Onboarding

| Path | Purpose |
|------|---------|
| `app/onboarding/page.tsx` | **Business onboarding** — multi-step form to create a business profile (name, category, description, logo, delivery settings) |
| `app/onboarding/layout.tsx` | Onboarding layout shell |
| `app/customer-onboarding/page.tsx` | **Customer onboarding** — collects personal details (name, demographics, address) required before browsing/buying |
| `app/customer-onboarding/layout.tsx` | Customer onboarding layout |
| `app/complete-profile/page.tsx` | Completion step for partially-filled profiles |

### Browse (Public Marketplace)

| Path | Purpose |
|------|---------|
| `app/browse/page.tsx` | **Browse page** — lists all businesses with category/search filters |
| `app/browse/browse-page-client.tsx` | Client component handling search input, filter state, and business card grid |
| `app/browse/[businessId]/page.tsx` | **Business profile page** — shows business info, tabs for products and services |
| `app/browse/[businessId]/listing/[listingId]/page.tsx` | **Listing detail page** — product/service detail with add-to-cart or "start service conversation" |

### Business Dashboard (`/dashboard`)

The seller-facing control panel. Protected by middleware; only accessible to `business_onboarded` users.

| Path | Purpose |
|------|---------|
| `app/dashboard/layout.tsx` | Dashboard shell layout with sidebar navigation |
| `app/dashboard/page.tsx` | **Dashboard home** — summary stats: open orders, pending quotes, recent messages |
| `app/dashboard/menu/page.tsx` | **Menu manager** — create/edit/delete product and service listings, sections, and categories |
| `app/dashboard/orders/page.tsx` | **Seller orders list** — all product orders placed with this business |
| `app/dashboard/orders/[orderId]/page.tsx` | **Seller order detail** — full order info, delivery actions, escrow status, chat |
| `app/dashboard/quotes/page.tsx` | **Quotes inbox** — all service quote requests from customers |
| `app/dashboard/chats/page.tsx` | **Service conversations list** — all ongoing service chats |
| `app/dashboard/chats/[conversationId]/page.tsx` | **Service chat detail** — messages, quote sending, milestone management |
| `app/dashboard/milestones/page.tsx` | **Milestones calendar** — visual overview of all active service milestones |
| `app/dashboard/forms/page.tsx` | **Service form builder** — build intake forms customers fill in before starting a service conversation |
| `app/dashboard/finances/page.tsx` | **Business finances** — revenue, escrow balances, transaction history, cost tracking |
| `app/dashboard/analytics/page.tsx` | **Analytics dashboard** — listing views, revenue trends, customer demographics, top performers |

### Customer Dashboard (`/customer-dashboard`)

The buyer-facing control panel.

| Path | Purpose |
|------|---------|
| `app/customer-dashboard/layout.tsx` | Customer dashboard layout with sidebar |
| `app/customer-dashboard/page.tsx` | **Customer home** — recent orders and conversation summaries |
| `app/customer-dashboard/orders/page.tsx` | **Customer orders list** — all product orders placed by this customer |
| `app/customer-dashboard/orders/[orderId]/page.tsx` | **Customer order detail** — order tracking, delivery confirmation, dispute/cancel actions |
| `app/customer-dashboard/cart/page.tsx` | **Cart page** — items added to cart, checkout button |
| `app/customer-dashboard/quotes/page.tsx` | **Customer quotes** — service quotes received, accept/decline |
| `app/customer-dashboard/chats/page.tsx` | **Customer chats list** — all service conversations |
| `app/customer-dashboard/chats/[conversationId]/page.tsx` | **Customer chat detail** — messages and quote responses |
| `app/customer-dashboard/calendar/page.tsx` | **Customer milestone calendar** — upcoming service milestone dates |
| `app/customer-dashboard/finances/page.tsx` | **Customer finances** — escrow balances, payment history |

### Account Settings

| Path | Purpose |
|------|---------|
| `app/account-details/page.tsx` | Account settings page — name, profile photo, phone, address |
| `app/account-details/change-username/page.tsx` | Change username subpage |

### Payment Redirects

| Path | Purpose |
|------|---------|
| `app/payment/success/page.tsx` | Shown after successful Peach Payments checkout |
| `app/payment/error/page.tsx` | Shown after failed checkout |

### Admin

| Path | Purpose |
|------|---------|
| `app/admin/layout.tsx` | Admin-only layout (checks for admin role) |
| `app/admin/disputes/page.tsx` | **Disputes list** — all active escrow disputes across the platform |
| `app/admin/disputes/[transactionId]/page.tsx` | **Dispute detail** — evidence, parties, arbitration resolution tools |

### Guides (`/guides`)

| Path | Purpose |
|------|---------|
| `app/guides/page.tsx` | Guides index page |
| `app/guides/_components/guide.tsx` | Shared guide layout/viewer component |
| `app/guides/buying-a-product/page.tsx` | Step-by-step guide: buying a product |
| `app/guides/listing-a-product/page.tsx` | Step-by-step guide: listing a product |
| `app/guides/listing-a-service/page.tsx` | Step-by-step guide: listing a service |
| `app/guides/requesting-a-quote/page.tsx` | Step-by-step guide: requesting a service quote |
| `app/guides/delivering-a-service/page.tsx` | Step-by-step guide: delivering a service |
| `app/guides/disputes-and-arbitration/page.tsx` | Step-by-step guide: disputes and arbitration |
| `app/guides/guide-shots.manifest.json` | Playwright capture manifest — maps guide steps to screenshot paths |

### TradeSafe OAuth

| Path | Purpose |
|------|---------|
| `app/tradesafe/callback/route.ts` | OAuth callback after seller authorises TradeSafe — stores token in `profiles.tradesafe_token` |

---

## `app/api/` — Route Handlers

All API routes are Next.js Route Handlers (`route.ts`). They back dashboard reads, webhooks, and cross-cutting concerns.

### Auth & User

| Route | Purpose |
|-------|---------|
| `GET /api/getUserByEmail` | Look up a user profile by email (used for service form pre-fill) |
| `GET /api/home/status` | Returns correct `businessHref` and `customerHref` for the landing page CTA based on auth + onboarding state |
| `GET /api/customer-onboarding/status` | Returns whether the current user has completed customer onboarding |

### Browsing & Listings

| Route | Purpose |
|-------|---------|
| `GET /api/businesses` | Returns paginated list of all businesses with filters |
| `GET /api/browse/[businessId]` | Returns a single business profile |
| `GET /api/browse/[businessId]/listing/[listingId]` | Returns a single listing |
| `GET /api/menu` | Returns the current business's full menu (sections, listings) for the dashboard |
| `GET /api/categories` | Returns all top-level marketplace categories |
| `GET /api/subcategories` | Returns subcategories for a given parent |
| `GET /api/sections` | Returns menu sections for a business |

### Cart & Checkout

| Route | Purpose |
|-------|---------|
| `GET/POST /api/cart` | Read and write product cart items |
| `POST /api/cart/checkout` | Create a TradeSafe allocation and redirect to Peach Payments |
| `POST /api/payment/success` | Webhook from Peach Payments on successful payment; triggers `handle-payment-success` action |
| `POST /api/payment/failure` | Webhook from Peach Payments on failed payment |

### Orders

| Route | Purpose |
|-------|---------|
| `GET /api/customer-orders` | Returns all orders for the current customer |
| `GET /api/customer-orders/[orderId]` | Returns a single customer order with escrow state |
| `GET /api/seller-orders/[orderId]` | Returns a single seller order with escrow state |
| `POST /api/orders/mark-delivered` | Seller marks an order as shipped/delivered |
| `POST /api/orders/confirm-delivered` | Customer confirms delivery; triggers escrow release |

### Escrow Actions

| Route | Purpose |
|-------|---------|
| `POST /api/escrow/confirm-delivery` | Customer confirms delivery (alternative path) |
| `POST /api/escrow/dispute-delivery` | Customer disputes delivery — opens a dispute |
| `POST /api/escrow/request-cancel` | Buyer or seller requests order cancellation |
| `POST /api/escrow/seller-cancel-response` | Seller accepts or rejects a cancellation request |

### Disputes

| Route | Purpose |
|-------|---------|
| `GET/POST /api/admin/disputes/[transactionId]` | Admin: read dispute, post resolution decision |
| `POST /api/disputes/[transactionId]/consent` | Party consents to arbitration resolution |
| `POST /api/disputes/evidence` | Upload evidence for a dispute |

### Service Flow

| Route | Purpose |
|-------|---------|
| `GET /api/service/conversations` | Returns all service conversations for the current user |
| `GET/POST /api/service/messages` | Read/send messages in a service conversation |
| `GET/POST /api/service/quotes` | Read/send service quotes |
| `GET/POST /api/service/milestones` | Read/write service milestones |
| `GET /api/service/allocations` | Returns TradeSafe allocation state per milestone |
| `GET/POST /api/service/forms` | Read/write service intake forms |
| `GET /api/service/forms/submissions` | Returns customer-submitted intake form responses |

### Dashboard Data

| Route | Purpose |
|-------|---------|
| `GET /api/dashboard/chats` | Returns service conversation list for the seller dashboard |
| `GET /api/dashboard/chats/[conversationId]` | Returns a single conversation with messages |
| `GET /api/dashboard/quotes` | Returns all quotes for the business |
| `GET /api/dashboard/milestones` | Returns all active milestones |
| `GET /api/dashboard/forms` | Returns the business's service intake forms |
| `GET /api/customer-dashboard` | Summary data for the customer dashboard home |
| `GET /api/customer-dashboard/chats/[conversationId]` | Returns a customer conversation |
| `GET /api/customer-dashboard/calendar` | Returns customer milestone calendar events |

### Analytics

| Route | Purpose |
|-------|---------|
| `GET /api/analytics` | High-level business analytics (revenue, order count) |
| `GET /api/analytics/trends` | Revenue and order trends over time |
| `GET /api/analytics/demographics` | Customer demographics breakdown |
| `GET /api/analytics/reviews` | Review aggregates and recent reviews |
| `GET /api/analytics/cost-entries` | Cost entries for the business |
| `GET /api/analytics/cost-items` | Cost item definitions |

### TradeSafe Integration

| Route | Purpose |
|-------|---------|
| `POST /api/tradesafe/webhook` | Receives TradeSafe webhook events; updates local escrow state |
| `POST /api/tradesafe/poll` | Manual trigger to sync a specific allocation's state from TradeSafe |

### Emails

| Route | Purpose |
|-------|---------|
| `POST /api/emails/welcome` | Sends welcome email via Resend on new sign-up |
| `POST /api/emails/escrow/in-transit` | Email: order marked in transit |
| `POST /api/emails/escrow/delivery-confirmation` | Email: delivery confirmed |
| `POST /api/emails/escrow/dispute` | Email: dispute opened |
| `POST /api/emails/escrow/cancel-request` | Email: cancel request received |
| `POST /api/emails/escrow/cancel-decision` | Email: cancel decision made |

---

## `actions/` — Server Actions

Next.js Server Actions (mutating operations called directly from client components).

| File | Purpose |
|------|---------|
| `sign-up.ts` | Creates Supabase auth user, sends welcome email |
| `login.ts` | Signs in with email/password via Supabase |
| `sign-out.ts` | Ends the Supabase session |
| `new-password.ts` | Sets a new password after reset flow |
| `create-business.ts` | Creates a new `businesses` row; sets `business_owner = true` on the profile |
| `update-profile.ts` | Updates profile fields (name, avatar, address, etc.) |
| `change-username.ts` | Changes the username field on the profile |
| `complete-profile.ts` | Marks a profile as having completed the first-time flow |
| `create-listing.ts` | Creates a product or service listing under a section |
| `update-listing.ts` | Updates a listing (title, price, images, description) |
| `delete-listing.ts` | Soft-deletes a listing |
| `create-section.ts` | Creates a menu section (category group) for a business |
| `update-section.ts` | Renames or reorders a section |
| `delete-section.ts` | Deletes a section (cascades to listings) |
| `product-cart.ts` | Add, remove, update quantity in the product cart |
| `product-checkout.ts` | Validates cart, creates a TradeSafe allocation, creates an `orders` row, redirects to payment |
| `product-orders.ts` | Mark order as delivered / confirm delivery (seller and customer actions) |
| `handle-payment-success.ts` | Called after Peach Payments success redirect — updates order status to `PENDING_CONFIRMATION` |
| `handle-payment-failure.ts` | Called after Peach Payments failure — cancels the pending order |
| `create-service-conversation.ts` | Opens a new `service_conversations` row from a listing page |
| `send-service-message.ts` | Appends a message to a service conversation |
| `create-quote.ts` | Creates a quote with line items inside a service conversation |
| `respond-to-quote.ts` | Customer accepts or declines a quote |
| `milestone-actions.ts` | Create, update, complete, and dispute service milestones |
| `update-milestone-expected-date.ts` | Updates a milestone's expected completion date |
| `upsert-service-form.ts` | Create or update a service intake form |
| `submit-service-form.ts` | Customer submits an intake form response |
| `submit-service-form-and-start-conversation.ts` | Combines form submission + conversation creation in one step |
| `finances.ts` | Fetches finance data (escrow balances, payouts) for the dashboard |
| `cost-management.ts` | Create/update/delete cost entries for the business |
| `submit-review.ts` | Customer submits a star rating + review after order completion |
| `track-listing-view.ts` | Increments view count on a listing (analytics) |
| `order-messages.ts` | Send and read chat messages attached to a product order |

---

## `components/` — React Components

### `components/ui/` — Base UI Primitives (shadcn/ui + Radix)

Thin wrappers over Radix UI primitives styled with Tailwind. These are never business-logic components.

| File | Purpose |
|------|---------|
| `button.tsx` | Button with size/variant CVA variants |
| `input.tsx` | Text input |
| `textarea.tsx` | Multi-line text input |
| `label.tsx` | Form label |
| `select.tsx` | Dropdown select |
| `checkbox.tsx` | Checkbox |
| `badge.tsx` | Status badge |
| `card.tsx` | Card container with header/content/footer slots |
| `dialog.tsx` | Modal dialog |
| `tabs.tsx` | Tab navigation |
| `table.tsx` | Data table |
| `form.tsx` | react-hook-form integration helpers |
| `field.tsx` | Form field wrapper |
| `separator.tsx` | Horizontal/vertical divider |
| `popover.tsx` | Floating popover |
| `command.tsx` | Command palette input (cmdk) |
| `combobox.tsx` | Searchable dropdown built on command + popover |
| `chart.tsx` | recharts wrapper for the analytics charts |
| `image-crop-dialog.tsx` | Image cropping dialog (uses `react-easy-crop`) for logo and header image upload |

### `components/forms/` — Auth & Profile Forms

| File | Purpose |
|------|---------|
| `LoginForm.tsx` | Email/password login form using react-hook-form + `login` action |
| `SignUpForm.tsx` | Registration form using react-hook-form + `sign-up` action |
| `new-password-form.tsx` | New password entry form for the reset flow |
| `BusinessOnboardingForm.tsx` | Multi-step form for business onboarding (name, category, description, images) |
| `CustomerOnboardingForm.tsx` | Multi-step form for customer profile completion |
| `CompleteProfileForm.tsx` | Standalone form for completing a partial profile |
| `changeUsernameForm.tsx` | Change username form |

### `components/common/` — Shared Feature Components

| File | Purpose |
|------|---------|
| `MarketingNav.tsx` | Top navigation bar for marketing pages (landing, browse) |
| `MarketingNavShell.tsx` | Wrapper that conditionally renders `MarketingNav` |
| `AccountDetails.tsx` | Account settings form (profile photo, address, personal info) |
| `ConsentBanner.tsx` | Cookie/POPIA consent banner shown at first visit |
| `ProductOrderActions.tsx` | Buyer/seller action buttons on a product order (confirm, dispute, cancel) |
| `ProductOrderChat.tsx` | Real-time-style chat panel attached to a product order |
| `ProductOrderTimeline.tsx` | Visual timeline showing order status progression |
| `ServiceConversationDetail.tsx` | Full service chat UI — messages, quote panel, milestone list |
| `service-conversation-detail.tsx` | Lower-level version / alternate export of the above |
| `allocation-progress.tsx` | Progress bar showing TradeSafe allocation state |
| `CartItemControls.tsx` | Quantity +/- controls for cart items |
| `CheckoutCartButton.tsx` | Checkout CTA with fee breakdown preview |
| `DeliveryAddressCheckout.tsx` | Address form shown during product checkout |
| `FeeBreakdown.tsx` | Shows platform fee + TradeSafe fee breakdown |
| `CountdownTimer.tsx` | Generic countdown clock (used for auto-confirm and dispute timers) |
| `DisputeCountdown.tsx` | Countdown specific to the dispute response window |
| `EvidenceSubmissionDialog.tsx` | Dialog for uploading dispute evidence |
| `PaymentSuccess.tsx` | Post-payment success message component |
| `PaymentFailure.tsx` | Post-payment failure message component |

### `components/dashboard/` — Seller Dashboard Components

| File | Purpose |
|------|---------|
| `DashboardShell.tsx` | Page wrapper with sidebar + main content area for the seller dashboard |
| `Sidebar.tsx` | Seller dashboard sidebar navigation links |
| `SignOutButton.tsx` | Sign-out button in the sidebar |
| `ConfirmDeliveryButton.tsx` | Seller "mark as delivered" button |
| `MarkDeliveredButton.tsx` | Alternative delivery confirmation button |
| `SellerOrderActions.tsx` | Full action panel on the seller order detail page |
| `SendForDeliveryModal.tsx` | Modal to confirm sending an order for delivery |
| `MilestoneCalendarWidget.tsx` | Mini milestone calendar widget for the dashboard home |

#### `components/dashboard/menu/`

| File | Purpose |
|------|---------|
| `OverviewTab.tsx` | Menu overview tab showing section/listing summary |
| `ItemsTab.tsx` | Tab showing all listings in a section |
| `CategoriesTab.tsx` | Tab for managing listing categories |
| `ItemCard.tsx` | Card component for a single listing in the menu manager |
| `ItemFormDialog.tsx` | Create/edit listing dialog (used for both products and services) |
| `SectionFormDialog.tsx` | Create/edit section dialog |
| `ProductListingForm.tsx` | Product-specific fields within the listing form |
| `ServiceListingForm.tsx` | Service-specific fields within the listing form |
| `SubcategoryBadge.tsx` | Badge showing the subcategory tag on a listing card |
| `EmptyState.tsx` | Empty state prompt when a business has no listings yet |

#### `components/dashboard/finances/`

| File | Purpose |
|------|---------|
| `FinancesClient.tsx` | Seller finances page — charts and transaction table |
| `CustomerFinancesClient.tsx` | Customer finances page — payment history and escrow balances |

#### `components/dashboard/forms/`

| File | Purpose |
|------|---------|
| `ServiceFormBuilderSection.tsx` | Drag/drop section of the service intake form builder |
| `ServiceFormFieldEditor.tsx` | Edit an individual field in a service form |
| `ServiceFormPreview.tsx` | Live preview of the form as the seller builds it |

#### `components/dashboard/analytics/`

| File | Purpose |
|------|---------|
| `AnalyticsDashboardClient.tsx` | Full analytics dashboard — recharts graphs for revenue, views, demographics |

#### `components/dashboard/milestones/`

| File | Purpose |
|------|---------|
| `OwnerMilestoneCalendar.tsx` | Full-page milestone calendar for the seller milestones page |

### `components/browse/` — Marketplace Browse Components

| File | Purpose |
|------|---------|
| `BusinessPageNav.tsx` | Sticky tabs navigation on a business profile page (Products / Services) |
| `ImageCarousel.tsx` | Swipeable image carousel for listing photos |
| `AddToCartButton.tsx` | "Add to cart" button on product listing pages |
| `StartServiceConversationButton.tsx` | "Get a quote" button that opens a service conversation |

### `components/emails/` — Transactional Email Templates

React Email components rendered server-side and sent via Resend.

| File | Purpose |
|------|---------|
| `welcome.tsx` | Welcome email sent on sign-up |
| `escrow-cancel-request.tsx` | Email notifying the other party of a cancellation request |
| `escrow-cancel-decision.tsx` | Email with the cancellation decision outcome |
| `escrow-delivery-confirmation.tsx` | Email confirming delivery to both parties |
| `escrow-dispute.tsx` | Email notifying parties a dispute was opened |

### `components/custom/` — Custom Utility Components

| File | Purpose |
|------|---------|
| `customFormError.tsx` | Red error message box for form-level errors |
| `customFormSuccess.tsx` | Green success message box for form confirmations |

### `components/email-components/`

| File | Purpose |
|------|---------|
| `EmailFooter.tsx` | Reusable footer block shared across all email templates |

---

## `src/` — Backend / Domain Layer

### `src/db/`

| File | Purpose |
|------|---------|
| `index.ts` | Drizzle client singleton — connects to `DATABASE_URL` using the `postgres` driver |
| `schema.ts` | **Single source of truth for the database schema** (~1300 lines). Defines all Drizzle table objects: `profiles`, `businesses`, `listings`, `sections`, `product_cart`, `orders`, `order_messages`, `service_conversations`, `service_messages`, `quotes`, `quote_line_items`, `service_milestones`, `service_milestone_allocations`, `escrow_transactions`, `tradesafe_reconciliation_jobs`, `reviews`, `cost_items`, `cost_entries`, and more |

### `src/graphql/` — TradeSafe GraphQL Client Calls

Each file wraps one TradeSafe GraphQL operation.

#### `src/graphql/mutations/`

| File | Purpose |
|------|---------|
| `allocation-create.ts` | Create a new TradeSafe allocation (escrow hold) |
| `allocation-start-delivery.ts` | Mark an allocation as "in delivery" on TradeSafe |
| `allocation-accept-delivery.ts` | Accept delivery on TradeSafe (releases funds) |
| `allocation-decline-delivery.ts` | Decline delivery (opens dispute on TradeSafe) |
| `allocation-cancel.ts` | Cancel an allocation on TradeSafe |
| `token-create.ts` | Create a TradeSafe identity token for a user |

#### `src/graphql/queries/`

| File | Purpose |
|------|---------|
| `get-allocation.ts` | Fetch a single allocation's current state from TradeSafe |
| `get-transaction.ts` | Fetch a TradeSafe transaction (parent of allocations) |

### `src/lib/` — Business Logic Helpers

| File | Purpose |
|------|---------|
| `money.ts` | ZAR formatting helpers (`formatZAR`, `centsToRand`, etc.) |
| `fee-calculator.ts` | Computes the 2.5% Survex commission and TradeSafe fee on any amount |
| `storage.ts` | Supabase Storage helpers for uploading listing images and business logos |
| `tradesafe-client.ts` | Authenticated GraphQL client for TradeSafe API requests |
| `tradesafe-token.ts` | Fetches/refreshes the TradeSafe OAuth token stored on a profile |
| `escrow.ts` | Core escrow state-machine helpers — validates transitions, maps TradeSafe status to internal states |
| `milestone.ts` | Helpers for computing milestone progress and payment amounts |

### `src/domains/tradesafe/` — TradeSafe Background Worker Domain

| Path | Purpose |
|------|---------|
| `repositories/job-repo.ts` | Postgres job queue — `claimJob`, `completeJob`, `failJob` for the reconciliation worker |
| `scheduler.ts` | Schedules new reconciliation jobs when allocations need syncing |

---

## `workers/`

| File | Purpose |
|------|---------|
| `tradesafe-worker.ts` | Long-running background process (`npm run worker`). Claims jobs from `tradesafe_reconciliation_jobs`, polls TradeSafe for allocation state, runs timeout automations (auto-accept after 24h, auto-cancel after 24h, escalate disputes after 3 rounds), writes state transitions. Must never downgrade local terminal states (DISPUTED, CANCELLED, etc.) |

---

## `lib/` — Next.js App-Layer Helpers

| Path | Purpose |
|------|---------|
| `lib/supabase/server.ts` | Creates a server-side Supabase client (reads cookies) |
| `lib/supabase/client.ts` | Creates a browser-side Supabase client |
| `lib/supabase/middleware.ts` | Refreshes the Supabase session on every non-API request |
| `lib/get-current-user.ts` | Server helper — returns the authenticated user or throws |
| `lib/get-current-user-profile.ts` | Server helper — returns the full `profiles` row for the current user |
| `lib/utils.ts` | `cn()` utility (clsx + tailwind-merge) |

---

## `middleware.ts`

Next.js middleware entry point. Calls `lib/supabase/middleware.ts` to refresh the session on every non-`/api`, non-static request. Also enforces route guards (redirect unauthenticated users away from `/dashboard` and `/customer-dashboard`).

---

## `validation/` — Zod Schemas

One file per domain. All `react-hook-form` schemas and server action input validation live here.

| File | Purpose |
|------|---------|
| `login.ts` | Email + password validation |
| `sign-up.ts` | Registration fields |
| `reset-password.ts` | Password reset email field |
| `business-onboarding.ts` | Business onboarding form fields |
| `customer-onboarding.ts` | Customer onboarding form fields |
| `complete-profile.ts` | Complete-profile form fields |
| `changeUsername.ts` | Username change validation |
| `listing.ts` | Product/service listing create/edit fields |
| `section.ts` | Menu section create/edit fields |
| `quote.ts` | Quote creation and response |
| `service-chat.ts` | Service message send |
| `service-form.ts` | Service intake form builder fields |
| `reviews.ts` | Review submission (stars + text) |
| `costs.ts` | Cost entry fields |
| `finances.ts` | Finances filter/query params |
| `analytics.ts` | Analytics query params (date range, filters) |

---

## `drizzle/` — SQL Migrations

Auto-generated by `drizzle-kit generate`. Each `.sql` file is one migration applied in order. The `meta/_journal.json` tracks which migrations have been applied.

---

## `docs/` — Architecture Documentation

| File | Purpose |
|------|---------|
| `custom-escrow-architecture.md` | Full escrow lifecycle design — states, transitions, who owns what |
| `transaction-lifecycle.md` | End-to-end transaction flow from cart to payout |
| `transaction-states.md` | Enum definitions for all internal escrow states |
| `dispute-and-cancellation-architecture.md` | Dispute and cancellation flows, consent mechanism, arbitration |
| `milestone-transaction-architecture.md` | Service milestone payment architecture — one TradeSafe allocation per milestone |
| `database-schema.md` | Human-readable schema documentation |
| `analytics-sample-queries.md` | Sample SQL queries for the analytics endpoints |
| `ui-audit.md` | UI consistency audit notes |
| `mobile-audit.md` | Mobile responsiveness audit notes |
| `supabase-clients-and-middleware.md` | How Supabase client/server/middleware split works |
| `local-webhook-testing.md` | How to test TradeSafe webhooks locally |
| `implementation-plan.md` | Historical implementation roadmap |
| `recommended-transaction-refactor-plan.md` | Proposed escrow refactor notes |
| `transaction-system-audit.md` | Audit of the transaction system |
| `claude-context.md` | Extra Claude Code context notes |
| `claude-schema.md` | Schema snapshot for Claude context |

---

## `scripts/` — Developer Tooling

| Path | Purpose |
|------|---------|
| `scripts/guide-capture/01-identities.ts` | Creates Supabase test user identities for guide screenshot captures |
| `scripts/guide-capture/02-seed.ts` | Seeds the database with realistic guide journey data (conversations, quotes, milestones) |
| `scripts/guide-capture/03-capture.ts` | Playwright script that logs in as each test user and captures screenshots for every guide step |

---

## `survex-content/` — Remotion Video Content (Separate Sub-project)

A nested Remotion project for creating animated marketing/demo videos. It is completely separate from the Next.js app and is not deployed alongside it.

| Path | Purpose |
|------|---------|
| `survex-content/src/Root.tsx` | Remotion root composition |
| `survex-content/src/compositions/` | Individual video compositions |
| `survex-content/src/reference-scenes/` | Library of reusable animation primitives grouped by type: `TextAnimations`, `RollerAnimations`, `ParticleAnimations`, `LiquidAnimations`, `ShapeAnimations`, `EffectAnimations`, `ThemeAnimations`, `TransitionAnimations`, `LayoutAnimations`, `ListAnimations`, `LogoAnimations`, `DemoAnimations`, `UIAnimations` |

---

## `.claude/` — Claude Code Configuration

| File | Purpose |
|------|---------|
| `settings.json` | Project-level Claude Code permissions (allowed tools, hooks) |
| `settings.local.json` | Local overrides (not committed) |

---

## `.superpowers/sdd/` — Subagent-Driven Development Artefacts

Internal planning and review files generated by the Claude Code superpowers workflow. Not production code. Contains task briefs, diff reviews, and progress tracking from past development sessions.
