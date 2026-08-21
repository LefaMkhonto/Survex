import Link from "next/link";
import Image from "next/image";
import {
  Shield,
  Package,
  MessageSquare,
  ArrowRight,
  CheckCircle2,
  BarChart2,
  Instagram,
  Users,
  CalendarClock,
  MapPin,
  Zap,
  Scissors,
  Hand,
  Eye,
  Palette,
  Brush,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import MarketingNav from "@/components/common/MarketingNav";
import { TikTokIcon } from "@/components/common/TikTokIcon";
import { Button } from "@/components/ui/button";
import { db } from "@/src/db";
import { profiles, product_cart } from "@/src/db/schema";
import { eq } from "drizzle-orm";

// ── Hero ──────────────────────────────────────────────────────────────────────

function HeroSection({ businessHref }: { businessHref: string }) {
  return (
    <section
      style={{ backgroundColor: "#0f1729" }}
      className="relative overflow-hidden pb-16 lg:pb-20"
    >
      {/* Dot grid background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      {/* Radial glow behind content */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] rounded-full opacity-20 blur-3xl"
        style={{
          background: "radial-gradient(ellipse, #3b82f6 0%, transparent 70%)",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-0">
        <div className="lg:flex lg:items-start lg:gap-12 xl:gap-16">
          {/* Left column: headline + subtext + chips + CTAs */}
          <div className="lg:flex-1 lg:max-w-[580px]">
            {/* Headline */}
            <h1 className="font-sans text-6xl sm:text-7xl lg:text-8xl font-extrabold tracking-tighter leading-[0.9] mb-8">
              <span className="text-white">Get paid.</span>
              <br />
              <span className="bg-gradient-to-r from-blue-400 via-blue-300 to-sky-200 bg-clip-text text-transparent">
                Grow your
              </span>
              <br />
              <span className="text-white">business.</span>
            </h1>

            <p className="text-lg sm:text-xl text-slate-300 mb-10 leading-relaxed">
              List products, send quotes for services, chat with customers — and
              get paid through secure escrow. Funds only release when
              everyone&apos;s happy.
            </p>

            {/* Benefit chips */}
            <div className="flex flex-wrap gap-2 mb-12">
              {[
                "✓ No monthly fee",
                "✓ Products + service quotes",
                "✓ Built-in chat",
                "✓ Secure escrow payments",
                "✓ Business performance analytics",
              ].map((chip) => (
                <span
                  key={chip}
                  className="inline-flex items-center rounded-full bg-white/8 border border-white/12 px-3.5 py-1.5 text-sm text-slate-300"
                >
                  {chip}
                </span>
              ))}
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 mb-16 lg:mb-0">
              <Button
                asChild
                size="lg"
                className="w-full sm:w-auto rounded-full px-8 py-6 text-base font-bold bg-blue-500 hover:bg-blue-400 text-white shadow-xl shadow-blue-500/40 hover:shadow-blue-400/50 ring-2 ring-blue-400/30 hover:ring-blue-300/50 transition-all"
              >
                <Link href={businessHref}>
                  List Your Business — It&apos;s Free →
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                size="lg"
                className="w-full sm:w-auto rounded-full px-8 py-6 text-base text-slate-300 hover:text-white hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all"
              >
                <Link href="#how-it-works">See how it works ↓</Link>
              </Button>
            </div>
          </div>

          {/* Right column: illustration (below heading on mobile, beside on desktop) */}
          <div className="lg:flex-1 mt-12 lg:mt-0">
            {/* ── Mobile: auto-scrolling card strip ── */}
            <style>{`
              @keyframes hero-scroll {
                0%   { transform: translateX(0); }
                100% { transform: translateX(-50%); }
              }
            `}</style>
            <div className="lg:hidden overflow-hidden py-2">
              <div
                className="flex gap-4 min-w-max"
                style={{ animation: "hero-scroll 22s linear infinite" }}
              >
                {/* Cards × 2 for seamless loop */}
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex gap-4">
                    {/* Quote Accepted */}
                    <div className="bg-white rounded-2xl p-4 shadow-xl w-48 border border-slate-100 shrink-0">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span className="text-xs font-semibold text-slate-900">
                          Quote Accepted
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Hair styling — full set
                      </p>
                      <p className="text-lg font-bold text-slate-900 mt-1">
                        R 850.00
                      </p>
                      <div className="mt-2 h-1 rounded-full bg-emerald-100 overflow-hidden">
                        <div className="h-full w-full bg-emerald-400 rounded-full" />
                      </div>
                    </div>
                    {/* New Message */}
                    <div className="bg-white rounded-2xl p-4 shadow-xl w-52 border border-slate-100 shrink-0">
                      <div className="flex items-center gap-2 mb-2.5">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <MessageSquare className="w-3 h-3 text-primary" />
                        </div>
                        <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">
                          New message
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        &ldquo;Can you send me a quote for a full set?&rdquo;
                      </p>
                      <div className="mt-3 flex gap-2">
                        <div className="rounded-lg bg-primary px-2.5 py-1 text-[10px] font-medium text-white">
                          Reply
                        </div>
                        <div className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600">
                          Send Quote
                        </div>
                      </div>
                    </div>
                    {/* Payment Secured */}
                    <div className="bg-white rounded-2xl p-4 shadow-xl w-48 border border-slate-100 shrink-0">
                      <div className="flex items-center gap-2 mb-2">
                        <Shield className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-xs font-semibold text-slate-900">
                          Payment Secured
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Held by TradeSafe escrow
                      </p>
                      <p className="text-lg font-bold text-primary mt-1">
                        R 2,400.00
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Released on delivery ✓
                      </p>
                    </div>
                    {/* Revenue stat */}
                    <div
                      className="rounded-2xl p-4 shadow-xl w-44 overflow-hidden shrink-0"
                      style={{
                        background:
                          "linear-gradient(135deg, #1d4ed8 0%, #2563eb 50%, #3b82f6 100%)",
                      }}
                    >
                      <p className="text-xs text-blue-200 mb-1 font-medium">
                        This month
                      </p>
                      <p className="text-2xl font-extrabold text-white tracking-tight">
                        R 12,450
                      </p>
                      <p className="text-xs text-blue-200 mt-1">
                        from 8 orders
                      </p>
                      <div className="mt-3 flex gap-0.5 items-end h-6">
                        {[40, 60, 45, 80, 65, 90, 75].map((h, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-sm bg-white/30"
                            style={{ height: `${h}%` }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Desktop: overlapping absolute card panel ── */}
            <div className="hidden lg:block relative h-full min-h-[480px] rounded-2xl overflow-hidden border border-white/10 bg-white/[0.03] backdrop-blur-sm">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-transparent to-[#0f1729]/40 pointer-events-none"
              />

              {/* Quote accepted — upper left, shifted inward */}
              <div className="absolute top-[16%] left-[8%] translate-x-6 translate-y-2 rotate-[-2deg] z-20 bg-white rounded-2xl p-4 shadow-2xl w-48 border border-slate-100">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900">
                    Quote Accepted
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Hair styling — full set
                </p>
                <p className="text-lg font-bold text-slate-900 mt-1">
                  R 850.00
                </p>
                <div className="mt-2 h-1 rounded-full bg-emerald-100 overflow-hidden">
                  <div className="h-full w-full bg-emerald-400 rounded-full" />
                </div>
              </div>

              {/* Payment secured — upper right, shifted inward */}
              <div className="absolute top-[8%] right-[6%] -translate-x-6 rotate-[1.5deg] z-10 bg-white rounded-2xl p-4 shadow-2xl w-52 border border-slate-100">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-xs font-semibold text-slate-900">
                    Payment Secured
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Held by TradeSafe escrow
                </p>
                <p className="text-lg font-bold text-primary mt-1">
                  R 2,400.00
                </p>
                <p className="text-[10px] text-slate-400 mt-1">
                  Released on delivery ✓
                </p>
              </div>

              {/* Chat message — lower left, shifted inward */}
              <div className="absolute bottom-[8%] left-[6%] translate-x-6 rotate-[1.5deg] z-10 bg-white rounded-2xl p-4 shadow-2xl w-56 border border-slate-100">
                <div className="flex items-center gap-2 mb-2.5">
                  <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-3 h-3 text-primary" />
                  </div>
                  <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">
                    New message
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  &ldquo;Can you send me a quote for a full set and
                  eyebrows?&rdquo;
                </p>
                <div className="mt-3 flex gap-2">
                  <div className="rounded-lg bg-primary px-2.5 py-1 text-[10px] font-medium text-white">
                    Reply
                  </div>
                  <div className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600">
                    Send Quote
                  </div>
                </div>
              </div>

              {/* Revenue stat — lower right, shifted inward */}
              <div
                className="absolute bottom-[16%] right-[8%] -translate-x-6 -translate-y-2 rotate-[-1.5deg] z-20 rounded-2xl p-4 shadow-2xl w-44 overflow-hidden"
                style={{
                  background:
                    "linear-gradient(135deg, #1d4ed8 0%, #2563eb 50%, #3b82f6 100%)",
                }}
              >
                <p className="text-xs text-blue-200 mb-1 font-medium">
                  This month
                </p>
                <p className="text-2xl font-extrabold text-white tracking-tight">
                  R 12,450
                </p>
                <p className="text-xs text-blue-200 mt-1">from 8 orders</p>
                <div className="mt-3 flex gap-0.5 items-end h-6">
                  {[40, 60, 45, 80, 65, 90, 75].map((h, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-sm bg-white/30"
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Why Sell ──────────────────────────────────────────────────────────────────

function WhySellSection() {
  const benefits = [
    {
      icon: Shield,
      label: "Payments",
      title: "Secure escrow — funds only release when you both agree",
      description:
        "Your customer pays upfront. TradeSafe holds the money securely until you both confirm the deal is done. No fake payment screenshots. No chasing invoices. No chargebacks.",
      extra: (
        <div className="flex flex-wrap items-center gap-2 mt-5 text-xs text-slate-400">
          <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-600">
            Customer pays
          </span>
          <ArrowRight className="w-3 h-3 shrink-0" />
          <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-600">
            Funds held
          </span>
          <ArrowRight className="w-3 h-3 shrink-0" />
          <span className="rounded-full bg-emerald-100 px-3 py-1 font-medium text-emerald-700">
            You get paid
          </span>
        </div>
      ),
    },
    {
      icon: Package,
      label: "Listings",
      title: "Products and services — both in one profile",
      description:
        "Sell physical products with fixed pricing, or offer services and send custom quotes. Customers browse your profile and connect directly.",
      extra: null,
    },
    {
      icon: MessageSquare,
      label: "Communication",
      title: "Built-in chat and quoting — no extra tools",
      description:
        "Every service enquiry starts a conversation. Send itemised quotes in chat. No WhatsApp, no email threads, no separate quoting tool needed.",
      extra: null,
    },
    {
      icon: Users,
      label: "Reach",
      title: "Get access to new customers — not just your existing ones",
      description:
        "Your profile is discoverable to everyone browsing Survex. Show up in front of local customers actively looking for what you sell, beyond who already knows your business.",
      extra: null,
    },
    {
      icon: BarChart2,
      label: "Analytics",
      title: "Business performance analytics — know your numbers",
      description:
        "Track views, revenue, top-performing listings, and customer activity from your dashboard. Make smarter decisions with real data.",
      extra: null,
    },
    {
      icon: CalendarClock,
      label: "Bookings",
      title: "Customers book you — you control the calendar",
      description:
        "Take bookings straight from your profile and set the hours you actually work. Block out the times you're not available and let the diary handle the rest — no double-bookings, no 11pm “are you free Saturday?” messages.",
      extra: null,
    },
    {
      icon: MapPin,
      label: "Local",
      title: "Get found by customers in your area",
      description:
        "Customers search by location and see businesses near them first. You show up where you actually trade — your suburb, your city — not buried under someone three provinces away.",
      extra: null,
    },
    {
      icon: Zap,
      label: "One place",
      title: "Quote, book, pay — all in one place",
      description:
        "Enquiry to quote to booking to payment, in a single thread. No back-and-forth across three apps, no chasing a deposit, no wondering if the EFT actually landed.",
      extra: null,
    },
  ];

  return (
    <section className="bg-white py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-16 max-w-xl">
          <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-4">
            For sellers
          </p>
          <h2 className="font-sans text-4xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-tight mb-4">
            Everything your business needs.{" "}
            <span className="text-slate-400">Nothing it doesn&apos;t.</span>
          </h2>
          <p className="text-lg text-slate-500">
            Built specifically for South African small businesses.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {benefits.map((b) => (
            <div
              key={b.title}
              className="group rounded-2xl border border-slate-200 bg-white p-7 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200"
            >
              <div className="flex items-center gap-3 mb-5">
                <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/8 group-hover:bg-primary/15 transition-colors">
                  <b.icon className="w-5 h-5 text-primary" />
                </div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
                  {b.label}
                </span>
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-2 leading-snug">
                {b.title}
              </h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                {b.description}
              </p>
              {b.extra}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── For Customers ─────────────────────────────────────────────────────────────

function ForCustomersSection() {
  const points = [
    {
      icon: CheckCircle2,
      title: "Buy from verified local businesses",
      description:
        "Every seller on Survex is onboarded and verified. Browse real businesses offering real products and services near you.",
    },
    {
      icon: Shield,
      title: "Your money is protected — always",
      description:
        "Your payment is held securely and only released to the seller once you confirm you're happy. If something goes wrong, your funds are not gone.",
    },
    {
      icon: MessageSquare,
      title: "Chat and get a quote before you commit",
      description:
        "For services, message the business directly, get a quote, and agree on scope before any money changes hands.",
    },
    {
      icon: CalendarClock,
      title: "Book in a few taps — at a time that suits you",
      description:
        "See when a business is actually available and book the slot you want. No phone tag, no waiting on a reply just to find out if they're free.",
    },
  ];

  return (
    <section className="bg-slate-50 py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-16 max-w-xl">
          <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-4">
            For customers
          </p>
          <h2 className="font-sans text-4xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-tight mb-4">
            Buy local. <span className="text-slate-400">Buy protected.</span>
          </h2>
          <p className="text-lg text-slate-500">
            Survex protects buyers and sellers equally.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {points.map((p) => (
            <div
              key={p.title}
              className="rounded-2xl border border-slate-200 bg-white p-7 hover:border-slate-300 hover:shadow-md transition-all duration-200"
            >
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-slate-100 mb-5">
                <p.icon className="w-5 h-5 text-slate-600" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-2 leading-snug">
                {p.title}
              </h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                {p.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Button
            asChild
            size="lg"
            variant="outline"
            className="rounded-full px-8 text-base font-semibold border-slate-300 hover:border-primary hover:text-primary transition-colors"
          >
            <Link href="/browse">Browse businesses near you →</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

// ── Popular Categories ────────────────────────────────────────────────────────

/**
 * Presentation-only category focus. The ordering is hardcoded rather than read
 * from the `categories` table because that table has no display-order column
 * and `/api/categories` returns rows unordered — there is no way to express
 * "beauty leads" in the data as it stands.
 *
 * Tiles link to /browse?category=<label>. The browse API resolves that against
 * the categories table by value *or* label (case-insensitive), so these links
 * are written against the label a visitor actually sees and do not need to
 * track slug changes. A label with no matching row filters to nothing and the
 * browse page says so, rather than silently listing every business.
 *
 * The five featured tiles are finer-grained than the business-level taxonomy —
 * a business picks categories like "Personal & Lifestyle", not "Nails" — so
 * each tile maps to the closest real category via `category` below.
 */
function PopularCategoriesSection() {
  // Category values below are the real `categories.value` slugs, not labels.
  // A slug is the stable identifier: labels are display copy and have already
  // needed correcting once (drizzle/0030, 0031), while the slugs cannot change
  // without rewriting every businesses.category array. The browse API also
  // accepts labels, but linking by value avoids depending on that.
  //
  // Note the slugs themselves still read "automative" — that misspelling is
  // deliberately left in place for the same reason.
  const featured = [
    {
      icon: Scissors,
      label: "Hair & Braiding",
      examples: "Braids, weaves, locs, blowouts",
      category: "hairservices",
    },
    {
      icon: Hand,
      label: "Nails",
      examples: "Gels, acrylics, fills, art",
      category: "personallifestyle",
    },
    {
      icon: Eye,
      label: "Lashes & Brows",
      examples: "Extensions, lifts, tints, shaping",
      category: "personallifestyle",
    },
    {
      icon: Palette,
      label: "Makeup & Skincare",
      examples: "Bridal, events, facials",
      category: "beautyskincare",
    },
    {
      icon: Brush,
      label: "Barbering",
      examples: "Cuts, fades, beard trims",
      category: "hairservices",
    },
  ];

  // Every remaining category, so nothing is unreachable from the home page.
  // Labels are spelled correctly here even where the database is not — the
  // link is by value, so display copy and routing stay independent.
  const alsoOnServices = [
    { label: "Home Services", category: "homeservices" },
    { label: "Professional Services", category: "professionalservices" },
    { label: "Health & Wellness Services", category: "healthwelsenessservices" },
    { label: "Food & Catering", category: "foodcatering" },
    { label: "Event & Party Services", category: "eventservices" },
    { label: "Creative Services", category: "creativeservice" },
    { label: "Education & Training", category: "educationtraining" },
    { label: "Tech & IT Services", category: "techservices" },
    { label: "Specialized Trades", category: "specializedtrades" },
    { label: "Automotive Services", category: "automativeservices" },
    { label: "Gardening Services", category: "gardeningservices" },
    { label: "Delivery & Logistics", category: "deliverylogistic" },
    { label: "Pet Services", category: "petservices" },
  ];

  const alsoOnProducts = [
    { label: "Fashion & Apparel", category: "fashionapparel" },
    { label: "Health & Wellness", category: "healthwellness" },
    { label: "Home & Decor", category: "homedecor" },
    { label: "Handmade & Crafts", category: "handmadecrafts" },
    { label: "Food Products", category: "foodproducts" },
    { label: "Tech & Digital Products", category: "techdigitalproducts" },
    { label: "Sports & Outdoor Gear", category: "sportsoutdoor" },
    { label: "Books & Media", category: "booksmedia" },
    { label: "Comics & Gaming", category: "comicsgaming" },
    { label: "Plants & Gardening", category: "plantsgardening" },
    { label: "Event & Party Products", category: "eventproducts" },
    { label: "Automotive Products", category: "automativeproduct" },
    { label: "Pet Products", category: "petproducts" },
  ];

  const browseHref = (category: string) =>
    `/browse?category=${encodeURIComponent(category)}`;

  return (
    <section className="bg-white py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-16 max-w-xl">
          <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-4">
            Popular on Survex
          </p>
          <h2 className="font-sans text-4xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-tight mb-4">
            Beauty and grooming,{" "}
            <span className="text-slate-400">booked properly.</span>
          </h2>
          <p className="text-lg text-slate-500">
            Hair, nails, lashes and brows — find someone near you, see what
            they charge, and book the slot you want.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {featured.map((cat) => (
            <Link
              key={cat.label}
              href={browseHref(cat.category)}
              className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200"
            >
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/8 group-hover:bg-primary/15 transition-colors mb-4">
                <cat.icon className="w-5 h-5 text-primary" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mb-1 leading-snug">
                {cat.label}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {cat.examples}
              </p>
            </Link>
          ))}
        </div>

        <div className="mt-10 pt-8 border-t border-slate-200 space-y-6">
          {[
            { heading: "More services", items: alsoOnServices },
            { heading: "Products", items: alsoOnProducts },
          ].map((group) => (
            <div key={group.heading}>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">
                {group.heading}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {group.items.map((item) => (
                  <Link
                    key={item.category + item.label}
                    href={browseHref(item.category)}
                    className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm text-slate-600 hover:border-primary/30 hover:text-primary hover:bg-white transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}

          <Link
            href="/browse"
            className="inline-flex items-center text-sm font-semibold text-primary hover:underline"
          >
            Browse all businesses →
          </Link>
        </div>
      </div>
    </section>
  );
}

// ── How It Works ──────────────────────────────────────────────────────────────

function HowItWorksSection() {
  const steps = [
    {
      number: "01",
      title: "List",
      description:
        "Add your products or services in minutes. No technical skills needed.",
    },
    {
      number: "02",
      title: "Connect",
      description:
        "Chat with customers and send quotes directly in the conversation.",
    },
    {
      number: "03",
      title: "Get paid",
      description:
        "Customer pays into secure escrow. Released to you on delivery confirmation.",
    },
    {
      number: "04",
      title: "Grow",
      description:
        "Track your sales, revenue, and customer activity from your dashboard.",
    },
  ];

  return (
    <section id="how-it-works" className="bg-slate-50 py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-16 text-center">
          <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-4">
            The process
          </p>
          <h2 className="font-sans text-4xl sm:text-5xl font-bold text-slate-900 tracking-tight mb-4">
            From listing to paid — in four steps.
          </h2>
          <p className="text-lg text-slate-500">Simple by design.</p>
        </div>

        <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Connecting line — desktop only */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-7 left-[calc(12.5%+2rem)] right-[calc(12.5%+2rem)] h-px bg-gradient-to-r from-slate-200 via-primary/30 to-slate-200"
          />

          {steps.map((step, i) => (
            <div
              key={step.number}
              className="relative flex flex-col items-center text-center group"
            >
              <div className="relative z-10 mb-6">
                <div className="w-14 h-14 rounded-full border-2 border-slate-200 bg-white flex items-center justify-center text-sm font-bold text-slate-400 group-hover:border-primary group-hover:text-primary transition-colors shadow-sm">
                  {step.number}
                </div>
                {i < steps.length - 1 && (
                  <div className="lg:hidden absolute top-1/2 left-full w-8 h-px bg-slate-200 -translate-y-1/2" />
                )}
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-slate-500 leading-relaxed max-w-[180px]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Founding Seller ───────────────────────────────────────────────────────────

function FoundingSellerSection({ businessHref }: { businessHref: string }) {
  return (
    <section
      style={{ backgroundColor: "#0f1729" }}
      className="relative py-24 overflow-hidden"
    >
      {/* Amber radial glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-15"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 100%, #f59e0b 0%, transparent 70%)",
        }}
      />
      {/* Dot grid */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative max-w-3xl mx-auto px-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 border border-amber-400/30 px-5 py-2 text-sm font-semibold text-amber-300 mb-8">
          Founding Seller Programme
        </div>

        <h2 className="font-sans text-4xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight mb-6">
          We&apos;re recruiting our{" "}
          <span className="bg-gradient-to-r from-amber-300 to-amber-100 bg-clip-text text-transparent">
            founding cohort.
          </span>
        </h2>

        <p className="text-lg text-slate-300 mb-6 leading-relaxed max-w-xl mx-auto">
          Survex is building South Africa&apos;s SME marketplace. The first
          businesses to join will help shape the platform — and receive benefits
          that won&apos;t be available later.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-10">
          {[
            "Early access to AI business improvement tools",
            "Priority marketing exposure on the platform",
          ].map((item) => (
            <div
              key={item}
              className="rounded-full border border-amber-400/25 bg-amber-400/10 px-5 py-2.5 text-sm text-amber-200"
            >
              {item}
            </div>
          ))}
        </div>

        <Button
          asChild
          size="lg"
          className="rounded-full px-10 text-base font-semibold shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 transition-shadow"
        >
          <Link href={businessHref}>Apply as a Founding Seller →</Link>
        </Button>
      </div>
    </section>
  );
}

// ── Footer ────────────────────────────────────────────────────────────────────

const socialLinks = [
  {
    name: "Instagram",
    href: "https://www.instagram.com/survex.co.za/",
    Icon: Instagram,
  },
  {
    name: "TikTok",
    href: "https://www.tiktok.com/@survex.co.za",
    Icon: TikTokIcon,
  },
];

function FooterSection({
  businessHref,
  customerHref,
}: {
  businessHref: string;
  customerHref: string;
}) {
  return (
    <footer className="bg-slate-950">
      {/* CTA block */}
      <div className="max-w-4xl mx-auto px-4 py-24 text-center border-b border-white/5">
        <h2 className="font-sans text-4xl sm:text-5xl font-bold text-white tracking-tight mb-4">
          Ready to list your business?
        </h2>
        <p className="text-slate-400 mb-10 text-lg max-w-md mx-auto">
          Join Survex — South Africa&apos;s marketplace built for small
          businesses.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <Button
            asChild
            size="lg"
            className="rounded-full px-10 text-base font-semibold shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-shadow"
          >
            <Link href={businessHref}>List Your Business — It&apos;s Free</Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="lg"
            className="rounded-full px-8 text-base text-slate-400 hover:text-white hover:bg-white/8 border border-white/8 hover:border-white/15 transition-all"
          >
            <Link href={customerHref}>Browse as a customer →</Link>
          </Button>
        </div>
      </div>

      {/* Footer bar */}
      <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col sm:flex-row justify-between items-center gap-6 text-sm text-slate-500">
        <div className="flex items-center gap-2">
          <Image
            src="/survex_logo.png"
            alt="Survex"
            width={80}
            height={24}
            className="h-6 w-auto brightness-0 invert opacity-70"
          />
        </div>
        <p>© 2026 Survex. Built for South African small businesses.</p>
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
          <div className="flex gap-6">
            <Link
              href="/browse"
              className="hover:text-slate-300 transition-colors"
            >
              Browse
            </Link>
            <Link
              href="/terms"
              className="hover:text-slate-300 transition-colors"
            >
              Terms
            </Link>
            <Link
              href="/privacy-policy"
              className="hover:text-slate-300 transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              href="/cookie-policy"
              className="hover:text-slate-300 transition-colors"
            >
              Cookie Policy
            </Link>
          </div>
          <div className="flex items-center gap-3">
            {socialLinks.map(({ name, href, Icon }) => (
              <a
                key={name}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visit Survex on ${name}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-slate-400 transition hover:border-white/30 hover:text-white hover:-translate-y-0.5"
              >
                <Icon className="h-4 w-4" />
                <span className="sr-only">{name}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let customerHref = "/sign-up";
  let businessHref = "/sign-up";
  let isCustomer = false;
  let cartCount = 0;

  if (user) {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore
      .getAll()
      .map((cookie) => `${cookie.name}=${cookie.value}`)
      .join("; ");

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const response = await fetch(`${baseUrl}/api/home/status`, {
      headers: { Cookie: cookieHeader },
      cache: "no-store",
    });

    if (response.ok) {
      const payload = await response.json();
      customerHref = payload.customerHref || customerHref;
      businessHref = payload.businessHref || businessHref;
    }

    // Fetch profile to check customer_onboarded and cart count
    const [profile, cartItems] = await Promise.all([
      db.query.profiles.findFirst({
        where: eq(profiles.id, user.id),
        columns: { customer_onboarded: true },
      }),
      db.query.product_cart.findMany({
        where: eq(product_cart.profile_id, user.id),
      }),
    ]);

    isCustomer = Boolean(profile?.customer_onboarded);
    cartCount = cartItems.length;
  }

  return (
    <div className="min-h-screen">
      <MarketingNav
        isAuthenticated={Boolean(user)}
        showCart={isCustomer}
        cartCount={cartCount}
      />
      <HeroSection businessHref={businessHref} />
      <WhySellSection />
      <ForCustomersSection />
      <PopularCategoriesSection />
      <HowItWorksSection />
      <FoundingSellerSection businessHref={businessHref} />
      <FooterSection businessHref={businessHref} customerHref={customerHref} />
    </div>
  );
}
