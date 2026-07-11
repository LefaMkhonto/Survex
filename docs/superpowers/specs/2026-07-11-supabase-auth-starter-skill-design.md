# Global skill: supabase-auth-starter

**Date:** 2026-07-11
**Status:** Approved for planning

## Problem

Survex's auth flow (email/password login, Google OAuth, password reset, minimal
signup, profile-completeness gate) is a reusable pattern that's currently
entangled with Survex-specific business logic (TradeSafe token creation,
welcome emails, `first_time` flag handling) in `app/auth/callback/route.ts`
and elsewhere. The user wants this pattern extracted into a **global Claude
Code skill** — installed once, invocable from any future Next.js project —
that scaffolds a clean version of the same flow, minus Survex-only code and
minus the full signup form (no Surname field; Name + Phone + Terms only).

## Source of truth

This project's implementation is the reference to copy from and generalize:

- `lib/supabase/client.ts`, `server.ts`, `middleware.ts`
- `middleware.ts`
- `actions/login.ts`, `reset.ts`, `sign-up.ts`, `complete-profile.ts`
- `validation/login.ts`, `reset-password.ts`, `sign-up.ts`, `complete-profile.ts`
- `app/login/`, `app/sign-up/`, `app/reset/`, `app/new-password/`,
  `app/complete-profile/`, `app/auth/callback/route.ts`,
  `app/auth/reset/route.ts`
- `components/forms/LoginForm.tsx`, `SignUpForm.tsx`, `reset-form.tsx`,
  `new-password-form.tsx`, `CompleteProfileForm.tsx`

## Skill location and invocation

- Lives at `~/.claude/skills/supabase-auth-starter/SKILL.md` (global, not
  project-scoped) so it is available in any project.
- Triggers on requests like "scaffold auth", "add Supabase login", "set up
  Google OAuth + password reset" in a fresh project.

## Assumed target stack

Next.js App Router, `@supabase/ssr`, `react-hook-form` + `zod` +
`@hookform/resolvers`, shadcn/ui (`Card`, `Form`, `Input`, `Button`,
`Checkbox`). The skill assumes this stack every time — it does **not** try to
detect and adapt to a different stack. If a prerequisite is missing from the
target project's `package.json` or `components/ui/`, the skill stops and
reports exactly what's missing instead of improvising a substitute
implementation.

## Files the skill generates

| File | Purpose |
|---|---|
| `lib/supabase/client.ts` | Browser Supabase client |
| `lib/supabase/server.ts` | Server Supabase client |
| `lib/supabase/middleware.ts` | `updateSession()` — session refresh, protected-route redirect, auth-route redirect, profile-completeness gate |
| `middleware.ts` | Created fresh if absent; if one already exists, the skill proposes a merged version rather than overwriting |
| `validation/login.ts` | Zod schema: Email, Password |
| `validation/sign-up.ts` | Zod schema: Email, Password, Name, Phone, Terms (no Surname) |
| `validation/reset-password.ts` | Zod schemas: reset request (Email) + new password (Password) |
| `validation/complete-profile.ts` | Zod schema: Name, Phone |
| `actions/login.ts` | `validateLogin` (email/password) + `signInWithGoogle` (OAuth redirect) |
| `actions/sign-up.ts` | Creates the Supabase auth user with Name/Phone in user metadata |
| `actions/reset.ts` | `resetPasswordForEmail`, always returns a generic success message (no email-enumeration leak) |
| `actions/complete-profile.ts` | Writes Name/Phone to `profiles`, returns a post-completion redirect destination |
| `app/login/page.tsx` + `components/forms/LoginForm.tsx` | Email/password form + "Continue with Google" button |
| `app/sign-up/page.tsx` + `components/forms/SignUpForm.tsx` | Email, Password, Name, Phone, Terms checkbox |
| `app/reset/page.tsx` + `components/forms/reset-form.tsx` | "Forgot password" request form |
| `app/new-password/page.tsx` + `components/forms/new-password-form.tsx` | Sets the new password after the recovery link |
| `app/complete-profile/page.tsx` + `components/forms/CompleteProfileForm.tsx` | Name + Phone only, shown when OAuth signup leaves those fields empty |
| `app/auth/callback/route.ts` | Exchanges the OAuth code for a session, upserts `name`/`phone_number`/`email` into `profiles`, then a clearly marked comment block (`// Add project-specific post-login logic here, e.g. sending a welcome email or provisioning external accounts`) before redirecting |
| `app/auth/reset/route.ts` | Exchanges the password-recovery code for a session, redirects to `/new-password` |

### Explicitly excluded (left as the comment hook, not copied)

TradeSafe token creation, welcome-email dispatch, `first_time` flag handling,
and any other product-specific logic from `app/auth/callback/route.ts`.

## Per-invocation process

Because every target project differs in schema and routing, the skill does
not blindly copy files — it runs through a short setup process each time it's
invoked:

1. **Stack check.** Verify `@supabase/ssr`, `react-hook-form`, `zod`, and the
   shadcn `Form`/`Input`/`Button`/`Card`/`Checkbox` components are present.
   Stop and report exactly what's missing if not — do not substitute a
   different implementation.
2. **`profiles` table check.** Ask for (or read from an existing Drizzle/SQL
   schema file) the shape of the `profiles` table. It must have `id` (uuid,
   equal to the Supabase auth user id), `name`, `phone_number`, `email`. If
   the table doesn't exist or the columns differ, stop and ask rather than
   guessing a schema or scaffolding a new table.
3. **Routing/redirect questions.** Ask for: protected route prefixes (e.g.
   `/dashboard`), the list of auth routes that should redirect logged-in
   users away, and the destination to redirect to after login/signup
   completion. These vary per project and drive the middleware gate logic.
4. **Middleware merge.** Always create `lib/supabase/middleware.ts`. If
   `middleware.ts` doesn't exist yet, create it. If it does, read it and
   propose a merged version that adds the auth checks without disturbing
   existing logic — do not overwrite blindly.
5. **Generate files** listed above, substituting the answers from steps 2–3
   into the middleware gate, redirect targets, and the `profiles` upsert.
6. **Final reminder.** Tell the user to set `NEXT_PUBLIC_SUPABASE_URL` /
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (+ service role key if server-side writes
   are needed) and to enable the Google provider in the Supabase Auth
   dashboard, since the skill cannot do either.

## Out of scope

- Detecting/adapting to a non-shadcn or non-zod stack.
- Auto-scaffolding a `profiles` table/migration when one doesn't exist.
- Any Survex-specific business logic (TradeSafe, escrow, marketplace
  onboarding).
- Email/SMS verification flows beyond what Supabase's default email
  confirmation already provides.
