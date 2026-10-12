import Link from "next/link";
import { Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import MarketingNav from "@/components/common/MarketingNav";
import Footer from "@/components/common/Footer";

/** Shown to customers when a store has nothing they can buy yet. */
export default function StoreNotReady({ name }: { name: string }) {
  return (
    <>
      <MarketingNav />
      <main className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100">
          <Store className="h-8 w-8 text-slate-400" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {name}
        </h1>
        <p className="mt-2 text-lg font-medium text-slate-700">
          This store is still being set up
        </p>
        <p className="mt-1 text-slate-500">Check back soon.</p>
        <Button asChild className="mt-6 rounded-xl">
          <Link href="/browse">Browse other businesses</Link>
        </Button>
      </main>
      <Footer />
    </>
  );
}
