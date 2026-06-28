# Survex — Cookie Audit

Complete reference of every cookie the platform sets, where it comes from, and why. Use this to generate a POPIA-compliant cookie policy and to inform any future consent banner implementation.

---

## Summary

Survex uses **strictly necessary cookies only**. There are no advertising cookies, no tracking pixels, and no third-party analytics cookies. No `localStorage` or `sessionStorage` is used for user data.

---

## Cookie Inventory

### 1. Supabase Authentication Session Cookies

| Attribute | Value |
|-----------|-------|
| **Name** | `sb-{project-ref}-auth-token` (and chunked fragments: `.0`, `.1`, etc. when the payload exceeds 4 KB) |
| **Set by** | `lib/supabase/middleware.ts` → `updateSession()` via `@supabase/ssr` library |
| **Also read by** | `lib/supabase/server.ts` (server-side), `lib/supabase/client.ts` (browser-side) |
| **When set** | On every non-API, non-static page request via Next.js middleware. Created on login (`/login`), sign-up (`/sign-up`), OAuth callback (`/auth/callback`), and password reset (`/auth/reset`). Refreshed automatically on every subsequent request. |
| **When cleared** | On sign-out (`actions/sign-out.ts` → `supabase.auth.signOut()`). Also expires automatically when the JWT TTL passes (configured in Supabase project settings, typically 1 hour access token + 7-day refresh window). |
| **Content** | Encrypted/encoded Supabase JWT — contains: user ID (`sub`), user email, role, and metadata. The refresh token allows issuing a new access token without re-login. |
| **Purpose** | **Strictly necessary.** Maintains the authenticated session. Without this cookie the user would be logged out on every request. Every protected route (`/dashboard`, `/customer-dashboard`, `/onboarding`, etc.) depends on this cookie. |
| **Attributes** | `HttpOnly: true`, `Secure: true` (in production), `SameSite: Lax`, `Path: /` — set by the `@supabase/ssr` library. Exact `Max-Age` is controlled by Supabase's JWT expiry settings. |
| **Third party?** | No. Cookies are set on the Survex domain. The Supabase project URL is configured as the auth server but cookies live on the first-party domain. |
| **POPIA category** | Strictly necessary — no consent required. Session management is a legitimate interest directly required to provide the service. |

---

### 2. `survex_return_to` — Return Path Cookie

| Attribute | Value |
|-----------|-------|
| **Name** | `survex_return_to` |
| **Set by** | `lib/supabase/middleware.ts` — the profile-completeness gate branch |
| **When set** | When a **logged-in user with an incomplete profile** (missing `name`, `surname`, or `phone_number`) tries to access a URL under `/browse/...` (e.g. a specific business or listing page). The middleware redirects them to `/complete-profile` and stores the intended path in this cookie so they can be returned there after completion. |
| **When read** | Read by the `/complete-profile` page or the middleware after profile completion to redirect the user back. |
| **When cleared** | Expires automatically (`maxAge: 3600` — 1 hour). |
| **Content** | A plain URL path string, e.g. `/browse/abc-123/listing/def-456`. Contains no personal data. |
| **Purpose** | **Strictly necessary / functional.** Provides a good user experience by not losing the user's intended destination during an enforced onboarding step. Without this cookie, completing profile completion would always land the user on the home page. |
| **Attributes** | `maxAge: 3600` (1 hour), `path: /`, `sameSite: lax`. Not marked `HttpOnly` explicitly in code — depends on Next.js defaults for response cookies (defaults to readable by JS but not sent cross-site). |
| **Third party?** | No. Set and read entirely on the Survex domain. |
| **POPIA category** | Strictly necessary / functional — no consent required. |

---

## What is NOT used

