## Survex UI — conventions

Survex UI is the shadcn/ui-based primitive layer for a South African SME marketplace app. No wrapper or theme provider is required — every component reads plain CSS custom properties, so it renders correctly the moment `styles.css` is loaded. The one exception: `Form`/`FormField`/`FormControl` read React context from `react-hook-form`'s `<Form {...useForm()}>` (an alias for `FormProvider`) — always wrap form fields in it, and pass `control` down to each `FormField`.

### Styling idiom: Tailwind utility classes over semantic CSS variables

Never write raw hex/oklch colors or invent new utility names. Every component is styled with Tailwind v4 utilities that resolve to the semantic custom properties below (defined in `:root` / `.dark` in `styles.css`). Use these exact class families when composing new layouts with these components:

| Purpose | Classes |
|---|---|
| Page/app background & text | `bg-background`, `text-foreground` |
| Card/panel surfaces | `bg-card`, `text-card-foreground` |
| Popover/menu surfaces | `bg-popover`, `text-popover-foreground` |
| Primary action | `bg-primary`, `text-primary-foreground` |
| Secondary action | `bg-secondary`, `text-secondary-foreground` |
| Muted / de-emphasized | `bg-muted`, `text-muted-foreground` |
| Hover/selected accents | `bg-accent`, `text-accent-foreground` |
| Errors / destructive actions | `bg-destructive`, `text-destructive` |
| Success state | `bg-success`, `text-success-foreground` |
| Warning state | `bg-warning`, `text-warning-foreground` |
| Borders / dividers / focus rings | `border-border`, `border-input`, `ring-ring` |
| Chart series colors | `var(--chart-1)` … `var(--chart-2)` … through `var(--chart-5)` (see `ChartContainer`'s `config` prop, e.g. `{ revenue: { color: "var(--chart-2)" } }`) |
| Corner radius | `rounded-sm` / `rounded-md` / `rounded-lg` / `rounded-xl` / `rounded-2xl` — all derived from the single `--radius` token, don't hardcode pixel radii |

Dark mode is automatic: adding the class `dark` to any ancestor element (typically `<html>`) flips every semantic variable — never branch styling logic in JS for light/dark.

### Where the truth lives

Read `styles.css` (imports `_ds_bundle.css`, the compiled Tailwind output) before styling anything — it is the single source of every color, spacing, and radius token above. Per-component `.prompt.md` files under `components/<group>/<Name>/` document each component's props with real usage examples pulled from this library's own composed previews.

### Composing components

Compound components (Card, Dialog, Select, Table, Tabs, Field, Form, Command, Popover) are assembled from sibling sub-parts — always import the whole family together, never just the root. A typical composed form field:

```tsx
import { Field, FieldLabel, FieldDescription } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

<Field>
  <FieldLabel htmlFor="business-name">Business name</FieldLabel>
  <Input id="business-name" placeholder="Acme Pottery" />
  <FieldDescription>Shown to customers on your profile.</FieldDescription>
</Field>
<Button>Save changes</Button>
```

Overlay components (`Dialog`, `Popover`, `Select`) are Radix-based and controlled via `open`/`onOpenChange` — default to uncontrolled (`defaultValue`/no `open` prop) unless the design needs a specific open state.

# SurvexUI (survex-ui@0.1.0)

This design system is the published survex-ui React library, bundled as a single
browser global. All 82 components are the real upstream code.

## Where things are

- `_ds_bundle.js` — the whole-DS bundle at the project root; loads every component to `window.SurvexUI`. First line is a `/* @ds-bundle: … */` metadata header.
- `styles.css` — the single stylesheet entry: it `@import`s the tokens, fonts, and component styles (`_ds_bundle.css`). Link this one file.
- `components/<group>/<Name>/<Name>.prompt.md` (example JSX + variants), `<Name>.d.ts` (types), `<Name>.html` (variant grid).
- `tokens/*.css` — CSS custom properties, names verbatim from upstream.
- `fonts/` — `@font-face` files + `fonts.css` (when the package ships fonts).
- `guidelines/` — the design system's own usage guidance (18 doc(s), see `guidelines/index.md`). Read these before composing larger layouts.

For a specific component, `read_file("components/<group>/<Name>/<Name>.prompt.md")`.

## Loading

Add these two lines to your page once (React must be on the page first):

```html
<link rel="stylesheet" href="styles.css">
<script src="_ds_bundle.js"></script>
```

Components are then available at `window.SurvexUI.*`. Mount into a dedicated child node (e.g. `<div id="ds-root">`), not the host page's own React root, so the two trees don't collide:

```jsx
const { Badge } = window.SurvexUI;
ReactDOM.createRoot(document.getElementById('ds-root')).render(<Badge />);
```

## Tokens

309 CSS custom properties from survex-ui. Names are
preserved verbatim from upstream. They are declared inside `_ds_bundle.css` (this DS ships one compiled stylesheet rather than separate token files).

- **color** (142): `--color-red-50`, `--color-red-100`, `--color-red-200`, …
- **spacing** (6): `--tw-space-y-reverse`, `--tw-space-x-reverse`, `--tw-inset-ring-shadow`, …
- **typography** (16): `--font-sans`, `--font-mono`, `--font-weight-normal`, …
- **radius** (8): `--radius-sm`, `--radius-md`, `--radius-lg`, …
- **shadow** (7): `--tw-shadow`, `--tw-ring-shadow`, `--tw-drop-shadow-size`, …
- **other** (130): `--spacing`, `--container-xs`, `--container-sm`, …

## Components

### general
- `Badge`
- `Button`
- `Card`
- `CardAction`
- `CardContent`
- `CardDescription`
- `CardFooter`
- `CardHeader`
- `CardTitle`
- `ChartContainer`
- `ChartLegend`
- `ChartLegendContent`
- `ChartStyle`
- `ChartTooltip`
- `ChartTooltipContent`
- `Checkbox`
- `Command`
- `CommandEmpty`
- `CommandGroup`
- `CommandInput`
- `CommandItem`
- `CommandList`
- `CommandSeparator`
- `Dialog`
- `DialogClose`
- `DialogContent`
- `DialogDescription`
- `DialogFooter`
- `DialogHeader`
- `DialogOverlay`
- `DialogPortal`
- `DialogTitle`
- `DialogTrigger`
- `Field`
- `FieldContent`
- `FieldDescription`
- `FieldError`
- `FieldGroup`
- `FieldLabel`
- `FieldLegend`
- `FieldSeparator`
- `FieldSet`
- `FieldTitle`
- `Form`
- `FormControl`
- `FormDescription`
- `FormField`
- `FormItem`
- `FormLabel`
- `FormMessage`
- `ImageCropDialog`
- `Input`
- `Label`
- `Popover`
- `PopoverContent`
- `PopoverTrigger`
- `Select`
- `SelectContent`
- `SelectGroup`
- `SelectItem`
- `SelectLabel`
- `SelectScrollDownButton`
- `SelectScrollUpButton`
- `SelectSeparator`
- `SelectTrigger`
- `SelectValue`
- `Separator`
- `StarRating`
- `SubcategoryCombobox`
- `Table`
- `TableBody`
- `TableCaption`
- `TableCell`
- `TableFooter`
- `TableHead`
- `TableHeader`
- `TableRow`
- `Tabs`
- `TabsContent`
- `TabsList`
- `TabsTrigger`
- `Textarea`
