import { getCurrentUserEmail } from "@/lib/get-current-user";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/src/db";
import Link from "next/link";
import {
  Home,
  TrendingUp,
  BarChart3,
  Users,
  CreditCard,
  UtensilsCrossed,
  Settings,
  LogOut,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";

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

  const navItems = [
    { href: "/dashboard", icon: Home, label: "Home" },
    {
      href: "/dashboard/performance",
      icon: TrendingUp,
      label: "Performance",
    },
    { href: "/dashboard/analytics", icon: BarChart3, label: "Analytics" },
    { href: "/dashboard/customers", icon: Users, label: "Customers" },
    { href: "/dashboard/payments", icon: CreditCard, label: "Payments" },
    { href: "/dashboard/menu", icon: UtensilsCrossed, label: "Menu" },
    { href: "/dashboard/settings", icon: Settings, label: "Settings" },
  ];

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        {/* Business Info */}
        <div className="p-6">
          <div className="flex items-center gap-3">
            {userBusiness.logo_url && (
              <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                <img
                  src={userBusiness.logo_url}
                  alt={userBusiness.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h2 className="font-semibold text-sm truncate">
                {userBusiness.name}
              </h2>
              <p className="text-xs text-gray-500 truncate">{email}</p>
            </div>
          </div>
        </div>

        <Separator />

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          ))}
        </nav>

        <Separator />

        {/* Sign Out */}
        <div className="p-4">
          <form action="/auth/sign-out" method="post">
            <button
              type="submit"
              className="flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-100 transition-colors w-full"
            >
              <LogOut className="h-5 w-5" />
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto p-6">{children}</div>
      </main>
    </div>
  );
}
