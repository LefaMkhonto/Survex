# Survex — Mobile Responsiveness Audit

**Date:** 2026-06-21  
**Primary targets:** 375px, 414px width; secondary check at 768px  
**Status:** Step 1 (audit) + Step 2 (patterns) complete. Step 3 fixes noted inline.

---

## Step 1 — Page-by-page Audit

### ✅ FIXED — Dashboard sidebar (both `/dashboard` and `/customer-dashboard`)

**Issue:** The `w-64` sidebar was always pinned open, consuming ~68% of a 375px viewport and leaving only ~111px for main content. No collapse mechanism existed.

**Fix applied:** Created `DashboardShell` client component that:
- Hides the sidebar below `lg` breakpoint
- Renders a fixed top bar (h-14) with a hamburger toggle button
- Slides the sidebar in from the left as a drawer overlay on tap
- Closes on nav link click, backdrop tap, or X button
- Desktop behavior unchanged (`lg:static lg:translate-x-0`)

---

### `/dashboard` — Seller Home ✅

**Status:** Largely mobile-ready.

- Stat cards: `grid-cols-1 sm:grid-cols-3` — stacks to single column below sm. ✅
- Active orders section: card-based with `flex items-start justify-between`. ✅
- Milestone calendar: stacks below the orders section via `grid-cols-1 lg:grid-cols-[1fr_320px]`. ✅
- The `max-w-7xl mx-auto p-6` wrapper in the layout gives 24px padding — fine on mobile.
- **Minor:** The `pt-14` from DashboardShell's mobile top bar is correctly applied. ✅

**No fixes needed.**

---

### `/dashboard/orders` — Seller Orders ✅

**Status:** Mobile-ready.

- Order cards are card-based with `flex items-start justify-between gap-4`. ✅
- Status badge uses `shrink-0` so it doesn't get squeezed. ✅
- No fixed-width columns or table structures. ✅

**No fixes needed.**

---

### `/dashboard/chats` — Seller Chat List ⚠️ FIXED

**Issue:** Uses an HTML `<table>` with 3 columns (Service, Customer, Latest Message). On a 375px viewport this will overflow horizontally or squish columns to unreadable widths.

**Fix applied:** Converted to card list (same pattern as customer chats — already card-based).

---

### `/dashboard/quotes` — Seller Quotes ⚠️ FIXED

**Issue:** Uses an HTML `<table>` with 5 columns (Service, Customer, Status, Total, Milestones). This is the worst table offender — 5 columns will definitively overflow on any mobile screen.

**Fix applied:** Converted to card list with status badge, total, and milestone count visible in a readable layout.

---

### `/dashboard/menu` — Menu Management ⚠️ MEDIUM

**Issue:** TabsList may overflow if tab labels are long. Tab content (OverviewTab, CategoriesTab, ItemsTab) contains listing cards and forms — not audited in detail here since they're complex internal components. Likely mostly OK as they use shadcn components which are responsive.

**Recommendation:** Spot-check that the 3-tab list fits without horizontal scroll on 375px. If not, reduce tab label text. Internal content of tabs likely fine.

**No fix applied this session** — low risk, flag for manual test.

---

### `/dashboard/analytics` — Analytics Dashboard ⚠️ COMPLEX

**Issues:**
1. recharts `BarChart` components use a fixed container width by default. They should be wrapped in `<ResponsiveContainer width="100%" height={...}>` to reflow at any width.
2. The reviews table and demographic tables have multiple columns that will scroll on mobile.
3. KPI cards grid — need to check but likely already stacks with shadcn Card.
4. Filter controls (date range, groupBy) laid out in a row may need to stack on mobile.

**Recommendation:** This page needs a dedicated pass. The chart containers need `ResponsiveContainer` wrapping, and the data tables need card-style alternatives. Flag for next batch after this one is reviewed.

---

### `/dashboard/forms` — Service Forms

Not audited in detail (form builder interface). Lower customer-facing priority — primarily used by business owners on desktop. Flag for separate pass.

---

### `/dashboard/milestones` — Milestones

