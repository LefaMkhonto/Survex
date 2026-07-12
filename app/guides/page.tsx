// app/guides/page.tsx
import Link from "next/link";
import {
  ShoppingBag,
  Briefcase,
  PackageCheck,
  Wrench,
  MessageSquare,
  Scale,
  Wallet,
} from "lucide-react";
import MarketingNav from "@/components/common/MarketingNav";

export const metadata = {
  title: "How Survex works — Guides",
  description:
    "Step-by-step guides for buyers and sellers on Survex — from listing your first product to resolving a dispute.",
};

const GUIDES = [
  {
    href: "/guides/listing-a-product",
    icon: ShoppingBag,
    eyebrow: "For sellers · Products",
    title: "Listing a product",
    description:
      "Create a product section, add listings with pricing and customisations, and go live on the marketplace.",
  },
  {
    href: "/guides/listing-a-service",
    icon: Briefcase,
    eyebrow: "For sellers · Services",
    title: "Listing a service",
    description:
      "Set up a service listing, attach an intake form, and receive your first enquiry.",
  },
  {
    href: "/guides/buying-a-product",
    icon: PackageCheck,
    eyebrow: "For buyers · Products",
    title: "Buying a product",
    description:
      "Browse listings, add to cart, pay through escrow, and confirm delivery to release funds.",
  },
  {
    href: "/guides/requesting-a-quote",
    icon: MessageSquare,
    eyebrow: "For buyers · Services",
    title: "Requesting a quote & paying by milestone",
    description:
      "Message a service provider, review their quote, and pay in stages with escrow protection.",
  },
  {
    href: "/guides/delivering-a-service",
    icon: Wrench,
    eyebrow: "For sellers · Services",
    title: "Delivering a service",
    description:
      "Send a quote, work through milestones, mark work delivered, and receive payment.",
  },
  {
    href: "/guides/disputes-and-arbitration",
    icon: Scale,
    eyebrow: "For buyers & sellers",
    title: "Disputes & arbitration",
    description:
      "What to do when something goes wrong — raise a dispute, respond as a seller, or go to arbitration.",
  },
  {
    href: "/guides/withdrawing-funds",
    icon: Wallet,
    eyebrow: "For buyers & sellers · Finances",
    title: "Withdrawing funds",
    description:
      "How to withdraw income or refunds from the Finances tab, including bank details and the withdrawal fee.",
  },
];

export default function GuidesIndexPage() {
  return (
    <>
      <MarketingNav />
      <div className="max-w-3xl mx-auto px-4 py-12">
        <header className="mb-10 border-b border-border pb-8">
          <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-2">
            Help & guides
          </p>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight leading-tight">
            How Survex works
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Everything you need to know about buying, selling, and staying
            protected on Survex — from your first listing to handling a dispute.
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {GUIDES.map(({ href, icon: Icon, eyebrow, title, description }) => (
            <Link
              key={href}
              href={href}
              className="group rounded-xl border border-slate-200 bg-white p-6
                         hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5
                         transition-all duration-200 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/8 group-hover:bg-primary/15 transition-colors">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <span className="text-xs text-slate-400">{eyebrow}</span>
              </div>
              <div>
                <p className="font-semibold text-slate-900 mb-1">{title}</p>
                <p className="text-sm text-slate-500 leading-relaxed">{description}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
