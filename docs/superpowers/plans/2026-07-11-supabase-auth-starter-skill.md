# Supabase Auth Starter Skill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a global Claude Code skill at `~/.claude/skills/supabase-auth-starter/` that scaffolds Supabase email/password login, Google OAuth, password reset, minimal signup (Name + Phone + Terms, no Surname), and a profile-completeness gate into any Next.js project.

**Architecture:** A `SKILL.md` holding the per-invocation process (stack check → profiles-table check → routing questions → middleware merge → file generation → final reminder), plus a `templates/` directory of ready-to-adapt file templates that mirror this project's auth implementation with Survex-specific business logic (TradeSafe, welcome emails, `first_time` flag, Surname field) stripped out and replaced by a single generic comment hook. Templates use `{{PLACEHOLDER}}` tokens for the handful of values that vary per target project (import paths, protected routes, redirect targets).

**Tech Stack:** Markdown (SKILL.md) + TypeScript/TSX template files. No build step, no test runner — this produces a skill definition, not executable application code. "Testing" each task means reading the file back and confirming it has no leftover Survex-specific references and its placeholder tokens are self-consistent with the rest of the templates.

## Global Constraints

- Templates assume: Next.js App Router, `@supabase/ssr`, `react-hook-form` + `zod` + `@hookform/resolvers/zod`, shadcn/ui (`Card`, `CardContent`, `Form`, `FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormDescription`, `FormMessage`, `Input`, `Button`, `Checkbox`), `lucide-react` icons.
- Signup form fields: Email, Password, Name, Phone (`Number`), TermsOfUse checkbox. No Surname field anywhere (signup, complete-profile, or the `profiles` sync).
- `profiles` table is assumed to already exist in the target project with columns `id` (uuid, = Supabase auth user id), `name`, `phone_number`, `email`. The skill never scaffolds this table — it only asks the user to confirm the shape and stops if it doesn't match.
- No Survex-specific business logic (TradeSafe tokens, welcome emails, `first_time` flag, `businesses` table lookups) may appear in any template. Where such logic lived in the source, replace it with the single comment: `// Add project-specific post-login logic here, e.g. sending a welcome email or provisioning external accounts`.
- Every template file must be complete, valid TypeScript/TSX — no `TODO`/`TBD` markers other than the sanctioned placeholder tokens listed in Task 1.

---

## File Structure

```
~/.claude/skills/supabase-auth-starter/
  SKILL.md
  templates/
    lib/
      supabase/
        client.ts
        server.ts
        middleware.ts
    middleware.ts
    validation/
      login.ts
      sign-up.ts
      reset-password.ts
      complete-profile.ts
    actions/
      login.ts
      sign-up.ts
      reset.ts
      new-password.ts
      complete-profile.ts
    components/
      custom/
        customFormError.tsx
        customFormSuccess.tsx
      forms/
        LoginForm.tsx
        SignUpForm.tsx
        reset-form.tsx
        new-password-form.tsx
        CompleteProfileForm.tsx
    app/
      login/page.tsx
      sign-up/page.tsx
      reset/page.tsx
      new-password/page.tsx
      complete-profile/page.tsx
      auth/
        callback/route.ts
        reset/route.ts
```

Every file under `templates/` mirrors the exact relative path it should land at in the target project (e.g. `templates/app/login/page.tsx` → `app/login/page.tsx`).

---

### Task 1: Skill scaffold and SKILL.md skeleton

**Files:**
- Create: `C:\Users\User\.claude\skills\supabase-auth-starter\SKILL.md`

**Interfaces:**
- Produces: the frontmatter `name`/`description` fields and the placeholder token table that every later task's templates reference by name. Later tasks must use exactly these token names: `{{DB_IMPORT}}`, `{{PROFILES_SCHEMA_IMPORT}}`, `{{PROTECTED_ROUTE_PREFIXES}}`, `{{AUTH_ROUTE_LIST}}`, `{{POST_LOGIN_REDIRECT}}`, `{{POST_SIGNUP_REDIRECT}}`.

- [ ] **Step 1: Create the skill directory**

```bash
mkdir -p ~/.claude/skills/supabase-auth-starter/templates
```

- [ ] **Step 2: Write SKILL.md frontmatter and overview**

Create `~/.claude/skills/supabase-auth-starter/SKILL.md` with this content:

