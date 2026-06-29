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
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protected routes logic
  const path = request.nextUrl.pathname;

  // Define protected routes
  const isDashboardRoute = path.startsWith("/dashboard");
  const isCustomerDashboardRoute = path.startsWith("/customer-dashboard");
  const isOnboardingRoute = path.startsWith("/onboarding");
  const isCustomerOnboardingRoute = path.startsWith("/customer-onboarding");

  // Define auth routes (should redirect if already logged in)
  // NOTE: /account-details is intentionally NOT an auth route — it is a
  // settings page for logged-in users (linked from the customer dashboard).
  // Listing it here previously redirected authenticated users away from it.
  // /new-password is intentionally excluded: the password-reset flow exchanges
  // the recovery code for a session (user becomes "logged in") THEN redirects
  // here. Including it would immediately bounce them back to "/".
  const isAuthRoute =
    path === "/login" ||
    path === "/sign-up" ||
    path === "/reset";

  // Redirect to login if accessing protected routes without authentication
  if (
    !user &&
    (isDashboardRoute ||
      isCustomerDashboardRoute ||
      isOnboardingRoute ||
      isCustomerOnboardingRoute)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Redirect logged-in users away from auth pages to role-aware home routing
  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // Profile completeness gate: force incomplete profiles to /complete-profile.
  // Reads user_metadata (already loaded by getUser() above — no extra call).
  // Excluded: /auth/* (OAuth callback must finish before we can check),
  // and /complete-profile itself (avoids infinite redirect).
  if (user && !path.startsWith("/auth/") && path !== "/complete-profile" && path !== "/new-password") {
    const meta = user.user_metadata as Record<string, unknown> | null;
    const isIncomplete = !meta?.name || !meta?.surname || !meta?.phone_number;

    if (isIncomplete) {
      const url = request.nextUrl.clone();
      url.pathname = "/complete-profile";
      const redirectResponse = NextResponse.redirect(url);
      // Preserve the storefront path so after onboarding the user returns there.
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
