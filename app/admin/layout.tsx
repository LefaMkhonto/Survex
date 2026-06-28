import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";

// Comma-separated list of admin email addresses stored in env.
// e.g. ADMIN_EMAILS=you@example.com,colleague@example.com
function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();

  const adminEmails = getAdminEmails();
  const userEmail = data.user?.email?.toLowerCase() ?? "";

  if (!data.user || !adminEmails.includes(userEmail)) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-slate-400">
              Survex Admin
            </p>
            <h1 className="text-lg font-semibold text-slate-900">
              Internal dashboard
            </h1>
          </div>
          <nav className="flex items-center gap-2 text-sm">
            <Link
              href="/admin/disputes"
              className="rounded-full px-4 py-2 text-slate-700 hover:bg-slate-100"
            >
              Disputes
            </Link>
            <Link
              href="/dashboard"
              className="rounded-full px-4 py-2 text-slate-500 hover:bg-slate-100"
            >
              ← Business dashboard
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
    </div>
  );
}