```markdown
---
name: supabase-auth-starter
description: Scaffold Supabase email/password login, Google OAuth, password reset, and a minimal Name+Phone signup (with a profile-completeness gate) into a Next.js App Router project. Use when the user asks to "set up auth", "add Supabase login", "add Google OAuth + password reset", or similar, in a project that isn't Survex itself.
---

# Supabase Auth Starter

Scaffolds a complete, minimal auth flow into the current project by adapting
the templates in `templates/`:

- Email/password login
- Google OAuth login
- Password reset (request + set-new-password)
- Minimal signup: Email, Password, Name, Phone, Terms-of-use checkbox (no
  Surname, no other signup questions)
- A "complete profile" gate for OAuth users who skipped the signup form and
  have no Name/Phone on file yet

It does **not** scaffold a `profiles` database table, does not detect or
adapt to a non-shadcn/non-zod stack, and does not port any business logic
specific to the project it was extracted from.

## Placeholder tokens

Templates in `templates/` contain these tokens. Replace every occurrence of
each token (exact string match, including the braces) when copying a
template into the target project:

| Token | Meaning | Example value |
|---|---|---|
| `{{DB_IMPORT}}` | Import path for the Drizzle (or other) DB client | `@/src/db` |
| `{{PROFILES_SCHEMA_IMPORT}}` | Import path for the schema module exporting `profiles` | `@/src/db/schema` |
| `{{PROTECTED_ROUTE_PREFIXES}}` | JS array literal of path prefixes that require auth | `["/dashboard"]` |
| `{{AUTH_ROUTE_LIST}}` | JS array literal of exact auth-page paths that should redirect an already-logged-in user away | `["/login", "/sign-up", "/reset"]` |
| `{{POST_LOGIN_REDIRECT}}` | Path to send a user to after login/OAuth/complete-profile when there's no better destination | `/` |
| `{{POST_SIGNUP_REDIRECT}}` | Path to send a user to after they confirm signup | `/` |

## Process

Follow these steps every time this skill runs — do not skip the questions
even if a previous run in this project already answered them, since the
project's own state (installed packages, existing `middleware.ts`, schema
files) may have changed.

### 1. Stack check

Read `package.json` and confirm all of these are dependencies:
`@supabase/ssr`, `react-hook-form`, `zod`, `@hookform/resolvers`.

Check that `components/ui/` (or the project's shadcn output directory)
contains `card`, `form`, `input`, `button`, and `checkbox`.

If anything is missing, stop and tell the user exactly what to install or
run (e.g. `npx shadcn@latest add checkbox`) instead of writing a
different implementation around the gap.

### 2. `profiles` table check

Look for a Drizzle (or SQL) schema file exporting a `profiles` table. It
must have `id` (uuid, equal to the Supabase auth user id), `name`,
`phone_number`, `email` columns. Ask the user to point you at the schema
file if you can't find one.

If the table doesn't exist yet, or its columns don't match, stop and ask
the user how they want to proceed — do not invent a schema or generate a
migration.

Once confirmed, record the import paths for `{{DB_IMPORT}}` and
`{{PROFILES_SCHEMA_IMPORT}}`.

### 3. Routing questions

Ask the user (a single batch of questions is fine):
- Which route prefixes require authentication? → `{{PROTECTED_ROUTE_PREFIXES}}`
- Beyond `/login`, `/sign-up`, `/reset`, are there other auth-only pages
  that should redirect a logged-in user away? → `{{AUTH_ROUTE_LIST}}`
- Where should a user land after logging in / finishing OAuth / completing
  their profile, when there's no `next` param? → `{{POST_LOGIN_REDIRECT}}`
- Where should a user land right after signing up (before they've
  confirmed their email)? → `{{POST_SIGNUP_REDIRECT}}`

### 4. Middleware merge

Always create `lib/supabase/middleware.ts` from
`templates/lib/supabase/middleware.ts` (with tokens substituted).

If the target project has no `middleware.ts`, create it from
`templates/middleware.ts` verbatim.

If `middleware.ts` already exists, read it, then propose a merged version
that adds the `updateSession()` call and the auth-route/protected-route
checks without removing or reordering the project's existing logic. Show
the user the diff before writing it.

### 5. Generate files

Copy every file under `templates/` into the target project at the matching
relative path, substituting all placeholder tokens. Skip any file that
already exists in the target project unless the user confirms overwriting
it.

### 6. Final reminder

Tell the user to:
- Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (and a
  service-role key if any server-side write bypasses RLS).
- Enable the Google provider under Supabase Dashboard → Authentication →
  Providers, and add the OAuth redirect URL
  (`<origin>/auth/callback`) to both Supabase and the Google Cloud OAuth
  client.
- Optionally set `NEXT_PUBLIC_BASE_URL` for environments where the
  `origin` header isn't reliable (e.g. behind some proxies).
```

- [ ] **Step 3: Verify the file**

Read `~/.claude/skills/supabase-auth-starter/SKILL.md` back and confirm:
- Frontmatter has `name: supabase-auth-starter` and a `description` line.
- All six placeholder tokens listed in Global Constraints appear in the
  table.
- All six process steps (stack check, profiles check, routing questions,
  middleware merge, generate files, final reminder) are present.

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git rev-parse --is-inside-work-tree 2>/dev/null || git init
git add SKILL.md
git commit -m "Add supabase-auth-starter skill scaffold" || true
```

(If `~/.claude/skills` isn't a git repo, skip the commit — just leave the
file written.)

---

### Task 2: Supabase client templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/lib/supabase/client.ts`
- Create: `~/.claude/skills/supabase-auth-starter/templates/lib/supabase/server.ts`

**Interfaces:**
- Produces: `createClient()` (browser, sync) from `client.ts` and
  `createClient()` (server, async) from `server.ts` — both used by every
  action/route template in later tasks via
  `import { createClient } from "@/lib/supabase/client"` or
  `"@/lib/supabase/server"`.

These two files are already fully generic in the source project (no
Survex-specific logic) — copy them verbatim.

- [ ] **Step 1: Write `templates/lib/supabase/client.ts`**

```typescript
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
```

- [ ] **Step 2: Write `templates/lib/supabase/server.ts`**

```typescript
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    },
  );
}
```

- [ ] **Step 3: Verify**

Read both files back. Confirm neither references `db`, `profiles`,
`tradesafe`, or any Survex-specific import — both should only import from
`@supabase/ssr` and `next/headers`.

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/lib/supabase/client.ts templates/lib/supabase/server.ts
git commit -m "Add Supabase client templates" || true
```

---

### Task 3: Middleware templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/lib/supabase/middleware.ts`
- Create: `~/.claude/skills/supabase-auth-starter/templates/middleware.ts`

**Interfaces:**
- Consumes: nothing from other templates.
- Produces: `updateSession(request: NextRequest): Promise<NextResponse>`,
  exported from `lib/supabase/middleware.ts`, called by `middleware.ts`.

- [ ] **Step 1: Write `templates/lib/supabase/middleware.ts`**

```typescript
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to
  // debug issues with users being randomly logged out.

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  const protectedRoutePrefixes: string[] = {{PROTECTED_ROUTE_PREFIXES}};
  const isProtectedRoute = protectedRoutePrefixes.some((prefix) =>
    path.startsWith(prefix),
  );

  const authRoutes: string[] = {{AUTH_ROUTE_LIST}};
  const isAuthRoute = authRoutes.includes(path);

  // Redirect to login if accessing a protected route without a session
  if (!user && isProtectedRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Redirect logged-in users away from auth pages
  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "{{POST_LOGIN_REDIRECT}}";
    return NextResponse.redirect(url);
  }

  // Profile completeness gate: force incomplete profiles to
  // /complete-profile. Reads user_metadata (already loaded by getUser()
  // above — no extra call).
  // Excluded: /auth/* (OAuth callback must finish before we can check),
  // /complete-profile itself (avoids infinite redirect), and /new-password
  // (the password-reset flow exchanges the recovery code for a session
  // before redirecting here — including it would bounce the user back).
  if (
    user &&
    !path.startsWith("/auth/") &&
    path !== "/complete-profile" &&
    path !== "/new-password"
  ) {
    const meta = user.user_metadata as Record<string, unknown> | null;
    const isIncomplete = !meta?.name || !meta?.phone_number;

    if (isIncomplete) {
      const url = request.nextUrl.clone();
      url.pathname = "/complete-profile";
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
```