| Technology | Used? | Notes |
|-----------|-------|-------|
| Google Analytics | No | No GA script or `_ga`/`_gid` cookies |
| Google Tag Manager | No | |
| Facebook Pixel | No | No `_fbp` or `_fbc` cookies |
| Hotjar / session recording | No | |
| HubSpot / marketing automation | No | |
| Intercom / live chat widgets | No | |
| Stripe Cookies | No | Peach Payments is used for payment, not Stripe |
| `localStorage` | No | No user data stored in localStorage |
| `sessionStorage` | No | No user data stored in sessionStorage |
| Third-party ad networks | No | |

---

## Where the Cookie Policy Is Referenced in Code

| Location | Line | What it says |
|----------|------|------|
| `components/forms/SignUpForm.tsx:213` | `href="/cookie-policy"` | Sign-up form checkbox: "I agree to the privacy policy and cookie policy" |
| `components/forms/SignUpForm.tsx:206` | `href="/privacy-policy"` | Same checkbox links to privacy policy |

**Important:** Neither `/cookie-policy` nor `/privacy-policy` pages currently exist as routes in the app. These are placeholder links that will 404. The cookie policy and privacy policy pages need to be created.

---

## Supabase Cookie Name Discovery

The exact project-specific cookie name prefix (`sb-{project-ref}`) is derived from `NEXT_PUBLIC_SUPABASE_URL`. The `{project-ref}` is the subdomain portion of the URL (e.g. if the URL is `https://abcdefgh.supabase.co`, the cookie name is `sb-abcdefgh-auth-token`).

The `@supabase/ssr` library automatically chunks the cookie if the JWT payload exceeds the 4 KB browser limit, producing cookies named `sb-{project-ref}-auth-token.0`, `.1`, etc.

---

## Cookie Policy — Draft (for your legal team to refine)

The following is a technical draft. Have it reviewed by a legal professional before publishing, especially for POPIA compliance in South Africa.

---

### Survex Cookie Policy

**Last updated:** June 2026

#### What are cookies?

Cookies are small text files placed on your device by a website. They allow the website to remember your actions and preferences (such as login details) over a period of time.

#### How Survex uses cookies

Survex uses only **strictly necessary cookies**. We do not use advertising cookies, tracking pixels, or analytics cookies from third-party services. We do not sell your data or share it with advertising networks.

#### Cookies we set

| Cookie name | Purpose | Duration | Set by |
|-------------|---------|----------|--------|
| `sb-[project]-auth-token` | Stores your encrypted login session so you stay signed in as you navigate the platform. Contains your user ID and session token — no personally identifiable information is stored in plaintext. | Up to 7 days (refreshed on activity) | Survex (via Supabase Auth) |
| `survex_return_to` | Temporarily stores the page you were trying to visit before being redirected to complete your profile, so you are returned there after finishing. Contains only a URL path — no personal data. | 1 hour | Survex |

#### Do we use tracking or advertising cookies?

No. Survex does not use Google Analytics, Facebook Pixel, Hotjar, or any other third-party tracking or advertising technology.

#### Your rights under POPIA

The Protection of Personal Information Act (POPIA) gives you the right to know what personal information is processed about you and why. The cookies listed above are strictly necessary to provide the service you have requested — you cannot use the Survex platform without them. If you disable all cookies in your browser, you will not be able to log in.

#### Contact

For questions about this policy or your personal information, contact us at **[your contact email]**.

---

## Recommendations Before Launch

1. **Create `/cookie-policy` page** — the sign-up form already links to it. Publish this policy (or a legal-approved version) at that URL.
2. **Create `/privacy-policy` page** — the sign-up form links to this too.
3. **No consent banner required for session cookies** — strictly necessary cookies do not require opt-in consent under POPIA or GDPR equivalents. The existing sign-up checkbox ("I agree to the privacy policy and cookie policy") is the correct mechanism.
4. **If you add analytics in future** — any non-essential cookie (e.g. Google Analytics) will require a proper opt-in consent banner before the cookie is set.
5. **Review `survex_return_to` HttpOnly flag** — consider adding `httpOnly: true` to the cookie options in `lib/supabase/middleware.ts:91` since the value is only needed server-side and does not need to be accessible from JavaScript.
