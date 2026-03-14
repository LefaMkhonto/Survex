import Link from "next/link";
import { ArrowRight, Store, ShoppingBag, Users, Globe } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      {/* Header / Navigation */}
      <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Store className="w-6 h-6 text-blue-600" />
            <span className="text-xl font-bold">Survex</span>
          </div>
          <Link
            href="/login"
            className="text-sm font-medium text-gray-600 hover:text-gray-900"
          >
            Sign In
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="text-5xl sm:text-6xl font-bold mb-6 text-gray-900">
          Connect with{" "}
          <span className="bg-linear-to-r from-blue-600 to-blue-800 bg-clip-text text-transparent">
            Local Businesses
          </span>
        </h1>
        <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
          Discover amazing products and services from businesses near you. Support local creators and find exactly what you need.
        </p>
      </section>

      {/* Features Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-6 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition">
            <Globe className="w-8 h-8 text-blue-600 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Discover Local</h3>
            <p className="text-gray-600">
              Browse a curated collection of local businesses offering products and services in your area.
            </p>
          </div>

          <div className="p-6 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition">
            <ShoppingBag className="w-8 h-8 text-blue-600 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Easy Shopping</h3>
            <p className="text-gray-600">
              Browse menus, check availability, and place orders directly from your favorite businesses.
            </p>
          </div>

          <div className="p-6 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition">
            <Users className="w-8 h-8 text-blue-600 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Support Local</h3>
            <p className="text-gray-600">
              Every purchase supports small businesses and entrepreneurs in your community.
            </p>
          </div>
        </div>
      </section>

      {/* CTA Section - Role Selection */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-4">Get Started Today</h2>
          <p className="text-gray-600">
            Choose your role to create an account and start exploring or selling
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto">
          {/* Customer Card */}
          <Link href="/sign-up">
            <div className="group p-8 rounded-2xl border-2 border-gray-200 hover:border-blue-500 hover:shadow-lg transition cursor-pointer bg-white">
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-blue-100 group-hover:bg-blue-200 transition mb-4">
                <ShoppingBag className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="text-2xl font-bold mb-2">I'm a Customer</h3>
              <p className="text-gray-600 mb-6">
                Browse local businesses, discover products and services, and make purchases with ease.
              </p>
              <div className="flex items-center gap-2 text-blue-600 font-semibold group-hover:gap-3 transition-all">
                <span>Start Shopping</span>
                <ArrowRight className="w-5 h-5" />
              </div>
            </div>
          </Link>

          {/* Business Owner Card */}
          <Link href="/sign-up">
            <div className="group p-8 rounded-2xl border-2 border-gray-200 hover:border-green-500 hover:shadow-lg transition cursor-pointer bg-white">
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-green-100 group-hover:bg-green-200 transition mb-4">
                <Store className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="text-2xl font-bold mb-2">I'm a Business Owner</h3>
              <p className="text-gray-600 mb-6">
                Set up your store, manage your menu, and connect with customers in your community.
              </p>
              <div className="flex items-center gap-2 text-green-600 font-semibold group-hover:gap-3 transition-all">
                <span>Start Selling</span>
                <ArrowRight className="w-5 h-5" />
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-50 border-t border-gray-200 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-center text-gray-600">
          <p>&copy; 2026 Survex. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