- [ ] **Step 2: Write `templates/middleware.ts`**

```typescript
import { updateSession } from "@/lib/supabase/middleware";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    "/((?!api|_next/static|_next/image|favicon.ico|public).*)",
  ],
};
```

- [ ] **Step 3: Verify**

Read `templates/lib/supabase/middleware.ts` back and confirm it contains
exactly three placeholder tokens: `{{PROTECTED_ROUTE_PREFIXES}}`,
`{{AUTH_ROUTE_LIST}}`, `{{POST_LOGIN_REDIRECT}}` — and no reference to
`surname`, `tradesafe`, or `businesses`.

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/lib/supabase/middleware.ts templates/middleware.ts
git commit -m "Add middleware templates" || true
```

---

### Task 4: Validation schema templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/validation/login.ts`
- Create: `~/.claude/skills/supabase-auth-starter/templates/validation/sign-up.ts`
- Create: `~/.claude/skills/supabase-auth-starter/templates/validation/reset-password.ts`
- Create: `~/.claude/skills/supabase-auth-starter/templates/validation/complete-profile.ts`

**Interfaces:**
- Produces: `loginSchema`, `signupSchema`, `resetSchema`,
  `newPasswordSchema`, `completeProfileSchema` — all Zod schemas consumed by
  the action templates (Task 5–6) and form templates (Task 8–11).
  `signupSchema` fields: `Email`, `Password`, `Number`, `Name`,
  `TermsOfUse` (no `Surname`). `completeProfileSchema` fields: `name`,
  `phone_number` (no `surname`).

- [ ] **Step 1: Write `templates/validation/login.ts`**

```typescript
import { z } from "zod";

export const loginSchema = z.object({
  Email: z.string().email({ message: "Please type in a valid email" }),
  Password: z
    .string()
    .min(8, { message: "Must contain be a minimum of 8 characters" }),
});
```

- [ ] **Step 2: Write `templates/validation/sign-up.ts`**

```typescript
import { z } from "zod";

export const signupSchema = z.object({
  Email: z.string().email({ message: "Please type in a valid email" }),
  Password: z.string().min(8, { message: "Must be a minimum of 8 characters" }),
  Number: z
    .string()
    .refine((num) => num.length === 10, {
      message: "Your phone number must be 10 digits long",
    })
    .refine((num) => !isNaN(parseFloat(num)), {
      message: "A number is required",
    }),
  Name: z
    .string()
    .min(1, { message: "Please fill in a name" })
    .max(25, { message: "Must contain a maximum of 25 characters" }),
  TermsOfUse: z.literal(true, { message: "You must accept the Terms of Use" }),
});
```

- [ ] **Step 3: Write `templates/validation/reset-password.ts`**

```typescript
import { z } from "zod";

export const resetSchema = z.object({
  Email: z.string().email({ message: "Please type in a valid email" }),
});

export const newPasswordSchema = z.object({
  Password: z.string().min(8, { message: "Minimum of 8 characters required" }),
});
```

- [ ] **Step 4: Write `templates/validation/complete-profile.ts`**

```typescript
import { z } from "zod";

export const completeProfileSchema = z.object({
  name: z
    .string()
    .min(1, { message: "Please fill in a name" })
    .max(25, { message: "Must contain a maximum of 25 characters" }),
  phone_number: z
    .string()
    .refine((num) => num.length === 10, {
      message: "Your phone number must be 10 digits long",
    })
    .refine((num) => !isNaN(parseFloat(num)), {
      message: "A number is required",
    }),
});
```

- [ ] **Step 5: Verify**

Read all four files back. Confirm none of them declares a `Surname` or
`surname` field.

- [ ] **Step 6: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/validation
git commit -m "Add validation schema templates" || true
```

---

### Task 5: Login and reset-request action templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/actions/login.ts`
- Create: `~/.claude/skills/supabase-auth-starter/templates/actions/reset.ts`
- Create: `~/.claude/skills/supabase-auth-starter/templates/actions/new-password.ts`

**Interfaces:**
- Consumes: `loginSchema` from `validation/login.ts`, `resetSchema` /
  `newPasswordSchema` from `validation/reset-password.ts` (Task 4).
- Produces: `validateLogin`, `signInWithGoogle`, `resetPassword`,
  `newPassword` — consumed by `LoginForm.tsx`, `reset-form.tsx`,
  `new-password-form.tsx` (Task 8, 10).

- [ ] **Step 1: Write `templates/actions/login.ts`**

```typescript
"use server";

import * as z from "zod";
import { loginSchema } from "@/validation/login";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const validateLogin = async (
  values: z.infer<typeof loginSchema>,
): Promise<{ success?: boolean; error?: string }> => {
  const validatedFields = loginSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields" };
  }

  const { Email, Password } = validatedFields.data;

  try {
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: Email.toLowerCase(),
      password: Password,
    });

    if (error) {
      if (error.message.includes("Email not confirmed")) {
        return { error: "Please verify your email before logging in" };
      }
      if (error.message.includes("Invalid login credentials")) {
        return { error: "Invalid email or password" };
      }
      return { error: "Invalid credentials" };
    }

    if (!data.user) {
      return { error: "Login failed" };
    }

    return { success: true };
  } catch (error: any) {
    console.error("Login error:", error);
    return { error: error.message || "An error occurred during login" };
  }
};

export const signInWithGoogle = async (next?: string) => {
  const headersList = await headers();
  const origin = headersList.get("origin") ?? process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

  const callbackUrl = next
    ? `${origin}/auth/callback?next=${encodeURIComponent(next)}`
    : `${origin}/auth/callback`;

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callbackUrl,
    },
  });

  if (error || !data.url) {
    redirect("/login?error=oauth_error");
  }

  redirect(data.url);
};
```