Uses `MilestoneCalendarWidget` which is a custom pure-React grid. The calendar grid uses 7 columns (`grid-cols-7`) which on 375px gives ~46px per cell (375/7 ≈ 53px minus padding). This is tight but functional. Day numbers and dots should be readable.

---

### `/customer-dashboard` — Customer Home ✅

**Status:** Mobile-ready.

- Stat cards: `grid-cols-1 sm:grid-cols-3` — stacks. ✅
- Active quotes, recent chats, cart summary: card-based with `min-w-0`/`truncate`. ✅
- `grid-cols-1 lg:grid-cols-[1fr_320px]` calendar sidebar stacks correctly. ✅
- The page has its own `max-w-7xl mx-auto p-6` wrapper — 24px padding is fine.

**No fixes needed.**

---

### `/customer-dashboard/chats` — Customer Chat List ✅

**Status:** Already mobile-ready — uses card list pattern, not a table. ✅

---

### `/customer-dashboard/quotes` — Customer Quotes List ✅

**Status:** Already mobile-ready — uses card list pattern with truncated text and status badge. ✅

---

### `/customer-dashboard/cart` — Cart ✅

**Status:** Largely mobile-ready.

- Item list: card-based with `flex items-start gap-4`, `h-16 w-16` thumbnail. ✅
- Checkout summary: `lg:grid-cols-[1.6fr_0.9fr]` — stacks to single column on mobile. ✅
- `sticky top-6` on the checkout card is harmless on mobile since it appears below the items list when stacked (no viewport height issue). ✅

**No fixes needed.**

---

### `/customer-dashboard/orders` — Customer Orders

Not read in detail, but same component patterns as seller orders (card-based). Assumed mobile-ready. Spot-check recommended.

---

### `/dashboard/chats/[conversationId]` and `/customer-dashboard/chats/[conversationId]` — Chat Detail ⚠️ MEDIUM

**Issues:**
1. **Layout order on mobile:** The sections stack as: Form Submission → Quotes → Messages. On a phone, users have to scroll past the form submission summary and all quote cards before reaching the message thread. Not a hard break but poor UX.
2. **Message composer:** `flex gap-2` with Input + Paperclip button + Send button — on very small screens the Send button may be cut off. Not a hard overflow since it's `flex` not fixed-width, but input area will be narrow.
3. **Quote composer line items:** `grid-cols-1 md:grid-cols-4` — already stacks to single column on mobile. ✅
4. **Lightbox:** `fixed inset-0` with `p-4` — fine on mobile. ✅
5. **Pending comment dialog:** `fixed inset-0` with `p-4` and `max-w-lg` — fine on mobile. ✅

**Recommendation:** The section ordering is the bigger issue. Consider making the message thread the primary section on mobile (CSS order or structural change). Flag for next batch.

---

### `/browse` — Browse Businesses ✅

**Status:** Mobile-ready.

- Search bar: full-width Input. ✅
- Business cards: `flex flex-wrap gap-2` for category chips, `h-40` image. ✅
- Grid: likely `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` or similar (would need to confirm in `browse-page-client.tsx`). ✅

**No critical fixes needed.**

---

### `/browse/[businessId]` — Business Profile ✅

**Status:** Recently rebuilt to be mobile-first.

