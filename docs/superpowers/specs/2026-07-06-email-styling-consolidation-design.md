# Email styling consolidation — design

## Problem

Survex sends email through four independent code paths, each with its own
hand-rolled visual style:

1. `lib/email/templates/*.tsx` (11 files) — React Email components, teal
   (`#0f766e`) / amber (`#b45309`) accents, styles duplicated per file.
2. `components/emails/*.tsx` (5 files) — React Email components using a
   shared `EmailFooter`, but visually drifted from (1): `escrow-cancel-request.tsx`
   has a teal eyebrow with a blue button (internally inconsistent), and its
   `welcome.tsx` is a different design entirely (no card, real `<Img>` logo,
   dark-green button) from `lib/email/templates/welcome.tsx`.
3. `src/lib/order-notifications.ts` — raw HTML strings via a local `baseHtml()`
   helper (16px-radius card, near-black button, no eyebrow), covering the
   entire product-order lifecycle (10 functions).
4. Inline raw HTML in `app/api/emails/escrow/in-transit/route.ts` (zero
   styling) and in `app/api/admin/disputes/[transactionId]/route.ts` +
   `app/api/disputes/[transactionId]/consent/route.ts` (violet/emerald accents,
   yet another card treatment).

None of these match the app's actual brand color (`--primary` in
`app/globals.css` is blue; no email uses blue as its primary accent).

Confirmed live bug from this drift: password signup
(`actions/sign-up.ts` → `sendWelcomeEmail()`) and OAuth signup
(`app/auth/callback/route.ts` → `/api/emails/welcome`) send two visually
different welcome emails to two different classes of new user.

## Goal

One shared, brand-correct visual system used by every email sender in the
codebase, so a new email template added later can't silently drift from the
rest.

## Brand tokens (derived from `app/globals.css`, oklch → hex)

| Token | Hex | Use |
|---|---|---|
| primary | `#155dfc` | CTA buttons, neutral/info accent |
| foreground | `#0a0a0a` | Headings |
| muted-foreground | `#6f737a` | Body copy, footer, labels |
| border | `#e4e6ea` | Card border, dividers |
| destructive | `#e7000b` | Disputes / escalation |
| success | `#00a63e` | Positive / completed outcomes |
| warning | `#fc9a00` | Pending / action-needed |
| page background | `#f9fafc` | Email body background |

Semantic accent mapping used by every template:
- **primary** — neutral/informational (welcome, receipts, new quote, new message, order dispatched)
- **success** — positive/completed (funds released, delivery accepted, cancellation approved+refunded, quote accepted, payment confirmed)
- **warning** — pending/action-needed (delivery awaiting confirmation, cancellation requested, milestone cancelled, quote declined)
- **destructive** — disputes/escalation (dispute opened, arbitration escalated)

## Architecture

### New shared files

- **`lib/email/theme.ts`** — exports the hex tokens above and shared inline
  style objects: page/body background, card container (640px max-width,
  20px radius, `#e4e6ea` border, white background), title, paragraph,
  muted text, hr, footer text, and a `buttonStyle(accent)` /
  `eyebrowStyle(accent)` helper keyed by the four accents.
- **`lib/email/components/EmailLayout.tsx`** — shared React Email wrapper:
  `Html/Head/Preview/Tailwind/Body/Container` + eyebrow (`Survex` /
  `Survex Escrow` / `Survex Arbitration` label, colored per accent) + `children`
  + `Hr` + footer. Props: `{ preview: string; eyebrowLabel?: string; accent:
  "primary" | "success" | "warning" | "destructive"; children: ReactNode }`.
  Every template supplies only its unique content (title, paragraphs, tables,
  badges, CTA button) as children.
- The existing `components/email-components/EmailFooter.tsx` copy becomes the
  canonical footer text, folded into `EmailLayout` (single footer instance,
  not imported separately by each template).

### Migrating existing React Email templates (15 files)

All 11 files under `lib/email/templates/` and the 4 remaining under
`components/emails/` (`escrow-dispute.tsx`, `escrow-cancel-request.tsx`,
`escrow-cancel-decision.tsx`, `escrow-delivery-confirmation.tsx`) are rewritten
to render through `EmailLayout` with the correct semantic accent, replacing
their local style objects. `escrow-cancel-decision.tsx` gets its accent made
conditional on `accepted` (success vs warning), matching the pattern already
used in `milestone-disputed.tsx` for role-based content.

### Resolving the duplicate welcome email

`lib/email/templates/welcome.tsx` (`WelcomeSurvexEmail`) becomes the single
canonical version. `app/api/emails/welcome/route.ts` is updated to render and
send `WelcomeSurvexEmail` instead of `components/emails/welcome.tsx`.
`components/emails/welcome.tsx` is deleted.

### Converting raw-HTML senders to React Email

- **`src/lib/order-notifications.ts`** — replace `baseHtml()` and the 10
  hand-rolled HTML functions with a single generic template,
  **`lib/email/templates/order-update.tsx`**, taking
  `{ eyebrow, title, paragraphs: string[], notice?: string, ctaLabel, ctaHref,
  accent }`. All 10 exported functions (`notifyPaymentConfirmed`,
  `notifyOrderDispatched`, `notifyDeliveryPendingConfirmation`,
  `notifyDeliveryAccepted`, `notifyDisputeRaised`, `notifyDisputeAcknowledged`,
  `notifyRefundIssued`, `notifyArbitrationStarted`, `notifyOrderCancelled`,
  `notifyNewMessage`) keep their existing names/signatures — only their
  internals change to render `OrderUpdateEmail` and send via Resend instead of
  building raw HTML. No call site in `actions/*.ts` changes.
- **`app/api/emails/escrow/in-transit/route.ts`** — new
  `components/emails/escrow-in-transit.tsx` (primary accent), matching its
  sibling escrow components.
- **`app/api/admin/disputes/[transactionId]/route.ts`** (send_consent_request)
  and **`app/api/disputes/[transactionId]/consent/route.ts`** (both-consented
  outcome) — two new templates, `lib/email/templates/arbitration-consent-request.tsx`
  (warning accent) and `lib/email/templates/arbitration-resolved.tsx` (success
  accent), replacing the inline template-literal HTML in both route files.

## Non-goals

- No change to fire-and-forget error handling/logging behavior.
- No change to the `escrow-notifications.ts` self-fetch architecture or the
  `NEXT_PUBLIC_BASE_URL` production value — both already flagged separately.
- No change to email subject lines, trigger points, or recipients beyond what
  the welcome-email consolidation requires.

## Verification

This repo has no test runner and no react-email preview server configured.
Verification is:
1. A throwaway script using `@react-email/render` to render every migrated
   template to HTML and confirm the correct accent colors / card / footer
   appear (deleted after use, not committed).
2. `npx tsc --noEmit` and `npm run build` clean, per this repo's stated
   "done" bar.