- [ ] **Step 2: Write `templates/actions/reset.ts`**

```typescript
"use server";

import * as z from "zod";
import { resetSchema } from "@/validation/reset-password";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";

export const resetPassword = async (
  values: z.infer<typeof resetSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = resetSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid email" };
  }

  const { Email } = validatedFields.data;

  try {
    const supabase = await createClient();
    const headersList = await headers();
    const origin =
      headersList.get("origin") ??
      process.env.NEXT_PUBLIC_BASE_URL ??
      "http://localhost:3000";

    // The recovery link lands on /auth/reset, which exchanges the code for a
    // session and forwards to /new-password (see app/auth/reset/route.ts).
    const { error } = await supabase.auth.resetPasswordForEmail(
      Email.toLowerCase(),
      { redirectTo: `${origin}/auth/reset` },
    );

    if (error) {
      console.error("Password reset error:", error);
    }

    // Always report success — do not reveal whether the email is registered.
    return {
      success:
        "If an account exists for that email, we've sent a password reset link.",
    };
  } catch (error: any) {
    console.error("Password reset error:", error);
    return {
      success:
        "If an account exists for that email, we've sent a password reset link.",
    };
  }
};
```

- [ ] **Step 3: Write `templates/actions/new-password.ts`**

```typescript
"use server";

import * as z from "zod";
import { newPasswordSchema } from "@/validation/reset-password";
import { createClient } from "@/lib/supabase/server";

export const newPassword = async (
  values: z.infer<typeof newPasswordSchema>,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = newPasswordSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid password" };
  }

  const { Password } = validatedFields.data;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: "Your reset link has expired. Please request a new one." };
    }

    const { error } = await supabase.auth.updateUser({ password: Password });

    if (error) {
      return { error: error.message || "Failed to update password" };
    }

    return { success: "Password updated. You can now log in." };
  } catch (error: any) {
    console.error("New password error:", error);
    return { error: error.message || "An error occurred" };
  }
};
```

- [ ] **Step 4: Verify**

Read all three files back. Confirm none imports `db`, `profiles`,
`createToken`, or `sendWelcomeEmail`.

- [ ] **Step 5: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/actions/login.ts templates/actions/reset.ts templates/actions/new-password.ts
git commit -m "Add login/reset action templates" || true
```

---

### Task 6: Signup and complete-profile action templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/actions/sign-up.ts`
- Create: `~/.claude/skills/supabase-auth-starter/templates/actions/complete-profile.ts`

**Interfaces:**
- Consumes: `signupSchema` from `validation/sign-up.ts`,
  `completeProfileSchema` from `validation/complete-profile.ts` (Task 4);
  `{{DB_IMPORT}}`, `{{PROFILES_SCHEMA_IMPORT}}`, `{{POST_SIGNUP_REDIRECT}}`,
  `{{POST_LOGIN_REDIRECT}}` tokens (Task 1).
- Produces: `signup`, `completeProfile` — consumed by `SignUpForm.tsx`,
  `CompleteProfileForm.tsx` (Task 9, 11).

- [ ] **Step 1: Write `templates/actions/sign-up.ts`**

```typescript
"use server";

import * as z from "zod";
import { signupSchema } from "@/validation/sign-up";
import { createClient } from "@/lib/supabase/server";
import { db } from "{{DB_IMPORT}}";
import { profiles } from "{{PROFILES_SCHEMA_IMPORT}}";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";

export const signup = async (
  values: z.infer<typeof signupSchema>,
  next?: string,
): Promise<{ success?: string; error?: string }> => {
  const validatedFields = signupSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields!" };
  }

  const { Email, Password, Name, Number } = validatedFields.data;

  try {
    const supabase = await createClient();
    const headersList = await headers();
    const origin =
      headersList.get("origin") ??
      process.env.NEXT_PUBLIC_BASE_URL ??
      "http://localhost:3000";

    // Check if email already exists. Use the direct DB client rather than
    // the anon Supabase client, which RLS can block from reading other
    // users' profile rows.
    const existingUser = await db.query.profiles.findFirst({
      where: eq(profiles.email, Email.toLowerCase()),
      columns: { id: true },
    });

    if (existingUser) {
      return { error: "Email already in use!" };
    }

    // Enforce one account per phone number (add a matching unique index in
    // the DB as the ultimate guard; this just gives a friendly message
    // before a user is created).
    const existingPhone = await db.query.profiles.findFirst({
      where: eq(profiles.phone_number, Number),
      columns: { id: true },
    });

    if (existingPhone) {
      return { error: "Phone number already in use!" };
    }

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: Email.toLowerCase(),
      password: Password,
      options: {
        emailRedirectTo: next
          ? `${origin}/auth/callback?next=${encodeURIComponent(next)}`
          : `${origin}/auth/callback`,
        data: {
          name: Name,
          phone_number: Number,
        },
      },
    });

    if (authError) {
      if (authError.message.includes("already registered")) {
        return { error: "Email already in use!" };
      }
      return { error: authError.message };
    }

    if (!authData.user) {
      return { error: "Failed to create user" };
    }

    // Supabase deliberately obfuscates already-registered emails: signUp()
    // returns a user with an EMPTY identities array and no error (anti-
    // enumeration). Without this check we'd falsely tell the user a
    // confirmation email was sent.
    if (
      Array.isArray(authData.user.identities) &&
      authData.user.identities.length === 0
    ) {
      return { error: "Email already in use!" };
    }

    // If a DB trigger creates the profiles row on auth.users INSERT, that
    // row already exists here — update it. If there's no such trigger,
    // insert instead.
    await db
      .update(profiles)
      .set({
        email: Email.toLowerCase(),
        name: Name,
        phone_number: Number,
      })
      .where(eq(profiles.id, authData.user.id));

    // Add project-specific post-signup logic here, e.g. sending a welcome
    // email or provisioning external accounts.

    return { success: "Confirmation email sent" };
  } catch (error: any) {
    console.error("Signup error:", error);
    return { error: error.message || "An error occurred during signup" };
  }
};
```

- [ ] **Step 2: Write `templates/actions/complete-profile.ts`**

