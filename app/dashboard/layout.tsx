import { getCurrentUserEmail } from "@/lib/get-current-user";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/src/db";
import { getSignedUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";
import DashboardShell from "@/components/dashboard/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Get current user email (middleware ensures user is authenticated)
  const email = await getCurrentUserEmail();

  // Get user ID from Supabase
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {},
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Get user's business
  const userBusiness = await db.query.businesses.findFirst({
    where: (businesses, { eq }) => eq(businesses.profiles_id, user.id),
  });

  // Redirect to onboarding if no business exists
  if (!userBusiness) {
    redirect("/onboarding");
  }

  let signedLogoUrl = "";
  if (userBusiness.logo_url) {
    try {
      signedLogoUrl = await getSignedUrlForBucketFile({
        bucket: STORAGE_BUCKETS.businessImages,
        filePathOrUrl: userBusiness.logo_url,
      });
    } catch {
      signedLogoUrl = "";
    }
  }

  const navItems = [
    { href: "/dashboard", icon: "home", label: "Home" },
    { href: "/dashboard/orders", icon: "orders", label: "Orders" },
    { href: "/dashboard/menu", icon: "menu", label: "Menu" },
    { href: "/dashboard/chats", icon: "chats", label: "Chats" },
    { href: "/dashboard/forms", icon: "forms", label: "Forms" },
    { href: "/dashboard/quotes", icon: "quotes", label: "Quotes" },
    { href: "/dashboard/milestones", icon: "milestones", label: "Milestones" },
    { href: "/dashboard/analytics", icon: "analytics", label: "Analytics" },
    { href: "/dashboard/finances", icon: "wallet", label: "Finances" },
    { href: "/dashboard/settings", icon: "settings", label: "Settings" },
    { href: "/dashboard/account", icon: "account", label: "Account" },
  ] as const;

  return (
    <DashboardShell
      navItems={navItems}
      businessName={userBusiness.name}
      email={email ?? undefined}
      logoUrl={signedLogoUrl || undefined}
    >
      <div className="max-w-7xl mx-auto p-6">{children}</div>
    </DashboardShell>
  );
}
