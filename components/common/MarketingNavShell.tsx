"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/actions/sign-out";

interface MarketingNavShellProps {
  resolvedAuth: boolean;
  showCart?: boolean;
  isCustomer?: boolean;
  cartCount?: number;
}

export default function MarketingNavShell({
  resolvedAuth,
  showCart = false,
  isCustomer = false,
  cartCount = 0,
}: MarketingNavShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = [
    { label: "Browse", href: "/browse" },
    ...(resolvedAuth
      ? [
          { label: "Customer Dashboard", href: "/customer-dashboard" },
          { label: "Business Dashboard", href: "/dashboard" },
          ...(showCart && isCustomer
            ? [{ label: "Cart", href: "/customer-dashboard/cart", cartCount }]
            : []),
        ]
      : [{ label: "Sign In", href: "/login" }]),
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <Image src="/survex_logo.png" alt="Survex" width={100} height={32} className="h-8 w-auto" />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1">
          {links.map((link) => (
            <Button
              key={link.href}
              variant="ghost"
              asChild
              className="rounded-full text-sm font-normal text-slate-600"
            >
              <Link href={link.href} className="flex items-center gap-1.5">
                {link.label}
                {"cartCount" in link && (link.cartCount ?? 0) > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-white">
                    {(link.cartCount ?? 0) > 99 ? "99+" : link.cartCount}
                  </span>
                )}
              </Link>
            </Button>
          ))}
          {resolvedAuth ? (
            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                className="rounded-full text-sm font-normal text-slate-600"
              >
                Sign Out
              </Button>
            </form>
          ) : (
            <Button asChild className="rounded-full text-sm">
              <Link href="/sign-up">Sign Up</Link>
            </Button>
          )}
        </nav>

        {/* Mobile burger */}
        <button
          className="md:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-700 transition-colors"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white shadow-lg">
          <nav className="flex flex-col px-4 py-2">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center gap-2 py-3.5 text-sm font-medium text-slate-700 hover:text-slate-900 border-b border-slate-100 last:border-0"
                onClick={() => setMobileOpen(false)}
              >
                {link.label}
                {"cartCount" in link && (link.cartCount ?? 0) > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-white">
                    {(link.cartCount ?? 0) > 99 ? "99+" : link.cartCount}
                  </span>
                )}
              </Link>
            ))}
            {resolvedAuth ? (
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="w-full text-left py-3.5 text-sm font-medium text-slate-700 hover:text-slate-900"
                >
                  Sign Out
                </button>
              </form>
            ) : (
              <Link
                href="/sign-up"
                className="py-3.5 text-sm font-semibold text-primary hover:text-primary/80"
                onClick={() => setMobileOpen(false)}
              >
                Sign Up
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
