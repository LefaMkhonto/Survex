# Survex Style Guide

Derived from `app/globals.css`, existing pages, and component patterns. Use this as the reference when building new UI.

---

## Typography

| Use | Class |
|-----|-------|
| Body | `font-sans` (Geist Sans — loaded as `--font-geist-sans`) |
| Mono / code | `font-mono` (Geist Mono) |
| Display (same as body here) | `font-display` |

### Type scale in practice

| Role | Classes |
|------|---------|
| Hero headline | `text-6xl sm:text-7xl lg:text-8xl font-extrabold tracking-tighter leading-[0.9]` |
| Section heading | `text-4xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-tight` |
| Page title (dashboard) | `text-2xl font-bold tracking-tight` |
| Card / section title | `text-lg font-semibold text-slate-900` or `font-semibold text-slate-900` |
| Body copy | `text-sm` or `text-base` with `leading-relaxed` |
| Caption / meta | `text-xs text-slate-500` |
| Section label (eyebrow) | `text-sm font-semibold text-primary uppercase tracking-widest` |

---

## Colour Tokens

Defined as CSS custom properties in `app/globals.css` and aliased into Tailwind v4 via `@theme inline`. **Always use the semantic token names** — do not hard-code oklch values.

| Token | Tailwind class | Usage |
|-------|---------------|-------|
| `--primary` | `bg-primary`, `text-primary` | Blue CTA colour |
| `--primary-foreground` | `text-primary-foreground` | Text on primary bg |
| `--background` | `bg-background` | Page background (white) |
| `--foreground` | `text-foreground` | Default body text |
| `--muted` | `bg-muted` | Subtle fill |
| `--muted-foreground` | `text-muted-foreground` | De-emphasised text |
| `--secondary` | `bg-secondary` | Secondary fills |
| `--border` | `border-border` | Default border colour |
| `--input` | `border-input` | Input borders |
| `--ring` | `ring-ring` | Focus ring |
| `--destructive` | `bg-destructive`, `text-destructive` | Danger/error states |
| `--success` | `bg-success`, `text-success` | Positive states |
| `--warning` | `bg-warning`, `text-warning` | Warning states |
| `--card` | `bg-card` | Card surface |
| `--sidebar-*` | Sidebar-specific tokens | Only used inside sidebar component |

### Named colours used directly (non-token)

Some UI elements use Tailwind's named slate scale directly for precision:

```
text-slate-400   text-slate-500   text-slate-600   text-slate-700   text-slate-900
bg-slate-50      bg-slate-100     bg-slate-950
border-slate-200  border-slate-300
```

### Dark hero/CTA sections

Background: `style={{ backgroundColor: "#0f1729" }}`  
Blue accent glow: `radial-gradient(ellipse, #3b82f6 0%, transparent 70%)`  
Dot grid: `radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)` at `28px 28px`

---

## Radius

Base `--radius: 0.625rem` (10 px). Derived scale:

| Token | Tailwind | Value |
|-------|----------|-------|
| `--radius-sm` | `rounded-sm` | 6 px |
| `--radius-md` | `rounded-md` | 8 px |
| `--radius-lg` | `rounded-lg` | 10 px (base) |
| `--radius-xl` | `rounded-xl` | 14 px |
| `--radius-2xl` | `rounded-2xl` | 18 px |
| `--radius-3xl` | `rounded-3xl` | 22 px |
| `--radius-4xl` | `rounded-4xl` | 26 px |

In practice:
- **Cards (dashboard):** `rounded-xl`
- **Feature cards (marketing):** `rounded-2xl`
- **Full-pill buttons / chips:** `rounded-full`
- **Buttons (default):** `rounded-lg` (set by buttonVariants cva base)
- **Icon containers:** `rounded-xl` or `rounded-full`

---

## Spacing & Layout

### Page containers

| Context | Classes |
|---------|---------|
| Public marketing sections | `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8` |
| Dashboard page wrapper | `max-w-7xl mx-auto p-6` |
| Narrow / centred content | `max-w-3xl mx-auto px-4` |

### Card padding

| Size | Usage |
|------|-------|
| `p-5` | Compact dashboard stat cards |
| `p-6` | Standard cards, modals |
| `p-7` | Marketing feature cards |

### Section vertical rhythm

- Marketing sections: `py-24`
- Dashboard section gaps: `mb-6` (headings), `mb-8` (stat rows), `gap-4` / `gap-5` / `gap-6`

---

## Components

All UI primitives come from **shadcn/ui** (`radix-nova` style, `rsc: false`). Import from `@/components/ui/*`.

### Button

```tsx
import { Button } from "@/components/ui/button"
```

| Variant | Use case |
|---------|----------|
| `default` | Primary CTA (filled blue) |
| `outline` | Secondary action |
| `ghost` | Tertiary / nav actions |
| `secondary` | Alternative fills |
| `destructive` | Danger actions |
| `link` | Inline text links |

| Size | Height | Use |
|------|--------|-----|
| `xs` | 24 px | Tight inline actions |
| `sm` | 28 px | Compact controls |
| `default` | 32 px | Standard |
| `lg` | 36 px | Hero / prominent CTAs |
| `icon` | 32 px sq | Square icon-only |