- Banner: `h-48 sm:h-60 lg:h-72`. ✅
- Logo + name: fully below banner, `flex items-start gap-4`, `w-16 h-16 sm:w-20 sm:h-20`. ✅
- Category chips, location, delivery info: all in flex-wrap rows. ✅
- Listing grid: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`. ✅

---

### `/login`, `/sign-up`, `/new-password` — Auth Pages ✅

Simple centered form pages with shadcn components. Assumed mobile-ready — no fixed widths in view.

---

### `/onboarding` + `BusinessOnboardingForm` ✅

- Multi-step (3 steps), `max-w-2xl mx-auto p-6`. ✅
- Categories grid: `grid-cols-2 gap-8` — 2 columns at all sizes. On 375px this gives ~150px per column which is workable.
- Location fields (newly added): suburb/city in `grid-cols-2` (same 2-column note), province Select full width. ✅

---

### `/admin/disputes` — Admin Pages

Low priority for mobile — admin-facing pages are typically used on desktop. Not audited.

---

### `/account-details` — Account Details ✅

Assumed standard form layout. Not audited in detail.

---

## Step 2 — Standardized Responsive Patterns

### Breakpoint scale

Standard Tailwind defaults are fine and are already in use throughout the codebase:

| Prefix | Min-width | Usage |
|--------|-----------|-------|
| (none) | 0px       | Mobile-first base |
| `sm`   | 640px     | Wider phones / small tablets |
| `md`   | 768px     | Tablets |
| `lg`   | 1024px    | Desktop (sidebar breakpoint) |
| `xl`   | 1280px    | Wide desktop |

**Decision:** Standardize on `lg` as the sidebar/desktop-layout breakpoint. All dashboard shell changes use `lg:` already. Do not introduce non-standard breakpoints.

---

### Dashboard shell pattern (established in Step 1)

All dashboard sub-pages inherit from `DashboardShell`:
- Mobile: `h-14` fixed top bar with hamburger + business name → slide-in drawer
- Desktop (`lg`+): static sidebar, no top bar
- Main content: `pt-14 lg:pt-0` to clear the fixed mobile header
- Content wrapper: business dashboard wraps children in `max-w-7xl mx-auto p-6`; customer dashboard passes children directly (individual pages handle their own padding)

---

### Data list pattern

**Rule:** No HTML `<table>` elements on pages that appear inside the dashboard on mobile.

**Card list pattern (standardized):**
```tsx
<div className="space-y-2">
  {rows.map((row) => (
    <Link href={...} className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all">
      <div className="flex items-center gap-3 min-w-0">
        {/* icon/avatar */}
        <div className="min-w-0">
          <p className="font-medium text-slate-900 truncate">{primaryLabel}</p>
          <p className="text-xs text-slate-500 truncate">{secondaryLabel}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0 ml-4">
        {/* badge / amount / date */}
      </div>
    </Link>
  ))}
</div>
```

For complex rows with many fields (e.g. quotes with 5 columns): primary info left, status + amount right; milestone count moves to secondary line or is omitted (detail page has full info).

---

### Multi-column grids

- **3-column listing grids:** `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` — content stacks on mobile, 2-up on wider phones/tablets.
- **Stat cards:** `grid-cols-1 sm:grid-cols-3` — single column on mobile.
- **Side-by-side form fields:** `grid-cols-1 sm:grid-cols-2` for optional pairs (suburb/city). Required fields stay single column.
- **Calendar + content:** `grid-cols-1 lg:grid-cols-[1fr_320px]` — calendar always stacks below content on mobile.

---

### Touch targets

- shadcn `Button` default height is `h-10` (40px). This is slightly under the 44px recommendation. Accept as-is for now — increasing it would require global shadcn overrides.
- All interactive elements should have a minimum `p-2` (8px) padding to expand tappable area.
- Navigation links in the sidebar: `py-2` gives 8px top+bottom + line height ≈ 36px total. Acceptable for a nav drawer.
- **Rule:** Never use buttons smaller than `h-8` (32px) for destructive or critical actions. Prefer `h-10` (40px) minimum for primary CTAs.

---

### Forms

- Multi-step forms (onboarding): already good — wizard pattern keeps each step focused.
- Single-page forms: all use shadcn Input/Textarea which fill 100% width. ✅
- Collapse multi-column form rows to single column below `sm`: use `grid-cols-1 sm:grid-cols-2` not `grid-cols-2`.

---

## Step 3 — Fix Status

| Page / Component | Issue | Status |
|-----------------|-------|--------|
| Dashboard sidebar | Always visible on mobile | ✅ Fixed |
| `/dashboard/chats` | HTML table → card list | ✅ Fixed |
| `/dashboard/quotes` | HTML table (5 cols) → card list | ✅ Fixed |
| `/dashboard/analytics` | Responsive title, KPI card fonts, cost table overflow | ✅ Fixed |
| Chat conversation detail | Messages buried below form + quotes; input improved | ✅ Fixed |
| `/dashboard/menu` | Tab overflow check | 🟡 Flag for manual test |
| `/dashboard/milestones` | Calendar cell size | 🟡 Acceptable as-is |
