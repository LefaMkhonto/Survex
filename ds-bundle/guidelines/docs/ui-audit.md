# Survex UI Audit

_Generated 2026-06-20. Read-only audit — no source files modified._

---

## Tailwind / Design Token Baseline

**Setup:** Tailwind v4, configured via `app/globals.css` (no `tailwind.config.js`). Uses `@import "tailwindcss"` + `@import "shadcn/tailwind.css"`.

**CSS variables defined in `:root`:**

| Token | Value | Effective color |
|---|---|---|
| `--primary` | `oklch(0.205 0 0)` | Near-black (~#1a1a1a) |
| `--primary-foreground` | `oklch(0.985 0 0)` | Near-white |
| `--secondary` | `oklch(0.97 0 0)` | Very light gray |
| `--accent` | `oklch(0.97 0 0)` | Same as secondary (light gray) |
| `--destructive` | `oklch(0.577 0.245 27.325)` | Red |
| `--background` | `oklch(1 0 0)` | White |
| `--card` | `oklch(1 0 0)` | White |
| `--muted` | `oklch(0.97 0 0)` | Light gray |
| `--border` | `oklch(0.922 0 0)` | Light gray border |
| `--radius` | `0.625rem` | 10px base, with sm/md/lg/xl/2xl/3xl/4xl scale |

**Critical finding:** The entire token palette is achromatic (zero chroma). There are **no brand colors** in the token system. `bg-primary` renders as near-black. This means almost no page uses tokens for brand/action colors — everything is hardcoded Tailwind named colors (`blue-600`, `green-600`, `slate-*`, etc.).

**Font:** Geist Sans (`--font-geist-sans`) and Geist Mono declared in `app/layout.tsx`, but `globals.css` body declares `font-family: Arial, Helvetica, sans-serif` — a conflict. The `@theme inline` block maps `--font-sans: var(--font-sans)` (self-referential, effectively empty).

**No custom spacing or sizing tokens defined.**

---

## Page-by-Page Audit

### / (Home / Landing — `app/page.tsx`)

**Buttons:**
- Nav "Sign In": raw `<Link>` styled as `rounded-full px-4 py-2 text-sm text-gray-600 hover:bg-gray-100` (no Button component)
- Nav "Sign Up": raw `<Link>` styled as `rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700`
- Role cards: styled `<Link>` wrappers with no button

**Cards/Containers:**
- Feature cards: `p-6 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50`
- Role-selection cards: `p-8 rounded-2xl border-2 border-gray-200 hover:border-blue-500 hover:shadow-lg` (customer) and same with `hover:border-green-500` (seller)

**Colors (hardcoded):**
- `text-blue-600`, `bg-blue-600`, `hover:bg-blue-700` — primary action color
- `text-green-600` — seller role card icon and CTA text
- `bg-green-100`, `hover:bg-green-200` — seller icon background
- `bg-blue-100`, `hover:bg-blue-200` — customer icon background
- `border-gray-200`, `bg-gray-50`, `text-gray-600`, `text-gray-900`
- `bg-linear-to-r from-blue-600 to-blue-800` — hero heading gradient

**Typography:**
- H1: `text-5xl sm:text-6xl font-bold` (hero) — largest heading in codebase
- H2: `text-3xl font-bold` (sections)
- H3: `text-lg font-semibold` (feature cards), `text-2xl font-bold` (role cards)
- Body: `text-xl text-gray-600` (hero subtext), `text-gray-600`

**Spacing:**
- Section padding: `py-20` (hero, CTA), `py-16` (features), `px-4 sm:px-6 lg:px-8`
- Card padding: `p-6`, `p-8` (role cards)

**Components used:** lucide icons, no shadcn components. Entirely custom markup.

**Notes:** This is the current landing page — the one to be replaced in Phase 2. Generic "marketplace SaaS" template feel. Customer-first framing ("I'm a Customer" appears before "I'm a Business Owner"). Does not match the rest of the app visually.

---

### /login (`app/login/page.tsx` + `components/forms/LoginForm.tsx`)

**Buttons:**
- Submit "Sign In": shadcn `Button` with `className="w-full bg-green-600 hover:bg-green-700 text-white"` — overrides default variant with hardcoded green
- "Forgot Password?": shadcn `Button` with `variant="link"` — uses token correctly
- Raw `<button>` for password toggle: `text-gray-600 hover:text-gray-900` (no Button)

**Cards/Containers:**
- Outer: `flex items-center justify-center min-h-screen bg-white`
- Form box: `flex flex-col rounded-xl p-6 ring-1 ring-black max-w-125 w-full mx-4`
  - Uses `ring-1 ring-black` — not using `--border` token, not using shadcn Card

**Colors (hardcoded):**
- `bg-green-600 hover:bg-green-700` — submit button
- `text-blue-600 hover:text-blue-700` — "Create one" link
- `ring-black` — form container outline

**Typography:**
- H1: `text-2xl font-bold`
- Labels: shadcn FormLabel (uses token)
- Descriptions: shadcn FormDescription (uses `text-muted-foreground` token)

**Spacing:** `space-y-6` form fields, `p-6` container

**Components used:** shadcn Button, Form, FormField, FormItem, FormLabel, FormControl, FormDescription, FormMessage, Input; custom FormError/FormSuccess

---

### /sign-up (`app/sign-up/page.tsx` + `components/forms/SignUpForm.tsx`)

**Buttons:**
- Submit "Create Account": shadcn `Button` with `className="w-full bg-green-600 hover:bg-green-700 text-white"`
- Raw `<button>` for password toggle: `text-gray-600 hover:text-gray-900`

**Cards/Containers:** Identical to /login: `flex flex-col rounded-xl p-6 ring-1 ring-black max-w-125`

**Colors:** Same as /login — `bg-green-600`, `text-blue-600`

**Typography:** H1 `text-2xl font-bold`, same form patterns as login

**Spacing:** `space-y-6`, `p-6` — consistent with login

**Components used:** Same as login plus Checkbox

**Notes:** Visually near-identical to /login. Consistent within the auth pair but inconsistent with rest of app.

---

### /new-password (`app/new-password/page.tsx` + `components/forms/new-password-form.tsx`)

Not read in detail — same container pattern as login (`mx-4` wrapper). Shares the same form scaffolding.

---

### /onboarding (`app/onboarding/`)

**Layout:** `min-h-screen bg-gray-50` (onboarding layout) vs `w-full min-h-screen bg-linear-to-br from-gray-50 to-gray-100` (page)

**Buttons:**
- "Back" / "Next" / "Complete Setup": shadcn `Button` with `flex-1` sizing; Next/Submit use `bg-green-600 hover:bg-green-700`
- Back: shadcn `Button variant="outline"` — uses token (renders with border, muted hover)

**Cards/Containers:**
- Form wrapper: `w-full max-w-2xl mx-auto p-6`
- Progress bar: `w-full h-2 bg-gray-200 rounded-full overflow-hidden` with `bg-green-600` fill
- Conditional delivery checkbox area: `flex flex-row items-start space-x-3 rounded-md border p-4`

**Colors:**
- `bg-green-600` — progress bar fill, Next/Submit button
- `text-gray-700`, `bg-gray-200`, `text-gray-900`
- `text-orange-600` — category limit warning

**Typography:** H2 `text-2xl font-bold` per step, `text-2xl font-bold text-gray-900` for page H1 (but `text-4xl font-bold text-gray-900` in the page wrapper)

**Spacing:** `space-y-6` throughout, `gap-4` for button row, `p-6` container

**Components used:** shadcn Button, Form, FormField, FormItem, FormLabel, FormControl, FormDescription, FormMessage, Input, Textarea, Select, Checkbox, Label; ImageCropDialog

---

### /customer-onboarding (`app/customer-onboarding/`)

**Buttons:**
- "Next" (step 1→2): shadcn `Button` with `className="bg-blue-600 hover:bg-blue-700 text-white"` — **blue, not green** (different from business onboarding which uses green)
- "Complete Profile" (step 2): shadcn `Button` with `className="bg-green-600 hover:bg-green-700 text-white"` — green
- "Previous": shadcn `Button variant="outline"`

**Cards/Containers:**
- Page: `min-h-screen bg-white flex items-center justify-center p-4`
- Inner: `w-full max-w-2xl`
- Step indicator: `h-2 w-8 rounded-full` dots — `bg-blue-600` when active

**Colors:**
- `bg-blue-600` — Next button and step dots
- `bg-green-600` — Complete button

**Typography:** H1 `text-3xl font-bold` (page), H2 `text-xl font-semibold` (step titles)

**Components used:** shadcn Button, Input, Select, Checkbox (from StartService dialog); custom Field/FieldLabel/FieldError from `components/ui/field` — **different form pattern** from business onboarding which uses shadcn Form/FormField

**Notes:** Inconsistency: business onboarding uses `Form/FormField/FormLabel/FormMessage` (shadcn form pattern), customer onboarding uses `Field/FieldLabel/FieldError` (a different, separate form field component). The "Next" button color also differs between the two flows (blue vs green).

---

### /dashboard (layout + home — `app/dashboard/`)

**Layout:** `flex h-screen bg-gray-50`
- Sidebar: `w-64 bg-white border-r border-gray-200 flex flex-col`
- Nav links: `flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-100`
- Sign out: shadcn `Button variant="ghost"` with overridden className (custom, not relying on variant)

**Dashboard home containers:**
- Active Orders: `bg-white border rounded-xl p-6` (rounded-xl, white bg)
- Listings / Recent Completed / Settings / Analytics: `bg-gray-50 border rounded-lg p-6` (rounded-lg, gray-50 bg)
- Individual order rows: `rounded-lg border bg-gray-50 p-4`

**Buttons:** No action buttons on this page directly; uses shadcn Badge

**Colors:**
- `bg-gray-50`, `border-gray-200` — sidebar and layout
- `text-gray-700`, `hover:bg-gray-100` — nav
- `text-red-600` — error messages
- Status badge colors: `bg-slate-100`, `bg-blue-50`, `bg-amber-50`, `bg-violet-50`, `bg-emerald-50`, `bg-red-50`, `bg-rose-50` — full set of semantic status colors
- Note: status badge colors use both `bg-red-50` AND `bg-rose-50` for "cancelled" vs "disputed" — very similar

**Typography:**
- H1: `text-3xl font-bold mb-6`
- H3 cards: `text-lg font-semibold mb-4`

**Spacing:** `p-6` (main content + card containers), `gap-6` grid

**Components used:** shadcn Badge, Separator; lucide icons

---

### /dashboard/menu (`app/dashboard/menu/page.tsx`)

**Buttons:** Uses shadcn Tabs
**Cards/Containers:** None at page level — delegates to tab components
**Typography:** H1 `text-3xl font-bold mb-2`, subtitle `text-gray-600`
**Spacing:** `mb-6` for heading block, TabsList `mb-6`
**Components used:** shadcn Tabs, TabsList, TabsTrigger, TabsContent

---

### /dashboard/chats (`app/dashboard/chats/page.tsx`)

**Buttons:** Raw `<Link>` with `text-blue-600 hover:underline` for link in table cell
**Cards/Containers:** `bg-white border rounded-lg overflow-hidden` table container, `thead bg-gray-50 border-b`
**Colors:** `text-blue-600`, `text-gray-500`, `text-red-600`
**Typography:** H1 `text-3xl font-bold mb-2`, `text-sm` table
**Spacing:** `space-y-6`, `px-4 py-3` table cells
**Components used:** None (plain HTML table)

---

### /dashboard/chats/[conversationId]

Delegates to `ServiceConversationDetail` component — not audited separately.

---

### /dashboard/forms (`app/dashboard/forms/page.tsx`)

**Cards/Containers:** `bg-white border rounded-lg overflow-hidden` — same table pattern as chats
**Typography:** H1 `text-3xl font-bold mb-2`
**Spacing:** `space-y-6`, `px-4 py-3` table cells
**Components used:** Plain HTML table; ServiceFormBuilderSection

---

### /dashboard/milestones (`app/dashboard/milestones/page.tsx`)

**Cards/Containers:** None at page level — delegates to OwnerMilestoneCalendar
**Typography:** H1 `text-3xl font-bold mb-2`, subtitle `text-gray-600`
**Spacing:** `space-y-6`

---

### /dashboard/quotes (`app/dashboard/quotes/page.tsx`)

**Cards/Containers:** `bg-white border rounded-lg overflow-hidden` — same table pattern
**Typography:** H1 `text-3xl font-bold mb-2`
**Spacing:** `space-y-6`, `px-4 py-3`
**Components used:** Plain HTML table

---

### /dashboard/orders (`app/dashboard/orders/page.tsx`)

**Buttons:** None — order rows are `<Link>` styled as cards
**Cards/Containers:**
- Order rows: `rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 hover:shadow-sm` (uses slate, not gray)
- Empty state: `rounded-xl border border-slate-200 bg-white p-8 text-center`

**Colors:** `text-slate-*` — consistent slate usage (this is newer code)
- Same semantic badge colors as dashboard home (status pills)

**Typography:**
- H1: `text-2xl font-bold` — **different from other dashboard pages which use `text-3xl`**
- H2: `text-lg font-semibold`
- Subtitle: `text-sm text-slate-500` (slate, not gray)

**Spacing:** `space-y-6`, `space-y-8` between sections, `p-4` order cards

**Components used:** shadcn Badge; no shadcn Card (uses custom card-like divs)

**Notes:** This page uses `slate-*` colors everywhere while most dashboard pages use `gray-*`. H1 is `text-2xl` not `text-3xl`.

---

### /dashboard/orders/[orderId] (`app/dashboard/orders/[orderId]/page.tsx`)

**Buttons:** None directly — SellerOrderActions handles this
**Cards/Containers:**
- shadcn `Card` used for Order Details and Order Chat sections — **this is the main page using the real Card component**
- Info tiles: `rounded-xl border border-slate-200 p-3`
- Delivery address: `rounded-xl border border-blue-200 bg-blue-50 p-4`
- Tracking: `rounded-xl border border-amber-200 bg-amber-50 p-4`
- Items: `rounded-2xl border border-slate-200 p-4` (note: rounded-2xl vs rounded-xl elsewhere)
- Fee breakdown: `rounded-xl border border-slate-200 p-4`
- Terminal banners: `rounded-2xl border border-red-200/emerald-200/orange-200 bg-*/p-4`

**Colors:** Consistent `slate-*` usage; semantic amber/emerald/red/orange/violet for state

**Typography:**
- H1: `text-2xl font-bold`
- Section labels: `text-sm font-semibold text-slate-900`

**Spacing:** `space-y-6`, `gap-6` grid

**Components used:** shadcn Card, CardHeader, CardTitle, CardDescription, CardContent, Badge; custom ProductOrderTimeline, ProductOrderChat, SellerOrderActions, ConsentBanner

---

### /customer-dashboard (layout + home)

**Layout header:** `border-b border-slate-200 bg-white/90 backdrop-blur` — **different header style** from seller dashboard (which uses sidebar). Customer dashboard has a top nav header, seller uses sidebar.

**Home page containers:**
- Stat cards: `border rounded-lg p-4 bg-white` (rounded-lg, p-4) — different from seller dashboard cards (which use `rounded-xl p-6`)
- Table sections: `bg-white border rounded-lg overflow-hidden` — same as seller chats/forms/quotes
- Calendar section: `bg-white border rounded-lg p-4`

**Typography:**
- H1: `text-3xl font-bold mb-2`
- Stat numbers: `text-2xl font-semibold`
- Section headings: `font-semibold` (no explicit size)

**Colors:** Mixes `text-gray-*` and `text-slate-*` — `text-gray-600` for subtitle, `text-gray-500` for stat labels, `text-blue-600` for links

**Spacing:** `max-w-7xl mx-auto p-6 space-y-8`, `px-4 py-3` table cells, `p-4` stat cards

**Components used:** shadcn Badge; plain HTML tables

**Notes:** The customer dashboard uses `border rounded-lg p-4` stat cards while seller dashboard uses `bg-gray-50 border rounded-lg p-6` — same pattern but different padding and background.

---

### /customer-dashboard/cart

**Cards/Containers:**
- Page: `mx-auto max-w-6xl space-y-6 p-6`
- shadcn `Card` used for cart items and checkout summary — correctly uses token-based card
- Cart item rows: `rounded-2xl border border-slate-200 p-4`
- Delivery threshold notice: `rounded-lg bg-amber-50 border border-amber-200 p-2.5`
- Thumbnail: `h-16 w-16 rounded-lg bg-slate-100`

**Colors:** Consistent `slate-*`; amber for delivery notices

**Buttons:** shadcn `Button` via CartItemControls and CheckoutCartButton (not directly visible here)

**Components used:** shadcn Card, CardHeader, CardTitle, CardDescription, CardContent, Badge; CartItemControls, DeliveryAddressCheckout

---

### /customer-dashboard/orders

Near-identical pattern to `/dashboard/orders` — uses `slate-*`, `rounded-xl border`, `p-4` card rows, `text-3xl font-semibold tracking-tight` H1 (slightly different from seller which uses `text-2xl font-bold`).

---

### /customer-dashboard/orders/[orderId]

Same structure as seller order detail — uses shadcn `Card`, `slate-*`, semantic status colors. Nearly identical layout with slight copy differences.

---

### /browse (`app/browse/` — browse-page-client.tsx)

**Nav header:** Duplicate of home page nav: `sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur-sm` — **duplicated nav markup** (not a shared component)

**Buttons:**
- Search submit: raw `<button>` with `bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg` — not using shadcn Button
- Sign Up link: `rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700` — matching home nav
- Cart badge: custom `inline-flex h-5 min-w-5 rounded-full bg-blue-600 px-1.5` inline badge
- "View Business" in BusinessCard: raw `<Link>` styled `block w-full bg-blue-600 text-white py-2 px-4 rounded-lg text-sm font-medium`

**Cards/Containers:**
- BusinessCard: `border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg bg-white` — different from other cards (uses `overflow-hidden`, no explicit padding on outer container)
- Logo area: `w-full h-40 bg-gray-100 flex items-center justify-center`
- Placeholder: `bg-linear-to-br from-blue-50 to-blue-100`
- Category badges: `inline-block text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded`

**Colors:**
- `bg-blue-600`, `text-blue-600`, `hover:bg-blue-700` — dominant blue
- `text-gray-*` throughout
- `bg-blue-50`, `border-blue-200` — unauthenticated banner

**Typography:**
- Page H1: `text-3xl font-bold mb-6`
- Business card H3: `text-lg font-semibold`

**Search input:** Raw `<input>` with `border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500` — not using shadcn Input, and uses blue focus ring (inconsistent with shadcn Input which uses `--ring` token)

**Components used:** No shadcn components on this page (client component)

---

### /browse/[businessId]

**Containers:**
- Service/product listings: `border rounded-lg p-4 bg-white space-y-3 hover:shadow-lg` (`article` elements)
- Image: `overflow-hidden rounded-lg bg-gray-100 h-48`

**Buttons:**
- "Start Service": via StartServiceConversationButton — raw `<button>` with `inline-flex rounded-md bg-blue-600 px-4 py-2 text-white text-sm font-medium hover:bg-blue-700`
- "View Details" (service): raw `<Link>` with `block w-full border border-blue-600 text-blue-700 py-2 px-4 rounded-lg`
- "Add to Cart": via AddToCartButton — raw `<button>` (no cart groups) or shadcn Button (with groups)
- "View Details" (product): raw `<Link>` with `block w-full border border-gray-300 text-gray-700 py-2 px-4 rounded-lg` — **different border from service "View Details"**

**Colors:** `text-gray-600`, `bg-gray-100`, `bg-blue-600`, `text-blue-600/700`

**Typography:**
- Business H1: `text-3xl font-bold`
- Section H2: `text-2xl font-semibold`
- Item H3: `text-lg font-semibold`

**Spacing:** `max-w-6xl mx-auto p-6 space-y-8`, `gap-4` grid

**Components used:** StartServiceConversationButton, AddToCartButton (both use non-shadcn raw button internally in some code paths)

---

### /browse/[businessId]/listing/[listingId]

**Nav header:** Third copy of the same sticky nav pattern (custom per-page)

**Containers:**
- Page: `min-h-screen bg-white`
- Pricing sidebar: `sticky top-20 bg-gray-50 rounded-lg border border-gray-200 p-6` — matches home feature cards (rounded-lg, p-6, border-gray-200, bg-gray-50)
- Image grid: `overflow-hidden rounded-lg bg-gray-100 h-72`
- Quote note: `rounded-md border border-dashed bg-gray-50 px-4 py-3 text-sm text-gray-600` (rounded-md — the only place in the codebase)
- Unavailable badge: `text-center py-2 px-4 bg-gray-200 rounded text-gray-600 text-sm font-medium` — `rounded` (not rounded-lg)

**Buttons:** Provided by StartServiceConversationButton/AddToCartButton

**Typography:**
- (Listing detail) sticky header: `font-semibold text-gray-900`
- H2: `text-2xl font-bold`
- H3: `text-lg font-semibold`
- Price: `text-3xl font-bold text-gray-900`

**Spacing:** `py-8`, `px-4 sm:px-6 lg:px-8`, `max-w-4xl`

---

### /account-details (`app/account-details/`)

**FLAGGED — significantly different visual style from the rest of the app.**

**Layout:** No shared layout — uses green-themed page header
- Page bg: `min-h-screen bg-linear-to-b from-green-50 to-white`
- Header bar: `bg-green-900 text-white py-8 px-4 md:px-8 shadow-md`
- Back button: shadcn `Button variant="ghost"` with `className="text-white hover:bg-green-800 hover:text-white"` override

**Colors:**
- `bg-green-900` — header — **unique to this page, not used anywhere else**
- `from-green-50 to-white` — gradient — **unique**
- `text-gray-200`, `hover:bg-green-800` — within header

**Typography:**
- H1: `text-3xl md:text-4xl font-bold` (responsive — different from all other pages)
- Subtitle: `text-gray-200 mt-2 text-sm md:text-base`

**Spacing:** `py-8 px-4 md:px-8`, `max-w-7xl mx-auto px-4 md:px-8 py-8`

**Components used:** shadcn Button with ghost variant; AccountDetails component (not audited in detail)

**Notes:** This page looks like it was built at a very different point in time and has an entirely different brand feel. The `bg-green-900` header evokes a government/banking site, not a marketplace. The rest of the app uses no full-page color headers. This is the most visually divergent page in the codebase.

---

### /account-details/change-username

Near-identical structure to /account-details — same `bg-green-900` header, same gradient background. Consistent within the sub-section, but isolated from the rest of the app.

---

### /admin/disputes (`app/admin/disputes/page.tsx`)

**Cards/Containers:**
- shadcn `Card` used for each DisputeCard and empty state
- Card hover: `hover:border-violet-300 hover:shadow-sm` — custom hover colors on Card

**Colors:** `text-slate-*`, semantic status colors (rose, emerald, orange, slate)

**Typography:**
- H2: `text-2xl font-bold text-slate-900`
- H2 resolved: `text-xl font-semibold text-slate-600`

**Spacing:** `space-y-8`, `space-y-4`, `space-y-3`

**Components used:** shadcn Card, CardContent, Badge

---

### /admin/disputes/[transactionId]

**Buttons:**
- shadcn `Button variant="outline" size="sm"` — Escalate to TradeSafe, Cancel buttons
- shadcn `Button size="sm" className="w-full bg-emerald-700 hover:bg-emerald-800"` — Full Release (hardcoded emerald)
- shadcn `Button variant="outline" size="sm" className="w-full border-rose-300 text-rose-800 hover:bg-rose-100"` — Full Refund consent (custom rose)

**Cards/Containers:** shadcn Card throughout; action sections use `rounded-xl border border-rose-200 bg-rose-50` / `border-emerald-200 bg-emerald-50` / `border-slate-200` containers

**Colors:** `text-slate-*` predominantly; rose/emerald for action sections; `bg-violet-50 border-violet-200` for consent status

**Typography:**
- H2: `text-xl font-bold text-slate-900`
- Consent heading: uppercase tracking-wide `text-xs font-semibold text-violet-800`

**Components used:** shadcn Card, Badge, Button, Label, Textarea; ConsentStatus sub-component

---

### /payment/success and /payment/error (`app/payment/`)

**Containers:** `flex items-center justify-center h-screen bg-white` / inner `flex flex-col rounded-xl p-4 ring-1 ring-black max-w-125 space-y-4` — same `ring-1 ring-black` pattern as login/signup

**Buttons:** shadcn `Button` with `className="bg-green-600 text-white hover:bg-green-400"` — **different hover: `hover:bg-green-400` (lighter)** vs login which uses `hover:bg-green-700` (darker). Minor but inconsistent.

**Colors:** `bg-green-600`, `ring-black`

**Typography:** `<p>` tag — no heading

**Components used:** shadcn Button, custom FormSuccess/FormError

---

## Cross-Cutting Findings

### Button Style Summary

There are **at least 7 distinct primary button styles** in use across the app:

| Style | Usage | Component |
|---|---|---|
| `bg-green-600 hover:bg-green-700 text-white` | Login, SignUp, BusinessOnboarding, PaymentSuccess/Failure | shadcn Button with className override |
| `bg-blue-600 hover:bg-blue-700 text-white` | CustomerOnboarding "Next", raw buttons in browse | shadcn Button override or raw `<button>` |
| `bg-green-600 text-white hover:bg-green-400` | PaymentSuccess/Failure "Back" | shadcn Button (wrong hover direction — lighter, not darker) |
| `bg-emerald-700 hover:bg-emerald-800` | Admin dispute "Full Release" | shadcn Button with className override |
| `bg-primary text-primary-foreground` (near-black) | AddToCartButton "Configure & Add", dialog cancel/submit | shadcn Button default variant |
| `rounded-full bg-blue-600 px-4 py-2` | Nav "Sign Up" links | Raw `<Link>` element |
| `inline-flex rounded-md bg-blue-600 px-4 py-2` | StartServiceConversationButton, browse search | Raw `<button>` element |
| `inline-flex rounded-md bg-green-600 px-4 py-2` | AddToCartButton (no customisations path) | Raw `<button>` element |

**Conclusion:** Green-600 is used as the primary CTA color in auth flows; blue-600 is used in browse/nav/service flows. Neither maps to any design token. Shadcn's `default` variant (near-black) is used only where the developer didn't override — making it look like an unfinished button.

### Card/Container Style Summary

| Style | Rounded | Padding | Background | Usage |
|---|---|---|---|---|
| shadcn `Card` | `rounded-xl` + `ring-1` | `py-4 px-4` | `bg-card` (white) | Order details, cart, admin, customer order |
| `bg-white border rounded-xl p-6` | xl | p-6 | white | Dashboard home "Active Orders" |
| `bg-gray-50 border rounded-lg p-6` | lg | p-6 | gray-50 | Dashboard home secondary cards |
| `bg-white border rounded-lg overflow-hidden` | lg | (table headers p-3/p-4) | white | Chats, forms, quotes table containers |
| `border rounded-lg p-4 bg-white` | lg | p-4 | white | Customer dashboard stat cards |
| `rounded-2xl border-2 border-gray-200` | 2xl | p-8 | white | Landing page role-selection cards |
| `p-6 rounded-lg border border-gray-200` | lg | p-6 | white | Landing page feature cards |
| `border border-gray-200 rounded-lg overflow-hidden` | lg | n/a (inner p-4) | white | Browse BusinessCard |
| `border rounded-lg p-4 bg-white space-y-3` | lg | p-4 | white | Business profile listings |
| `rounded-xl border border-slate-200 bg-white p-4` | xl | p-4 | white | Orders list rows |
| `flex flex-col rounded-xl p-6 ring-1 ring-black` | xl | p-6 | white | Login/signup/payment form box |
| `sticky top-20 bg-gray-50 rounded-lg border border-gray-200 p-6` | lg | p-6 | gray-50 | Listing detail pricing sidebar |

**Conclusion:** Three border-radius tiers in use (`rounded-lg`, `rounded-xl`, `rounded-2xl`) for equivalent content containers. Border color inconsistency: `border-gray-200` vs Tailwind default `border` (which resolves to `--border` token). The auth form box and payment pages use `ring-1 ring-black` — a unique pattern not used elsewhere.

### Hardcoded Color Values

**All color usage is hardcoded Tailwind named colors.** The CSS token system (`--primary`, `--accent`, etc.) is almost entirely unused for brand colors.

**Green:**
- `bg-green-600`, `hover:bg-green-700` — LoginForm, SignUpForm, BusinessOnboarding, PaymentSuccess/Failure buttons
- `bg-green-900`, `hover:bg-green-800` — account-details header
- `from-green-50 to-white`, `bg-linear-to-b from-green-50` — account-details page bg
- `h-full bg-green-600` — BusinessOnboarding progress bar

**Blue:**
- `bg-blue-600`, `hover:bg-blue-700`, `text-blue-600` — home nav, browse nav, browse buttons, customer onboarding "Next", category badges, link colors
- `bg-blue-50`, `border-blue-300`, `hover:border-blue-500` — hover states, feature cards, info banners
- `bg-blue-100`, `from-blue-50 to-blue-100` — icon backgrounds, placeholder gradients

**Slate (newer code pattern — consistent within itself):**
- `text-slate-900/800/700/600/500/400` — orders pages, admin, cart, customer order detail
- `border-slate-200/300`, `bg-slate-50/100` — containers in orders/admin area

**Gray (older code pattern):**
- `text-gray-900/700/600/500/400` — home, browse, dashboard layout, login, forms
- `bg-gray-50/100/200`, `border-gray-200/300` — containers in older pages

**Semantic status colors (used consistently — keep these):**
- Amber: in-transit states
- Emerald: completed/success states
- Rose / Red: disputed / cancelled / error (minor inconsistency: `rose` for "disputed", `red` for "cancelled")
- Violet: pending confirmation
- Orange: TradeSafe escalation

### Typography Inconsistencies

| Element | Styles in use | Pages |
|---|---|---|
| Page H1 | `text-5xl sm:text-6xl font-bold` | Home hero |
| Page H1 | `text-4xl font-bold` (responsive: `text-3xl md:text-4xl`) | account-details |
| Page H1 | `text-3xl font-bold mb-6` | Dashboard home, menu, chats, forms, milestones, quotes |
| Page H1 | `text-3xl font-bold mb-2` | Customer dashboard home |
| Page H1 | `text-3xl font-semibold tracking-tight` | Customer orders, customer order detail |
| Page H1 | `text-2xl font-bold` | Seller orders list, seller order detail |
| Page H1 | `text-2xl font-bold` | Admin dispute detail |
| Auth form H1 | `text-2xl font-bold` | Login, Sign Up |
| Onboarding H1 | `text-4xl font-bold text-gray-900` | Business onboarding page wrapper |

**Subtitle/body below H1:**
- `text-gray-600` — home, dashboard pages, browse (older code)
- `text-slate-500` / `text-slate-600` — orders, admin (newer code)
- `text-muted-foreground` — only within shadcn CardDescription

**No consistent H1 size** exists. Ranges from `text-2xl` to `text-6xl` for what are semantically equivalent page-level headings.

### Spacing Inconsistencies

| Pattern | Contexts |
|---|---|
| `p-4` card padding | Customer dashboard stats, customer cart item rows, browse listing cards, admin card content (`pt-4 pb-3`) |
| `p-6` card padding | Dashboard home cards, listing detail sidebar, login/signup form box, business onboarding form |
| `p-8` card padding | Landing page role selection cards |
| `space-y-6` page sections | Most dashboard pages |
| `space-y-8` page sections | Customer dashboard home, customer/seller orders pages |
| `px-4 py-3` table cells | Chats, forms, quotes, customer dashboard tables |
| `max-w-7xl` page width | Home, browse, customer dashboard, seller dashboard, admin, account-details |
| `max-w-6xl` page width | Browse business profile, customer cart, seller/customer order detail |
| `max-w-4xl` page width | Listing detail |
| `max-w-3xl` page width | Customer orders list |
| `max-w-2xl` page width | Customer onboarding, business onboarding form |

**Key inconsistency:** The same type of "page container with max-width and p-6 padding" uses `max-w-7xl`, `max-w-6xl`, `max-w-4xl`, `max-w-3xl` across pages for no apparent structural reason (not driven by content width differences).

### Component Library Usage

**Shadcn components present and used:**
- Button, Card/CardHeader/CardTitle/CardDescription/CardContent/CardFooter, Badge, Input, Textarea, Select/SelectContent/SelectItem/SelectTrigger/SelectValue, Checkbox, Dialog/DialogContent/DialogHeader/DialogTitle/DialogDescription/DialogFooter, Tabs/TabsList/TabsTrigger/TabsContent, Form/FormField/FormItem/FormLabel/FormControl/FormDescription/FormMessage, Label, Separator, Popover, Command, Combobox — all present in `components/ui/`

**Where shadcn is bypassed with raw HTML:**
- Browse search `<input>` — custom styled, not shadcn Input
- AddToCartButton "Add to Cart" (no customisation groups path) — raw `<button>` with hardcoded green
- StartServiceConversationButton "Start Service" — raw `<button>` with hardcoded blue
- Nav "Sign Up" button — raw `<Link>` styled as button
- Browse "View Business", "View Details" — raw `<Link>` styled as button
- CustomerOnboardingForm uses `Field/FieldLabel/FieldError` (`components/ui/field`) instead of the shadcn `Form/FormField/FormLabel/FormMessage` pattern used everywhere else

**Form pattern mismatch:**
- Business onboarding, login, sign-up, new-password: use `Form/FormField/FormItem/FormLabel/FormControl/FormMessage`
- Customer onboarding: uses `Controller` + `Field/FieldLabel/FieldError` from `components/ui/field`
- Both produce similar UX but different component trees and different accessibility behavior

### Flagged Layout Issues

1. **`/account-details` and `/account-details/change-username`:** Completely divergent visual style — green-900 header, gradient page background. No shared layout file. Looks like it was scaffolded at a very different time. The page does not fit the rest of the product at all.

2. **Two distinct dashboard layout paradigms:**
   - Seller dashboard (`/dashboard`): sidebar navigation, `flex h-screen`, no top-of-page navigation
   - Customer dashboard (`/customer-dashboard`): top nav header, no sidebar
   These two represent fundamentally different UX approaches for what are both "dashboard" experiences in the same product.

3. **Three copies of the navigation header:** The same sticky nav (logo + links) appears in `app/page.tsx`, `app/browse/browse-page-client.tsx`, and `app/browse/[businessId]/listing/[listingId]/page.tsx` — three separate implementations, not a shared component. This creates drift risk and already shows minor differences (listing detail nav is narrower `max-w-4xl`, home/browse use `max-w-7xl`).

4. **Auth pages have no layout:** `/login`, `/sign-up`, `/new-password` each render their form with just a `mx-4` wrapper — no shared shell, no nav, no back link. This is functional but very minimal.

5. **Root metadata not updated:** `app/layout.tsx` still has `title: "Create Next App"` — all pages share this as their fallback title.

6. **`/customer-dashboard/page.tsx` uses `<main>` inside `<main>`:** The layout wraps children in `<main>{children}</main>` and the page itself opens with `<main className="max-w-7xl mx-auto p-6 space-y-8">` — nested `<main>` elements, invalid HTML.

---

## Phase 1, Step 2 Preview (design system proposal — to be confirmed before implementation)

_This section is a proposal, not yet applied. Awaiting your review._

### Key decisions needed

1. **Primary action color:** Green-600 (auth/onboarding) vs Blue-600 (browse/nav/service) — need to pick one for the whole product. Green reads as "SA-grounded" and is used in the higher-stakes flows (signup, checkout complete). Blue is used more casually (nav links, browse). Recommendation: consolidate on a single primary that isn't stock blue-600 or green-600 — both are very generic.

2. **Slate vs Gray:** Newer pages use `slate-*`; older pages use `gray-*` for the same roles. Recommendation: standardize on `slate` (more refined, matches newer code).

3. **Card radius tier:** `rounded-xl` appears most appropriate for content cards (used by shadcn Card, newer order pages). `rounded-lg` for smaller elements (table cells, badges, inputs). `rounded-2xl` only for oversized hero cards.

4. **Account-details pages:** Need to decide whether to bring these in line with the rest of the app or flag for rebuild. The green-900 header is the most jarring inconsistency in the codebase.

5. **Dashboard unification:** Whether to give the customer dashboard a sidebar to match the seller dashboard, or accept two different nav paradigms.

These decisions require your input before Step 3 begins.

---

## Phase 1, Step 2 — Design System Proposal

_Decisions confirmed by user 2026-06-20: primary = blue, neutral = slate, card radius = xl, account-details brought in line, customer dashboard gets sidebar._

---

### 1. Color Tokens — `globals.css` changes

The entire fix lives in the `:root` block of `app/globals.css`. No `tailwind.config` file needed (Tailwind v4 uses CSS variables exclusively).

**Changes to make:**

| Token | Current value | New value | Rationale |
|---|---|---|---|
| `--primary` | `oklch(0.205 0 0)` (near-black) | `oklch(0.546 0.245 262.881)` (blue-600) | Makes `bg-primary` and shadcn `Button` default variant blue everywhere |
| `--primary-foreground` | `oklch(0.985 0 0)` (white) | unchanged | White on blue is correct |
| `--ring` | `oklch(0.708 0 0)` (gray) | `oklch(0.623 0.214 259.815)` (blue-500) | Focus rings become blue, consistent with primary |
| `--secondary` | `oklch(0.97 0 0)` (light gray) | `oklch(0.968 0.007 264.5)` (slate-100) | Slate tint instead of pure gray |
| `--muted` | `oklch(0.97 0 0)` (light gray) | `oklch(0.984 0.003 264.5)` (slate-50) | |
| `--muted-foreground` | `oklch(0.556 0 0)` (mid-gray) | `oklch(0.554 0.012 264.5)` (slate-500) | |
| `--border` | `oklch(0.922 0 0)` (gray) | `oklch(0.924 0.006 264.5)` (slate-200) | Barely perceptible — keeps borders looking clean while using the slate scale |
| `--input` | `oklch(0.922 0 0)` | `oklch(0.924 0.006 264.5)` | Match border |
| `--sidebar-primary` | `oklch(0.205 0 0)` (near-black) | `oklch(0.546 0.245 262.881)` (blue-600) | Active sidebar nav items use blue |
| `--sidebar-accent` | `oklch(0.97 0 0)` | `oklch(0.968 0.007 264.5)` (slate-100) | Sidebar hover background |
| `--font-sans` | `var(--font-sans)` (self-ref, broken) | `var(--font-geist-sans)` | Fixes font not loading |

**Also fix the `body` block** (line 87) — remove `font-family: Arial, Helvetica, sans-serif` since `@layer base` already handles this via `font-sans`.

**Add three semantic state tokens** (new — not in current file):

```css
--success: oklch(0.627 0.194 149.214);          /* emerald-600 */
--success-foreground: oklch(1 0 0);
--warning: oklch(0.769 0.184 70.08);             /* amber-500 */
--warning-foreground: oklch(0.145 0 0);
```

Map them in the `@theme inline` block alongside existing tokens.

**Semantic status colors (keep as-is, hardcoded Tailwind):**
The amber/emerald/rose/violet/orange status badge colors used in order flows are intentional and self-consistent. Do not tokenize these — they are semantic state colors, not brand colors. Standardize `rose` for both "disputed" and "cancelled" (drop the inconsistent `red-*` usage for cancelled).

---

### 2. Typography Scale

One consistent set of heading classes applied across all pages:

| Role | Class | Used for |
|---|---|---|
| `h1` — page | `text-3xl font-bold tracking-tight` | Every in-app page heading (dashboard, browse, account, admin, orders) |
| `h1` — auth | `text-2xl font-bold` | Login, sign-up, new-password (smaller because centered in a box) |
| `h2` — section | `text-xl font-semibold` | Section headings within a page |
| `h3` — card/item | `text-base font-semibold` | Card titles, list item headings |
| `h4` — label | `text-sm font-semibold text-slate-500 uppercase tracking-wide` | Field group labels, table section labels |
| Body | `text-sm text-slate-700` | Standard body copy |
| Muted / subtitle | `text-sm text-slate-500` | Subtitles below h1, secondary descriptions |
| Caption | `text-xs text-slate-400` | Timestamps, metadata, fine print |

**What changes:**
- `/dashboard/orders` H1: `text-2xl font-bold` → `text-3xl font-bold tracking-tight`
- `/admin/disputes/[id]` H2: `text-xl font-bold` → `text-xl font-semibold`
- `/customer-dashboard/orders` H1: `text-3xl font-semibold tracking-tight` → `text-3xl font-bold tracking-tight` (minor)
- All subtitle/muted text: replace `text-gray-500/600` with `text-slate-500` or `text-muted-foreground`
- `/account-details` H1: `text-3xl md:text-4xl font-bold` → `text-3xl font-bold tracking-tight` (drop responsive sizing)
- Home page hero: `text-5xl sm:text-6xl font-bold` — kept as-is, it's the marketing hero, not an app heading

---

### 3. Spacing Scale

**Page container standard:** `max-w-7xl mx-auto p-6`
- Apply to: dashboard home, customer dashboard, browse, admin, account-details
- Exception pages that are legitimately narrower content: orders list (`max-w-4xl` is fine), listing detail (`max-w-4xl`), onboarding forms (`max-w-2xl`)

**Section gap:** `space-y-6` throughout (replace `space-y-8` with `space-y-6` for consistency; it is a minor visual change)

**Card padding:**
- Standard card: `p-6` (for content cards, dashboard feature cards)
- Compact/list card: `p-4` (for order rows, stat tiles, list items — intentionally denser)
- Table cell: `px-4 py-3` (unchanged — already consistent)

**Form field gap:** `space-y-4` (replacing mixed `space-y-6` within form bodies — `space-y-6` made forms feel very spread out)

---

### 4. Button Variants — no component changes needed

The shadcn `Button` component already has the right variants. The only change needed is:

1. **Update `--primary` token** (done in §1 above) → `variant="default"` becomes blue automatically everywhere it's used without a `className` override.
2. **Remove all `className="bg-green-600 hover:bg-green-700 text-white"` overrides** from login, sign-up, onboarding, and payment pages — replace with plain `<Button>` (default variant) and the token handles it.
3. **Remove all raw `<button>` and `<Link>` styled as buttons** in browse, business profile, and nav — replace with `<Button asChild>` wrapping a `<Link>`, using the appropriate variant.

**Variant usage guide:**
| Variant | When to use |
|---|---|
| `default` (blue) | Primary CTA — sign in, create account, submit, next step, add to cart, start service |
| `outline` | Secondary action — back, cancel, view details (outline blue border implied) |
| `ghost` | Tertiary / nav items — sign out, icon buttons in sidebars |
| `destructive` | Danger zone — delete, full refund (admin) |
| `link` | Inline text links — "forgot password", "create one" |
| `secondary` | Neutral secondary — filters, less prominent toggles |

**The `bg-emerald-700` admin "Full Release" button** — keep as a deliberate semantic choice (green = release funds), not a brand color. Use `className="bg-emerald-700 hover:bg-emerald-800 text-white"` explicitly on that one button.

---

### 5. Card / Container Standard

**Shadcn `Card`** (`rounded-xl`, `ring-1 ring-foreground/10`, `bg-card`) is the standard for all content cards going forward.

**Migration plan for custom card divs:**
- `bg-white border rounded-xl p-6` → replace with `<Card><CardContent className="p-6">...</CardContent></Card>`
- `bg-white border rounded-lg overflow-hidden` (table containers) → `<Card className="overflow-hidden p-0">` with table inside (no extra padding)
- `border rounded-lg p-4 bg-white` (stat tiles, compact items) → `<Card size="sm"><CardContent className="p-4">...</CardContent></Card>`
- `flex flex-col rounded-xl p-6 ring-1 ring-black` (auth form box) → replace `ring-black` with standard `Card` — `ring-foreground/10` is softer and consistent

**Do not wrap** order row cards (the clickable `<Link>` rows in orders lists) in a shadcn Card — keep them as styled `<div>`/`<Link>` elements. shadcn Card isn't intended for list rows.

**Standard order row style:** `rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 hover:shadow-sm transition-shadow` (this is the existing pattern from orders pages — adopt universally for all card-like list rows).

---

### 6. Border Radius Tokens

| Use | Class | Value (after `--radius: 0.625rem`) |
|---|---|---|
| Content cards | `rounded-xl` | 14px (`--radius-xl`) |
| Inputs, buttons | `rounded-lg` | 10px (`--radius`) — already the shadcn Button default |
| Badges, chips | `rounded-full` | pill |
| Small elements (tooltips, dropdowns) | `rounded-md` | 8px (`--radius-md`) |
| Full-bleed containers (table wrappers) | `rounded-xl overflow-hidden` | 14px |

Remove: `rounded-2xl` on card elements (only on landing hero role cards — fine to keep there since it's a marketing element). Remove `rounded` (4px) — the unavailable-item badge in listing detail should become `rounded-lg`.

---

### 7. Shadow Tokens

Only two shadow levels in use:
- No shadow (border only): default for cards at rest
- `shadow-sm`: hover state for interactive cards and table rows
- `shadow-md`: elevated modal/popover contexts (already handled by shadcn Dialog/Popover)

Remove: `hover:shadow-lg` from browse BusinessCard (replace with `hover:shadow-md`). `shadow-lg` is too heavy for a card hover.

---

### 8. Shared Navigation Component

Create `components/common/MarketingNav.tsx` — the single nav header used on the home/landing page, browse pages, and listing detail pages. This replaces the three separate nav implementations.

Props: `{ showCart?: boolean }` (cart icon only shown on authenticated browse pages).

---

### 9. Account-Details — reskin plan

Replace the green-900 header block with the standard in-app page header pattern:
- Remove `bg-green-900`, `from-green-50 to-white` gradient
- Wrap in the seller dashboard layout (sidebar + main content area) so account settings feel like a sub-section of the dashboard
- Or: if account-details is accessible to both seller and customer users, give it its own simple header using the standard `text-3xl font-bold tracking-tight` + `text-slate-500` subtitle pattern on a white background, consistent with the rest of the app

**Recommended:** Add account-details as a nav item in both the seller sidebar and the customer sidebar, and remove its standalone page header entirely.

---

### 10. Customer Dashboard — Sidebar

Mirror the seller dashboard sidebar structure:

**Customer sidebar nav items:**
- Home (overview)
- Orders
- Cart
- (Link to browse)
- Account

**Structure:** Same `w-64 bg-white border-r border-slate-200 flex flex-col h-screen` pattern as the seller sidebar. Extract the seller sidebar into `components/dashboard/Sidebar.tsx` with a `navItems` prop so both dashboards share the same sidebar shell.

Remove the `border-b border-slate-200 bg-white/90 backdrop-blur` top-nav header from `app/customer-dashboard/layout.tsx` once the sidebar is in place. Also fix the nested `<main>` issue in `customer-dashboard/page.tsx` at the same time.

---

### Summary of files that need to change in Step 3

| File | Change type |
|---|---|
| `app/globals.css` | Token updates (primary → blue, slate tokens, font fix) |
| `components/ui/button.tsx` | No code change — token update handles it |
| `components/ui/card.tsx` | No code change — token update handles border subtly |
| `components/common/MarketingNav.tsx` | New shared component (replaces 3 inline nav copies) |
| `components/dashboard/Sidebar.tsx` | New shared component (extracts seller sidebar, adds navItems prop) |
| `app/dashboard/layout.tsx` | Use shared Sidebar |
| `app/customer-dashboard/layout.tsx` | Replace top-nav with shared Sidebar; fix nested `<main>` |
| `app/page.tsx` | Use MarketingNav; update colors/typography |
| `app/login/page.tsx` + `components/forms/LoginForm.tsx` | Remove green overrides from Button; swap ring-black form box for Card |
| `app/sign-up/page.tsx` + `components/forms/SignUpForm.tsx` | Same as login |
| `app/new-password/page.tsx` + form | Same |
| `app/onboarding/page.tsx` + BusinessOnboardingForm | Remove green Button overrides |
| `app/customer-onboarding/` + CustomerOnboardingForm | Remove blue Button overrides; align form pattern |
| `app/dashboard/` pages | Normalize slate/gray, H1 sizes |
| `app/customer-dashboard/` pages | Normalize slate/gray, H1 sizes, fix stat card padding |
| `app/browse/browse-page-client.tsx` | Use MarketingNav; replace raw buttons with Button component; use shadcn Input |
| `app/browse/[businessId]/page.tsx` | Replace raw buttons; normalize card styles |
| `app/browse/[businessId]/listing/[listingId]/page.tsx` | Use MarketingNav; normalize radius/border |
| `app/account-details/page.tsx` | Remove green header; integrate into dashboard nav |
| `app/account-details/change-username/page.tsx` | Same |
| `app/payment/success/page.tsx` + error | Fix hover direction; swap ring-black for Card |
| `app/layout.tsx` | Fix page title from "Create Next App" |

**Batch order for Step 3:**
1. `globals.css` token changes (all visual fixes cascade from here)
2. Shared components: `MarketingNav`, `Sidebar`
3. Auth pages: login, sign-up, new-password, payment success/error
4. Onboarding pages: business + customer
5. Seller dashboard pages
6. Customer dashboard pages (including sidebar)
7. Browse pages
8. Account-details
9. Admin pages (minor — already mostly consistent)
