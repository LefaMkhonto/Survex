"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X, ArrowLeft } from "lucide-react";
import Sidebar, { type NavItem } from "@/components/dashboard/Sidebar";
import SellerTour from "@/components/dashboard/SellerTour";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  children: React.ReactNode;
  navItems: readonly NavItem[];
  businessName?: string;
  email?: string;
  logoUrl?: string;
  tour?: boolean;
}

export default function DashboardShell({
  children,
  navItems,
  businessName,
  email,
  logoUrl,
  tour,
}: DashboardShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tourRunning, setTourRunning] = useState(false);
  // Seller-only: auto-enabled when the nav includes the seller Menu page.
  const tourEnabled = tour ?? navItems.some((i) => i.href === "/dashboard/menu");

  useEffect(() => {
    document.body.classList.toggle("overflow-hidden", drawerOpen);
    return () => { document.body.classList.remove("overflow-hidden"); };
  }, [drawerOpen]);

  return (
    <div className="flex h-screen bg-slate-50">
      {/* Mobile top bar — only visible below lg */}
      <header className="lg:hidden fixed top-0 inset-x-0 h-14 bg-white border-b border-slate-200 z-40 flex items-center px-4 gap-3">
        <button
          onClick={() => setDrawerOpen(true)}
          className="p-2 rounded-lg hover:bg-slate-100 text-slate-700 shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="font-semibold text-sm text-slate-900 truncate flex-1">
          {businessName ?? "Survex"}
        </span>
        <Link
          href="/"
          className="p-2 rounded-lg hover:bg-slate-100 text-slate-700 shrink-0"
          aria-label="Back to Survex home"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
      </header>

      {/* Backdrop — covers content when drawer is open on mobile */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/40 z-40"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar: always visible on desktop, slide-in drawer on mobile */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50",
          "transition-transform duration-200 ease-in-out",
          "lg:static lg:translate-x-0 lg:z-auto",
          drawerOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        {/* Close button — mobile drawer only */}
        <button
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden absolute top-3 right-3 z-10 p-2 rounded-lg hover:bg-slate-100 text-slate-500"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>

        <Sidebar
          navItems={navItems}
          businessName={businessName}
          email={email}
          logoUrl={logoUrl}
          onNavClick={() => setDrawerOpen(false)}
          onStartTour={tourEnabled ? () => setTourRunning(true) : undefined}
        />
      </div>

      {/* Main content — offset top on mobile to clear the fixed header */}
      <main className="flex-1 overflow-auto pt-14 lg:pt-0">
        {children}
      </main>

      {tourEnabled && (
        <SellerTour
          running={tourRunning}
          onRunningChange={setTourRunning}
          setDrawerOpen={setDrawerOpen}
        />
      )}
    </div>
  );
}
