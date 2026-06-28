# Supabase Clients & Middleware — Reference

Survex uses `@supabase/ssr` for all Supabase access. There are three distinct client contexts, one middleware file, and two convenience user-resolution helpers. Each serves a different runtime environment and must not be mixed.

---

## 1. Browser Client — `lib/supabase/client.ts`

```ts
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
```

### Context

- **When to use:** Client Components (`"use client"`) that need to interact with Supabase directly in the browser — e.g. real-time subscriptions, client-side auth state reads, or storage uploads initiated from the UI.
- **How it works:** `createBrowserClient` from `@supabase/ssr` creates a singleton-safe browser client that reads and writes auth session cookies. It is safe to call repeatedly inside a component because the library memoises the instance per URL+key pair.
- **Auth:** Uses the anon key only. Row-Level Security (RLS) in Supabase governs what data the authenticated user can access.
- **Do not use** this in Server Components, Route Handlers, or Server Actions — those must use the server client below.
- **Environment variables:** Both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are public (prefixed `NEXT_PUBLIC_`) and safe to expose to the browser.

---

## 2. Server Client — `lib/supabase/server.ts`

```ts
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
            // Called from a Server Component — safe to ignore because
            // middleware refreshes the session on every request.
          }
        },
      },
    },
  );
}
```

### Context

