import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { product_cart, profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import DashboardShell from "@/components/dashboard/DashboardShell";

export default async function CustomerDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect("/login");
  }

  const profile = await db.query.profiles.findFirst({
    where: eq(profiles.id, data.user.id),
    columns: { customer_onboarded: true },
  });

  if (!profile?.customer_onboarded) {
    redirect("/customer-onboarding");
  }

  // Keep cart count for potential future use
  const cartCount = await db.query.product_cart.findMany({
    where: eq(product_cart.profile_id, data.user.id),
  });
  void cartCount;

  const navItems = [
    { href: "/customer-dashboard", icon: "home", label: "Home" },
    { href: "/customer-dashboard/orders", icon: "orders", label: "Orders" },
    { href: "/customer-dashboard/chats", icon: "chats", label: "Chats" },
    { href: "/customer-dashboard/quotes", icon: "quotes", label: "Quotes" },
    { href: "/customer-dashboard/calendar", icon: "milestones", label: "Milestones" },
    { href: "/customer-dashboard/cart", icon: "cart", label: "Cart" },
    { href: "/customer-dashboard/finances", icon: "wallet", label: "Finances" },
    { href: "/browse", icon: "browse", label: "Browse" },
    { href: "/customer-dashboard/account", icon: "account", label: "Account" },
  ] as const;

  return (
    <DashboardShell
      navItems={navItems}
      businessName={data.user.email?.split("@")[0]}
      email={data.user.email ?? undefined}
    >
      {children}
    </DashboardShell>
  );
}
