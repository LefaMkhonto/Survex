import { Search, AlertCircle } from "lucide-react";
import Link from "next/link";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import { ilike } from "drizzle-orm";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Browse Businesses",
};

interface BusinessCardProps {
  name: string;
  category: string[];
  description: string;
  logo_url: string;
}

function BusinessCard({
  name,
  category,
  description,
  logo_url,
}: BusinessCardProps) {
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition bg-white group">
        {/* Logo Section */}
        {logo_url ? (
          <div className="w-full h-40 bg-gray-100 flex items-center justify-center overflow-hidden">
            <img
              src={logo_url}
              alt={name}
              className="w-full h-full object-cover group-hover:scale-105 transition"
            />
          </div>
        ) : (
          <div className="w-full h-40 bg-linear-to-br from-blue-50 to-blue-100 flex items-center justify-center">
            <span className="text-blue-300 text-4xl font-bold">
              {name.charAt(0).toUpperCase()}
            </span>
          </div>
        )}

        {/* Content Section */}
        <div className="p-4">
          <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition mb-2">
            {name}
          </h3>

          {/* Category Badges */}
          {category && category.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {category.slice(0, 2).map((cat, idx) => (
                <span
                  key={idx}
                  className="inline-block text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded"
                >
                  {cat}
                </span>
              ))}
              {category.length > 2 && (
                <span className="inline-block text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
                  +{category.length - 2}
                </span>
              )}
            </div>
          )}

          {/* Description */}
          <p className="text-sm text-gray-600 line-clamp-2">
            {description || "Discover our products and services"}
          </p>
        </div>

        {/* View Button */}
        <div className="px-4 pb-4">
          <div className="w-full bg-gray-100 text-gray-600 py-2 px-4 rounded-lg text-sm font-medium text-center">
            Business Profile
          </div>
        </div>
      </div>
    
  );
}

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const query = params.q || "";

  let businessesList: any[] = [];

  try {
    if (query.trim()) {
      businessesList = await db
        .select()
        .from(businesses)
        .where(ilike(businesses.name, `%${query}%`))
        .limit(50);
    } else {
      businessesList = await db.select().from(businesses).limit(50);
    }
  } catch (error) {
    console.error("Error fetching businesses:", error);
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-blue-600">
            Survex
          </Link>
          <nav className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Dashboard
            </Link>
            <Link
              href="/login"
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Sign In
            </Link>
          </nav>
        </div>
      </header>

      {/* Info Banner */}
      <div className="bg-blue-50 border-b border-blue-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center gap-2 text-sm text-blue-800">
            <AlertCircle className="w-4 h-4" />
            <span>Sign in to your account to make purchases and transactions</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Search Section */}
        <div className="mb-12">
          <h1 className="text-3xl font-bold mb-6">Browse Businesses</h1>

          <form method="GET" className="flex gap-2 mb-8">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                name="q"
                defaultValue={query}
                placeholder="Search businesses by name..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition"
            >
              Search
            </button>
          </form>
        </div>

        {/* Results */}
        {businessesList.length > 0 ? (
          <>
            <p className="text-gray-600 mb-6">
              Found {businessesList.length} business
              {businessesList.length !== 1 ? "es" : ""}
              {query && ` matching "${query}"`}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {businessesList.map((business) => (
                <BusinessCard
                  key={business.id}
                  name={business.name}
                  category={business.category || []}
                  description={business.description}
                  logo_url={business.logo_url}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-100 mb-4">
              <Search className="w-6 h-6 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No businesses found
            </h3>
            <p className="text-gray-600">
              {query
                ? `Try searching with different keywords`
                : `Start by searching for a business`}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
