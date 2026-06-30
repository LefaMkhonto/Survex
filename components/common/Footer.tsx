import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          <div>
            <p className="text-sm font-semibold text-slate-900 mb-3">Survex</p>
            <p className="text-xs text-slate-500 leading-relaxed">
              South Africa&apos;s SME marketplace. Discover local businesses,
              order products, and book services — all in one place.
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900 mb-3">
              Explore
            </p>
            <ul className="space-y-2 text-xs text-slate-500">
              <li>
                <Link href="/browse" className="hover:text-slate-900 transition">
                  Browse businesses
                </Link>
              </li>
              <li>
                <Link href="/guides" className="hover:text-slate-900 transition">
                  Seller guides
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900 mb-3">
              Account
            </p>
            <ul className="space-y-2 text-xs text-slate-500">
              <li>
                <Link href="/login" className="hover:text-slate-900 transition">
                  Sign in
                </Link>
              </li>
              <li>
                <Link
                  href="/register"
                  className="hover:text-slate-900 transition"
                >
                  Create account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-slate-400">
            &copy; {new Date().getFullYear()} Survex. All rights reserved.
          </p>
          <p className="text-xs text-slate-400">Built for South African SMEs</p>
        </div>
      </div>
    </footer>
  );
}