- **When to use:** Server Components, Server Actions (`"use server"`), and Route Handlers that need to read the authenticated user or query Supabase with the user's session.
- **How it works:** `createServerClient` from `@supabase/ssr` uses the Next.js `cookies()` store (the request's cookie jar) to read and write the Supabase session tokens. Because `cookies()` is async in Next.js 15+, the function is `async` and `await`s the cookie store before constructing the client.
- **The `setAll` catch block:** In Server Components, you cannot write cookies (only Route Handlers and middleware can). The try/catch silently ignores the `setAll` call in that context. The session refresh is delegated to middleware (see below), so this is safe.
- **Auth:** Still uses the anon key. Supabase identifies the user by the JWT in the session cookie. RLS policies apply.
- **This is the primary auth client** used in all server actions throughout the codebase — the standard pattern is:
  ```ts
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user?.id) return { error: "Unauthenticated" };
  ```

---

## 3. Middleware — `lib/supabase/middleware.ts` + `middleware.ts`

### Root middleware entry point — `middleware.ts`

```ts
import { updateSession } from "@/lib/supabase/middleware";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|public).*)",
  ],
};
```

#### Context

- `middleware.ts` at the project root is Next.js's middleware entry. It runs on every request matching the `matcher` pattern.
- **Excluded from middleware:** `/api/**` routes, Next.js static assets (`_next/static`, `_next/image`), `favicon.ico`, and anything in `/public`. This means API route handlers and TradeSafe webhooks bypass session refresh entirely and are responsible for their own auth.
- All logic is delegated to `updateSession` in `lib/supabase/middleware.ts`.

---

### Session refresh + route guard — `lib/supabase/middleware.ts`

```ts
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getUser() must be called immediately after createServerClient —
  // any logic inserted between the two risks random session loss.
  const { data: { user } } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  // Protected routes — require authentication
  const isDashboardRoute         = path.startsWith("/dashboard");
  const isCustomerDashboardRoute = path.startsWith("/customer-dashboard");
  const isOnboardingRoute        = path.startsWith("/onboarding");
  const isCustomerOnboardingRoute = path.startsWith("/customer-onboarding");

  // Auth routes — redirect authenticated users away
  const isAuthRoute =
    path === "/login"           ||
    path === "/sign-up"         ||
    path === "/reset"           ||
    path === "/new-password"    ||
    path === "/account-details";

  // Unauthenticated → redirect to /login
  if (!user && (isDashboardRoute || isCustomerDashboardRoute ||
                isOnboardingRoute || isCustomerOnboardingRoute)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Authenticated → redirect away from auth pages to /
  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // Profile completeness gate
  if (user && !path.startsWith("/auth/") && path !== "/complete-profile") {
    const meta = user.user_metadata as Record<string, unknown> | null;
    const isIncomplete = !meta?.name || !meta?.surname || !meta?.phone_number;

    if (isIncomplete) {
      const url = request.nextUrl.clone();
      url.pathname = "/complete-profile";
      const redirectResponse = NextResponse.redirect(url);
      // Preserve storefront path so the user returns after completing profile
      if (path.startsWith("/browse/")) {
        redirectResponse.cookies.set("survex_return_to", path, {
          path: "/",
          maxAge: 60 * 60,
          sameSite: "lax",
        });
      }
      return redirectResponse;
    }
  }

  return supabaseResponse;
}
```

#### Context

**Primary purpose — session refresh:**
- `createServerClient` in middleware reads the session JWT from the request cookies and calls `supabase.auth.getUser()`. If the access token is expired, Supabase SSR automatically uses the refresh token to issue a new access token and writes the updated cookies to `supabaseResponse`. This keeps the session alive across page navigations without the user having to re-login.
- The `setAll` implementation writes cookies to both `request` (so the rest of the middleware chain sees the fresh token) and `supabaseResponse` (so the browser receives the updated cookie in the response).

**Route guards:**

| Guard | Condition | Action |
|-------|-----------|--------|
| Protected route, not authenticated | `!user` + any of `/dashboard`, `/customer-dashboard`, `/onboarding`, `/customer-onboarding` | Redirect to `/login` |
| Auth page, already authenticated | `user` + `/login`, `/sign-up`, `/reset`, `/new-password`, `/account-details` | Redirect to `/` |
| Incomplete profile | `user` + missing `name`, `surname`, or `phone_number` in `user_metadata` | Redirect to `/complete-profile`; if coming from a `/browse/` URL, saves it in `survex_return_to` cookie (1h TTL) so the user returns to the storefront after completing their profile |

**OAuth callback exclusion:** `/auth/**` is explicitly excluded from the profile completeness gate so the OAuth callback can finish before the profile check runs.

**`/api` exclusion:** API routes (including TradeSafe webhooks) bypass the entire middleware. Each route handler is responsible for its own auth — typically by calling `createClient()` from the server client and checking `supabase.auth.getUser()`.

---

## 4. User Resolution Helpers

### `lib/get-current-user.ts` — email with redirect

```ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function getCurrentUserEmail() {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll() {},
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (!user?.email) {
    return redirect("/login");
  }

  return user.email;
}
```

#### Context

- A lightweight helper for pages or server actions that need the current user's email and want a hard redirect to `/login` if the user is unauthenticated.
- `setAll` is a no-op — this helper only reads the session; it never writes cookies. Session refresh is already handled by middleware on every request.
- Used in pages that need to display the user's email (e.g. account settings).

---

### `lib/get-current-user-id.ts` — ID without redirect

```ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function getCurrentUserId() {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll() {},
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  return user?.id ?? null;
}
```

#### Context

- Returns the current user's UUID or `null` if unauthenticated — no redirect.
- Used in contexts where a `null` user ID is a valid state (e.g. recording an anonymous listing view vs. a logged-in view).
- `setAll` is a no-op for the same reason as above.

---

## 5. Summary — Which Client to Use Where

| Context | Client to use | File |
|---------|--------------|------|
| Client Component (`"use client"`) | `createBrowserClient` | `lib/supabase/client.ts` |
| Server Component | `createServerClient` | `lib/supabase/server.ts` |
| Server Action (`"use server"`) | `createServerClient` | `lib/supabase/server.ts` |
| Route Handler (`app/api/**`) | `createServerClient` | `lib/supabase/server.ts` |
| Next.js Middleware | `createServerClient` (inline) | `lib/supabase/middleware.ts` |
| Need email + hard redirect | `getCurrentUserEmail()` | `lib/get-current-user.ts` |
| Need user ID or null | `getCurrentUserId()` | `lib/get-current-user-id.ts` |

**Never** mix browser and server clients. Never call `createBrowserClient` inside a Server Action or Route Handler — it will fail because `window` is not defined server-side.

---

## 6. Environment Variables

| Variable | Visibility | Purpose |
|----------|------------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Public (browser-safe) | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (browser-safe) | Supabase anonymous key — RLS protects data |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only (never expose) | Bypasses RLS — used only in trusted server contexts (e.g. admin operations, storage bucket management) |