```typescript
"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "{{DB_IMPORT}}";
import { profiles } from "{{PROFILES_SCHEMA_IMPORT}}";
import { and, eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { completeProfileSchema } from "@/validation/complete-profile";

export const completeProfile = async (
  values: z.infer<typeof completeProfileSchema>,
): Promise<{ error?: string; destination?: string }> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const validated = completeProfileSchema.safeParse(values);
  if (!validated.success) {
    return { error: "Invalid fields" };
  }

  const { name, phone_number } = validated.data;

  // Enforce one account per phone number (excluding the current user, who
  // may be re-submitting their own number).
  const phoneOwner = await db.query.profiles.findFirst({
    where: and(eq(profiles.phone_number, phone_number), ne(profiles.id, user.id)),
    columns: { id: true },
  });

  if (phoneOwner) {
    return { error: "Phone number already in use" };
  }

  try {
    await db
      .update(profiles)
      .set({ name, phone_number })
      .where(eq(profiles.id, user.id));
  } catch (error: any) {
    return { error: error.message || "Failed to update profile" };
  }

  // Sync to user_metadata so the middleware's completeness check sees the
  // updated values immediately on the next request (no DB query in
  // middleware).
  await supabase.auth.updateUser({ data: { name, phone_number } });

  return { destination: "{{POST_LOGIN_REDIRECT}}" };
};
```

- [ ] **Step 3: Verify**

Read both files back. Confirm neither references `Surname`/`surname`,
`tradesafe`, `businesses`, or `sendWelcomeEmail`. Confirm the two
placeholder tokens `{{DB_IMPORT}}` and `{{PROFILES_SCHEMA_IMPORT}}` appear
in both files, and `{{POST_LOGIN_REDIRECT}}` appears in
`complete-profile.ts`.

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/actions/sign-up.ts templates/actions/complete-profile.ts
git commit -m "Add signup/complete-profile action templates" || true
```

---

### Task 7: Auth route handler templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/app/auth/callback/route.ts`
- Create: `~/.claude/skills/supabase-auth-starter/templates/app/auth/reset/route.ts`

**Interfaces:**
- Consumes: `{{DB_IMPORT}}`, `{{PROFILES_SCHEMA_IMPORT}}` tokens (Task 1).
- Produces: `GET` handlers at `/auth/callback` and `/auth/reset`, referenced
  by `signInWithGoogle` (Task 5) and `resetPassword` (Task 5) as redirect
  targets, and by the profile-gate exclusion in `lib/supabase/middleware.ts`
  (Task 3).

- [ ] **Step 1: Write `templates/app/auth/callback/route.ts`**

```typescript
import { createClient } from "@/lib/supabase/server";
import { db } from "{{DB_IMPORT}}";
import { profiles } from "{{PROFILES_SCHEMA_IMPORT}}";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // if "next" is in param, use it as the redirect URL
  const next = searchParams.get("next") ?? "{{POST_LOGIN_REDIRECT}}";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const profile = await db.query.profiles.findFirst({
            where: eq(profiles.id, user.id),
          });

          // Google OAuth users skip the signup form, so their profile row
          // may be missing name/phone/email. Backfill whatever we can from
          // the OAuth user_metadata; anything still missing gets collected
          // by the /complete-profile gate in middleware.
          const name =
            profile?.name ||
            (user.user_metadata?.given_name as string | undefined) ||
            (user.user_metadata?.name as string | undefined);
          const phone = profile?.phone_number;

          if (user.email !== profile?.email || (name && name !== profile?.name)) {
            await db
              .update(profiles)
              .set({
                email: user.email ?? profile?.email,
                name: name ?? profile?.name,
                phone_number: phone,
              })
              .where(eq(profiles.id, user.id));
          }

          // Add project-specific post-login logic here, e.g. sending a
          // welcome email or provisioning external accounts.
        }
      } catch (syncError) {
        console.error("Profile sync error:", syncError);
      }

      const forwardedHost = request.headers.get("x-forwarded-host"); // original origin before load balancer
      const isLocalEnv = process.env.NODE_ENV === "development";
      if (isLocalEnv) {
        // we can be sure that there is no load balancer in between, so no need to watch for X-Forwarded-Host
        return NextResponse.redirect(`${origin}${next}`);
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${next}`);
      } else {
        return NextResponse.redirect(`${origin}${next}`);
      }
    }
  }

  // return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
}
```

- [ ] **Step 2: Write `templates/app/auth/reset/route.ts`**

```typescript
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/new-password";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const forwardedHost = request.headers.get("x-forwarded-host");
      const isLocalEnv = process.env.NODE_ENV === "development";
      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${next}`);
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${next}`);
      } else {
        return NextResponse.redirect(`${origin}${next}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/reset?error=password_reset_error`);
}
```

- [ ] **Step 3: Verify**

Read both files back. Confirm `callback/route.ts` contains exactly one
`// Add project-specific post-login logic here` comment and no references
to `tradesafe_token`, `first_time`, `createToken`, or
`app/api/emails/welcome`. Confirm `{{POST_LOGIN_REDIRECT}}` and the two DB
tokens appear in `callback/route.ts`.

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/app/auth
git commit -m "Add auth route handler templates" || true
```

---

### Task 8: Login page/form templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/components/custom/customFormError.tsx`
- Create: `~/.claude/skills/supabase-auth-starter/templates/components/custom/customFormSuccess.tsx`
- Create: `~/.claude/skills/supabase-auth-starter/templates/components/forms/LoginForm.tsx`
- Create: `~/.claude/skills/supabase-auth-starter/templates/app/login/page.tsx`

**Interfaces:**
- Consumes: `loginSchema` (Task 4), `validateLogin`/`signInWithGoogle`
  (Task 5).
- Produces: `FormError`, `FormSuccess` — reused by every other form
  template in Tasks 9–11. `LoginForm` default export, rendered by
  `app/login/page.tsx`.

- [ ] **Step 1: Write `templates/components/custom/customFormError.tsx`**

```tsx
import { AlertCircle } from "lucide-react";

interface FormErrorProps {
  message?: string;
}

export const FormError = ({ message }: FormErrorProps) => {
  if (!message) return null;

  return (
    <div className="bg-destructive/15 p-3 rounded-md flex items-center gap-x-2 text-sm text-destructive">
      <AlertCircle className="h-4 w-4" />
      <p>{message}</p>
    </div>
  );
};
```