Marketing CTAs often go full-pill: add `rounded-full px-8` to `size="lg"`.

### Card

```tsx
import { Card, CardContent } from "@/components/ui/card"
```

Dashboard stat card pattern (without Card component):
```tsx
<div className="bg-white rounded-xl border border-slate-200 p-5">
  <p className="text-xs text-slate-500 mb-1">Label</p>
  <p className="text-2xl font-bold text-slate-900">Value</p>
</div>
```

### Forms

Stack: **react-hook-form** + **Zod v4** + shadcn Form components.

```tsx
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
```

- Validation schemas live in `validation/`
- Use `zodResolver` from `@hookform/resolvers/zod`
- Form container: `<Card><CardContent className="p-6">` for auth pages, plain `space-y-6` div elsewhere

### Status badges

```tsx
<span className="text-xs font-medium px-2 py-1 rounded-full bg-blue-50 text-blue-700">
  Label
</span>
```

Standard semantic colour pairings:

| State | Classes |
|-------|---------|
| Neutral / pending | `bg-slate-100 text-slate-700` |
| Info / active | `bg-blue-50 text-blue-700` |
| In progress | `bg-amber-50 text-amber-700` |
| Awaiting | `bg-violet-50 text-violet-700` |
| Success / complete | `bg-emerald-50 text-emerald-700` |
| Cancelled | `bg-red-50 text-red-700` |
| Disputed | `bg-rose-50 text-rose-700` |

---

## Icons

Use **lucide-react** exclusively. Default icon size in buttons/badges: `w-4 h-4` or `w-5 h-5`.

Icon in a tinted container:
```tsx
<div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/8">
  <SomeIcon className="w-5 h-5 text-primary" />
</div>
```

---

## Interactive / Hover Patterns

```
hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200
```

For marketing cards:
```tsx
className="group rounded-2xl border border-slate-200 bg-white p-7
           hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5
           transition-all duration-200"
```

For icon containers inside grouped cards, use `group-hover:bg-primary/15 transition-colors`.

---

## Page Structure Patterns

### Public / marketing pages

```tsx
<div className="min-h-screen">
  <MarketingNav ... />
  <section className="bg-white py-24"> ... </section>
  <section className="bg-slate-50 py-24"> ... </section>
  <footer className="bg-slate-950"> ... </footer>
</div>
```

### Dashboard pages

Dashboard pages render inside the app shell (sidebar + layout); return a fragment or plain div — no wrapping `<html>/<body>`:

```tsx
export default async function SomeDashboardPage() {
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight mb-6">Page Title</h1>
      {/* content */}
    </>
  )
}
```

Or with max-width:
```tsx
<div className="max-w-7xl mx-auto p-6">
  <h1 className="text-2xl font-bold tracking-tight mb-6">Page Title</h1>
</div>
```

---

## Grid Patterns

| Layout | Classes |
|--------|---------|
| 3-column stat row | `grid grid-cols-1 sm:grid-cols-3 gap-4` |
| 2-column feature grid | `grid grid-cols-1 sm:grid-cols-2 gap-5` |
| 3-column equal | `grid grid-cols-1 md:grid-cols-3 gap-5` |
| 4-column steps | `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8` |
| Main + sidebar | `grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start` |

---

## Tinted Background Shorthand

Tailwind v4 supports arbitrary opacity via `/`:

```
bg-primary/8   bg-primary/10   bg-primary/15   bg-primary/20
border-primary/30   text-primary/80   shadow-primary/5
bg-white/8    bg-white/10    border-white/10    border-white/20
```

---

## Gradient Text

```tsx
<span className="bg-gradient-to-r from-blue-400 via-blue-300 to-sky-200 bg-clip-text text-transparent">
  Gradient text
</span>
```

Amber variant (founding seller CTA):
```tsx
<span className="bg-gradient-to-r from-amber-300 to-amber-100 bg-clip-text text-transparent">
  Amber text
</span>
```

---

## Dark Section Decorations

Dot grid overlay (place with `aria-hidden="true"` and `absolute inset-0`):
```tsx
style={{
  backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)",
  backgroundSize: "28px 28px",
}}
className="absolute inset-0 opacity-30"
```

Radial glow:
```tsx
style={{ background: "radial-gradient(ellipse, #3b82f6 0%, transparent 70%)" }}
className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] rounded-full opacity-20 blur-3xl"
```

---

## Misc Utilities

Hide scrollbar: `no-scrollbar` (defined in `globals.css`).

Divider with label:
```tsx
<div className="relative flex items-center gap-3 py-1">
  <div className="flex-1 border-t border-border" />
  <span className="text-xs text-muted-foreground">or</span>
  <div className="flex-1 border-t border-border" />
</div>
```

---

## What NOT to do

- Do not add a `tailwind.config` — configuration lives in `app/globals.css` + `@tailwindcss/postcss`.
- Do not hard-code oklch values; use the CSS custom property tokens.
- Do not use arbitrary colour values for semantic states — use the token pairings in the status badge table.
- Do not import icon libraries other than lucide-react.
- Do not use shadcn components from outside `components/ui/` — add them there first.
