"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Home, ShoppingBag, ShoppingCart, Search, Settings,
  UtensilsCrossed, MessageSquare, FileText, ReceiptText,
  Flag, BarChart3, Wallet, ArrowLeft, Compass,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import SignOutButton from "@/components/dashboard/SignOutButton";
import { cn } from "@/lib/utils";

const ICON_MAP = {
  home: Home,
  orders: ShoppingBag,
  cart: ShoppingCart,
  browse: Search,
  account: Settings,
  menu: UtensilsCrossed,
  chats: MessageSquare,
  forms: FileText,
  quotes: ReceiptText,
  milestones: Flag,
  analytics: BarChart3,
  settings: Settings,
  wallet: Wallet,
} as const;

type IconKey = keyof typeof ICON_MAP;

export interface NavItem {
  href: string;
  label: string;
  icon: IconKey;
}

interface SidebarProps {
  navItems: readonly NavItem[];
  businessName?: string;
  email?: string;
  logoUrl?: string;
  onNavClick?: () => void;
  onStartTour?: () => void;
}

export default function Sidebar({
  navItems,
  businessName,
  email,
  logoUrl,
  onNavClick,
  onStartTour,
}: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col h-screen shrink-0">
      {/* Business / User Info */}
      <div className="p-6">
        <Link
          href="/"
          onClick={onNavClick}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Survex
        </Link>
        <div className="flex items-center gap-3">
          {logoUrl ? (
            <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0">
              <Image
                src={logoUrl}
                alt={businessName ?? "Logo"}
                fill
                sizes="40px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <span className="text-primary font-semibold text-sm">
                {(businessName ?? "S").charAt(0).toUpperCase()}
              </span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-sm text-slate-900 truncate">
              {businessName ?? "Survex"}
            </h2>
            {email && (
              <p className="text-xs text-slate-500 truncate">{email}</p>
            )}
          </div>
        </div>
      </div>

      <Separator />

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            item.href === "/dashboard" || item.href === "/customer-dashboard"
              ? pathname === item.href
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              data-tour={`nav-${item.icon}`}
              onClick={onNavClick}
              className={cn(
                "flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors",
                isActive
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              {(() => { const Icon = ICON_MAP[item.icon]; return <Icon className="h-5 w-5 shrink-0" />; })()}
              {item.label}
            </Link>
          );
        })}
      </nav>

      <Separator />

      {/* Sign Out */}
      <div className="p-4 space-y-1">
        {onStartTour && (
          <button
            type="button"
            onClick={() => {
              onNavClick?.();
              onStartTour();
            }}
            className="flex w-full items-center gap-3 px-3 py-2 min-h-10 text-sm font-medium rounded-lg text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <Compass className="h-5 w-5 shrink-0" />
            Take the tour
          </button>
        )}
        <SignOutButton />
      </div>
    </aside>
  );
}