- [ ] **Step 2: Write `templates/components/custom/customFormSuccess.tsx`**

```tsx
import { CheckCircle } from "lucide-react";

interface FormSuccessProps {
  message?: string;
}

export const FormSuccess = ({ message }: FormSuccessProps) => {
  if (!message) return null;

  return (
    <div className="bg-emerald-500/15 p-3 rounded-md flex items-center gap-x-2 text-sm text-emerald-500">
      <CheckCircle className="h-4 w-4" />
      <p>{message}</p>
    </div>
  );
};
```

- [ ] **Step 3: Write `templates/components/forms/LoginForm.tsx`**

```tsx
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@/validation/login";
import { useTransition, useState } from "react";
import { validateLogin, signInWithGoogle } from "@/actions/login";
import { FormError } from "../custom/customFormError";
import { FormSuccess } from "../custom/customFormSuccess";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [isGooglePending, startGoogleTransition] = useTransition();
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      Email: "",
      Password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof loginSchema>) {
    setError("");
    setSuccess("");

    startTransition(async () => {
      const validationResponse = await validateLogin(values);

      if (validationResponse.success) {
        setSuccess("Login successful");
        const next = searchParams.get("next");
        router.push(next || "{{POST_LOGIN_REDIRECT}}");
      } else {
        setError(validationResponse.error);
      }
    });
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <h1 className="text-2xl font-bold">Welcome Back</h1>

            <FormField
              control={form.control}
              name="Email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="admin@example.com"
                      type="email"
                      {...field}
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormDescription>Enter your email address</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="Password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        placeholder="Enter your password"
                        type={showPassword ? "text" : "password"}
                        {...field}
                        disabled={isPending}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-600 hover:text-slate-900"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                    </div>
                  </FormControl>
                  <FormDescription>Enter your password</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && <FormError message={error} />}
            {success && <FormSuccess message={success} />}

            <Button
              className="w-full"
              type="submit"
              disabled={isPending || isGooglePending}
            >
              {isPending ? "Signing in..." : "Sign In"}
            </Button>

            <div className="relative flex items-center gap-3 py-1">
              <div className="flex-1 border-t border-border" />
              <span className="text-xs text-muted-foreground">or</span>
              <div className="flex-1 border-t border-border" />
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full gap-2"
              disabled={isPending || isGooglePending}
              onClick={() => startGoogleTransition(() => signInWithGoogle(searchParams.get("next") ?? undefined))}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              {isGooglePending ? "Redirecting..." : "Continue with Google"}
            </Button>

            <div className="flex flex-col gap-4 text-sm">
              <Button
                className="w-full h-auto p-0 font-normal hover:text-blue-700"
                asChild
                variant="link"
              >
                <Link href="/reset">Forgot Password?</Link>
              </Button>

              <p className="text-center">
                Don&apos;t have an account?{" "}
                <Link
                  href={searchParams.get("next") ? `/sign-up?next=${encodeURIComponent(searchParams.get("next")!)}` : "/sign-up"}
                  className="underline text-primary hover:text-primary/80"
                >
                  Create one
                </Link>
              </p>
            </div>
          </form>
        </Form>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 4: Write `templates/app/login/page.tsx`**

```tsx
import { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "@/components/forms/LoginForm";

export const metadata: Metadata = {
  title: "Login",
};

export default async function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
```

- [ ] **Step 5: Verify**

Read `LoginForm.tsx` back and confirm the `{{POST_LOGIN_REDIRECT}}` token
appears exactly once, and both `FormError`/`FormSuccess` imports resolve
to the two files written in Steps 1–2.

- [ ] **Step 6: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/components/custom templates/components/forms/LoginForm.tsx templates/app/login
git commit -m "Add login page/form templates" || true
```

---

### Task 9: Signup page/form templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/components/forms/SignUpForm.tsx`
- Create: `~/.claude/skills/supabase-auth-starter/templates/app/sign-up/page.tsx`

**Interfaces:**
- Consumes: `signupSchema` (Task 4), `signup` (Task 6),
  `signInWithGoogle` (Task 5), `FormError`/`FormSuccess` (Task 8).
- Produces: `SignUpForm` default export, rendered by
  `app/sign-up/page.tsx`.

- [ ] **Step 1: Write `templates/components/forms/SignUpForm.tsx`**

```tsx
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { signupSchema } from "@/validation/sign-up";
import { signup } from "@/actions/sign-up";
import { signInWithGoogle } from "@/actions/login";
import { FormError } from "../custom/customFormError";
import { FormSuccess } from "../custom/customFormSuccess";
import { useTransition, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";

export default function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [isGooglePending, startGoogleTransition] = useTransition();
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<z.infer<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      Email: "",
      Password: "",
      Name: "",
      Number: "",
      TermsOfUse: true,
    },
  });

  async function onSubmit(values: z.infer<typeof signupSchema>) {
    setError("");
    setSuccess("");

    startTransition(async () => {
      const data = await signup(values, searchParams.get("next") ?? undefined);

      if (data.error) {
        setError(data.error);
      } else if (data.success) {
        setSuccess(data.success);
        setTimeout(() => {
          router.push("{{POST_SIGNUP_REDIRECT}}");
        }, 1500);
      }
    });
  }
  return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <h1 className="text-2xl font-bold">Create an Account</h1>

            <FormField
              control={form.control}
              name="Email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="admin@example.com"
                      type="email"
                      {...field}
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormDescription>Enter your email address</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="Number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone Number</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="0123456789"
                      {...field}
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormDescription>
                    Enter your 10-digit phone number
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="Name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>First Name</FormLabel>
                  <FormControl>
                    <Input placeholder="John" {...field} disabled={isPending} />
                  </FormControl>
                  <FormDescription>Enter your first name</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="Password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        placeholder="Enter your password"
                        type={showPassword ? "text" : "password"}
                        {...field}
                        disabled={isPending}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-600 hover:text-slate-900"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                    </div>
                  </FormControl>
                  <FormDescription>Minimum 8 characters</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="TermsOfUse"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isPending}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none flex-1">
                    <FormLabel className="cursor-pointer text-sm font-normal">
                      I accept the{" "}
                      <Link
                        href="/terms-of-service"
                        className="underline hover:text-blue-600"
                      >
                        terms and conditions
                      </Link>
                    </FormLabel>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />

            {error && <FormError message={error} />}
            {success && <FormSuccess message={success} />}

            <Button
              className="w-full"
              type="submit"
              disabled={isPending || isGooglePending}
            >
              {isPending ? "Creating Account..." : "Create Account"}
            </Button>

            <div className="relative flex items-center gap-3 py-1">
              <div className="flex-1 border-t border-border" />
              <span className="text-xs text-muted-foreground">or</span>
              <div className="flex-1 border-t border-border" />
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full gap-2"
              disabled={isPending || isGooglePending}
              onClick={() => startGoogleTransition(() => signInWithGoogle())}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              {isGooglePending ? "Redirecting..." : "Continue with Google"}
            </Button>

            <p className="text-center text-sm">
              Already have an account?{" "}
              <Link
                href={searchParams.get("next") ? `/login?next=${encodeURIComponent(searchParams.get("next")!)}` : "/login"}
                className="underline text-primary hover:text-primary/80"
              >
                Sign in
              </Link>
            </p>
          </form>
        </Form>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 2: Write `templates/app/sign-up/page.tsx`**

```tsx
import { Metadata } from "next";
import { Suspense } from "react";
import SignUpForm from "@/components/forms/SignUpForm";

export const metadata: Metadata = {
  title: "Sign Up",
};

export default async function SignUpPage() {
  return (
    <Suspense>
      <SignUpForm />
    </Suspense>
  );
}
```

- [ ] **Step 3: Verify**

Read `SignUpForm.tsx` back and confirm there is no `FormField` for
`Surname`, and the default values object has exactly five keys: `Email`,
`Password`, `Name`, `Number`, `TermsOfUse`.

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/components/forms/SignUpForm.tsx templates/app/sign-up
git commit -m "Add signup page/form templates" || true
```

---

### Task 10: Password reset request and new-password page/form templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/components/forms/reset-form.tsx`
- Create: `~/.claude/skills/supabase-auth-starter/templates/app/reset/page.tsx`
- Create: `~/.claude/skills/supabase-auth-starter/templates/components/forms/new-password-form.tsx`
- Create: `~/.claude/skills/supabase-auth-starter/templates/app/new-password/page.tsx`

**Interfaces:**
- Consumes: `resetSchema`/`newPasswordSchema` (Task 4), `resetPassword`
  (Task 5), `newPassword` (Task 5), `FormError`/`FormSuccess` (Task 8).
- Produces: `ResetForm`, `NewPasswordForm` default exports, rendered by
  `app/reset/page.tsx` and `app/new-password/page.tsx`.

- [ ] **Step 1: Write `templates/components/forms/reset-form.tsx`**

```tsx
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetSchema } from "@/validation/reset-password";
import { useTransition, useState } from "react";
import { resetPassword } from "@/actions/reset";
import { FormError } from "../custom/customFormError";
import { FormSuccess } from "../custom/customFormSuccess";

export default function ResetForm() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");

  const form = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      Email: "",
    },
  });

  async function onSubmit(values: z.infer<typeof resetSchema>) {
    setError("");
    setSuccess("");

    startTransition(() => {
      resetPassword(values).then((data) => {
        setError(data.error);
        setSuccess(data.success);
      });
    });
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold">Reset your password</h2>
                <p className="text-sm text-muted-foreground">
                  Enter your email and we&apos;ll send you a link to reset your
                  password.
                </p>
              </div>
              <FormField
                control={form.control}
                name="Email"
                render={({ field }) => (
                  <FormItem className="w-full">
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="admin@example.com"
                        type="email"
                        {...field}
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormDescription>
                      Enter your email address
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormError message={error} />
              <FormSuccess message={success} />
              <Button className="w-full" type="submit" disabled={isPending}>
                {isPending ? "Sending..." : "Send reset link"}
              </Button>
              <div>
                <Button
                  className="w-full font-normal"
                  asChild
                  variant="outline"
                >
                  <Link href="/login">Back to login</Link>
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 2: Write `templates/app/reset/page.tsx`**

```tsx
import { Metadata } from "next";
import { Suspense } from "react";
import ResetForm from "@/components/forms/reset-form";

export const metadata: Metadata = {
  title: "Reset Password",
};

export default async function ResetPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
```

- [ ] **Step 3: Write `templates/components/forms/new-password-form.tsx`**

```tsx
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { newPasswordSchema } from "@/validation/reset-password";
import { useTransition, useState } from "react";
import { newPassword } from "@/actions/new-password";
import { FormError } from "../custom/customFormError";
import { FormSuccess } from "../custom/customFormSuccess";
import { Eye, EyeOff } from "lucide-react";

export default function NewPasswordForm() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<z.infer<typeof newPasswordSchema>>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: {
      Password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof newPasswordSchema>) {
    setError("");
    setSuccess("");

    startTransition(() => {
      newPassword(values).then((data) => {
        setError(data.error);
        setSuccess(data.success);
      });
    });
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <h2 className="text-2xl font-bold">Enter a new Password</h2>
            <FormField
              control={form.control}
              name="Password"
              render={({ field }) => (
                <FormItem className="w-full">
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        placeholder="Password"
                        type={showPassword ? "text" : "password"}
                        {...field}
                        disabled={isPending}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2 top-2 text-slate-600"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? <EyeOff /> : <Eye />}
                      </button>
                    </div>
                  </FormControl>
                  <FormDescription>Type in your password</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormError message={error} />
            <FormSuccess message={success} />
            <Button
              className="w-full"
              type="submit"
              disabled={isPending}
            >
              Reset Password
            </Button>
            <div>
              <Button
                className="w-full font-normal"
                asChild
                variant="outline"
              >
                <Link href="/login">Back to login</Link>
              </Button>
            </div>
          </form>
        </Form>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 4: Write `templates/app/new-password/page.tsx`**

```tsx
import { Metadata } from "next";
import NewPasswordForm from "@/components/forms/new-password-form";

export const metadata: Metadata = {
  title: "New Password",
};

export default async function NewPasswordPage() {
  return <NewPasswordForm />;
}
```

- [ ] **Step 5: Verify**

Read all four files back. Confirm `reset-form.tsx` posts to `resetPassword`
from `@/actions/reset` and `new-password-form.tsx` posts to `newPassword`
from `@/actions/new-password` (matching the exports from Task 5).

- [ ] **Step 6: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/components/forms/reset-form.tsx templates/app/reset templates/components/forms/new-password-form.tsx templates/app/new-password
git commit -m "Add password reset page/form templates" || true
```

---

### Task 11: Complete-profile page/form templates

**Files:**
- Create: `~/.claude/skills/supabase-auth-starter/templates/components/forms/CompleteProfileForm.tsx`
- Create: `~/.claude/skills/supabase-auth-starter/templates/app/complete-profile/page.tsx`

**Interfaces:**
- Consumes: `completeProfileSchema` (Task 4), `completeProfile` (Task 6),
  `FormError` (Task 8), `{{DB_IMPORT}}`, `{{PROFILES_SCHEMA_IMPORT}}`
  (Task 1).
- Produces: `CompleteProfileForm` default export, rendered by
  `app/complete-profile/page.tsx`.

- [ ] **Step 1: Write `templates/components/forms/CompleteProfileForm.tsx`**

```tsx
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { completeProfileSchema } from "@/validation/complete-profile";
import { completeProfile } from "@/actions/complete-profile";
import { FormError } from "../custom/customFormError";
import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";

interface CompleteProfileFormProps {
  defaultValues: {
    name: string;
    phone_number: string;
  };
}

export default function CompleteProfileForm({
  defaultValues,
}: CompleteProfileFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>("");

  const form = useForm<z.infer<typeof completeProfileSchema>>({
    resolver: zodResolver(completeProfileSchema),
    defaultValues,
  });

  async function onSubmit(values: z.infer<typeof completeProfileSchema>) {
    setError("");
    startTransition(async () => {
      const result = await completeProfile(values);
      if (result?.error) {
        setError(result.error);
      } else if (result?.destination) {
        router.push(result.destination);
      }
    });
  }

  return (
    <Card className="w-full max-w-md mx-4">
      <CardContent className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold">Complete your profile</h1>
              <p className="text-sm text-muted-foreground mt-1">
                We need a few more details before you can continue.
              </p>
            </div>

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>First Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="John"
                      {...field}
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormDescription>Enter your first name</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="phone_number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone Number</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="0123456789"
                      {...field}
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormDescription>
                    Enter your 10-digit phone number
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && <FormError message={error} />}

            <Button className="w-full" type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Continue"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Write `templates/app/complete-profile/page.tsx`**

```tsx
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "{{DB_IMPORT}}";
import { profiles } from "{{PROFILES_SCHEMA_IMPORT}}";
import { eq } from "drizzle-orm";
import CompleteProfileForm from "@/components/forms/CompleteProfileForm";

export const metadata: Metadata = {
  title: "Complete Your Profile",
};

export default async function CompleteProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await db.query.profiles.findFirst({
    where: eq(profiles.id, user.id),
    columns: { name: true, phone_number: true },
  });

  return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <CompleteProfileForm
        defaultValues={{
          name: profile?.name || "",
          phone_number: profile?.phone_number || "",
        }}
      />
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Read both files back. Confirm `CompleteProfileFormProps` has exactly two
fields (`name`, `phone_number` — no `surname`), and
`app/complete-profile/page.tsx` contains both DB placeholder tokens.

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add templates/components/forms/CompleteProfileForm.tsx templates/app/complete-profile
git commit -m "Add complete-profile page/form templates" || true
```

---

### Task 12: Final SKILL.md review and cross-template consistency check

**Files:**
- Modify: `~/.claude/skills/supabase-auth-starter/SKILL.md`

**Interfaces:**
- Consumes: every file produced by Tasks 2–11.

This task has no new templates — it's the spec's self-review step applied
to the finished skill.

- [ ] **Step 1: List every template file and cross-check against SKILL.md's file table**

```bash
find ~/.claude/skills/supabase-auth-starter/templates -type f | sort
```

Confirm this list matches exactly the File Structure section of this plan
(19 files). If SKILL.md's process section references a file path that
isn't in this list, fix SKILL.md or add the missing template.

- [ ] **Step 2: Grep for leftover Survex-specific references across all templates**

```bash
grep -rniE "tradesafe|surname|first_time|businesses|welcome" ~/.claude/skills/supabase-auth-starter/templates
```

Expected: no matches. If any are found, remove them from the offending
template (re-run the relevant task's Step and re-verify).

- [ ] **Step 3: Grep for every placeholder token to confirm none was left half-substituted or misspelled**

```bash
grep -rn "{{" ~/.claude/skills/supabase-auth-starter/templates | sed -E 's/.*(\{\{[A-Z_]+\}\}).*/\1/' | sort -u
```

Expected output is exactly these six tokens (order may vary):
```
{{AUTH_ROUTE_LIST}}
{{DB_IMPORT}}
{{POST_LOGIN_REDIRECT}}
{{POST_SIGNUP_REDIRECT}}
{{PROFILES_SCHEMA_IMPORT}}
{{PROTECTED_ROUTE_PREFIXES}}
```

If any other token-shaped string appears (e.g. a typo'd
`{{POST_LOGIN_REDIRCT}}`), fix it in the offending template.

- [ ] **Step 4: Confirm SKILL.md's placeholder table matches Step 3's output exactly**

Read `SKILL.md` and confirm its token table lists the same six tokens with
no extras and none missing.

- [ ] **Step 5: Commit**

```bash
cd ~/.claude/skills/supabase-auth-starter
git add -A
git commit -m "Finalize supabase-auth-starter skill: consistency pass" || true
```

- [ ] **Step 6: Report completion to the user**

Tell the user the skill is installed at
`~/.claude/skills/supabase-auth-starter/` and is available globally next
time they ask to scaffold auth in any project — no further action needed
from them unless they want to try it now on a real project.
