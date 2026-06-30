"use client";

import { useEffect, useState } from "react";
import { Search, AlertCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Footer from "@/components/common/Footer";

interface BrowsePageClientProps {
  initialQuery: string;
  isAuthenticated: boolean;
  isCustomer?: boolean;
  isBusinessOwner?: boolean;
  cartCount?: number;
}

interface Business {
  id: string;
  name: string;
  category: string[];
  categoryLabels?: string[];
  description: string;
  logo_url: string;
}

interface BusinessesResponse {
  businesses: Business[];
}

interface BusinessCardProps {
  id: string;
  name: string;
  category: string[];
  description: string;
  logo_url: string;
}

function BusinessCard({
  id,
  name,
  category,
  description,
  logo_url,
}: BusinessCardProps) {
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const hasLogo = Boolean(logo_url) && !logoLoadFailed;

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden hover:shadow-md transition group">
      {hasLogo ? (
        <div className="w-full h-40 bg-slate-100 flex items-center justify-center overflow-hidden">
          <img
            src={logo_url}
            alt={name}
            onError={() => setLogoLoadFailed(true)}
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

      <div className="p-4">
        <h3 className="text-lg font-semibold text-slate-900 group-hover:text-primary transition mb-2">
          {name}
        </h3>

        {category.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {category.slice(0, 2).map((cat) => (
              <span
                key={cat}
                className="inline-block text-xs bg-primary/10 text-primary px-2 py-1 rounded-md"
              >
                {cat}
              </span>
            ))}
            {category.length > 2 && (
              <span className="inline-block text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded-md">
                +{category.length - 2}
              </span>
            )}
          </div>
        )}

        <p className="text-sm text-slate-600 line-clamp-2">
          {description || "Discover our products and services"}
        </p>
      </div>

      <div className="px-4 pb-4">
        <Button asChild className="w-full">
          <Link href={`/browse/${id}`}>View Business</Link>
        </Button>
      </div>
    </div>
  );
}

export default function BrowsePageClient({
  initialQuery,
  isAuthenticated,
  isCustomer = false,
  isBusinessOwner = false,
  cartCount = 0,
}: BrowsePageClientProps) {
  const [businessesForDisplay, setBusinessesForDisplay] = useState<Business[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const fetchBusinesses = async () => {
      setIsLoading(true);
      setFetchError("");

      try {
        const search = new URLSearchParams();
        if (initialQuery) {
          search.set("q", initialQuery);
        }

        const response = await fetch(`/api/businesses?${search.toString()}`, {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Failed to fetch businesses");
        }

        const payload = (await response.json()) as Partial<BusinessesResponse>;

        if (isMounted) {
          setBusinessesForDisplay(
            Array.isArray(payload.businesses) ? payload.businesses : [],
          );
        }
      } catch (error) {
        console.error("Error fetching businesses:", error);
        if (isMounted) {
          setBusinessesForDisplay([]);
          setFetchError("Failed to load businesses. Please try again.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchBusinesses();

    return () => {
      isMounted = false;
    };
  }, [initialQuery]);

  return (
    <div className="min-h-screen bg-white">
      {!isAuthenticated && (
        <div className="bg-blue-50 border-b border-blue-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center gap-2 text-sm text-blue-800">
              <AlertCircle className="w-4 h-4" />
              <span>
                Sign in to your account to make purchases and transactions
              </span>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-12">
          <h1 className="text-3xl font-bold mb-6">Browse Businesses</h1>

          <form method="GET" className="flex gap-2 mb-8">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                type="text"
                name="q"
                defaultValue={initialQuery}
                placeholder="Search businesses by name..."
                className="pl-10"
              />
            </div>
            <Button type="submit">Search</Button>
          </form>
        </div>

        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-slate-600">Loading businesses...</p>
          </div>
        ) : fetchError ? (
          <div className="text-center py-12">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              Could not load businesses
            </h3>
            <p className="text-slate-600">{fetchError}</p>
          </div>
        ) : businessesForDisplay.length > 0 ? (
          <>
            <p className="text-slate-600 mb-6">
              Found {businessesForDisplay.length} business
              {businessesForDisplay.length !== 1 ? "es" : ""}
              {initialQuery && ` matching "${initialQuery}"`}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {businessesForDisplay.map((business) => (
                <BusinessCard
                  key={business.id}
                  id={business.id}
                  name={business.name}
                  category={business.categoryLabels || business.category || []}
                  description={business.description}
                  logo_url={business.logo_url}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-100 mb-4">
              <Search className="w-6 h-6 text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              No businesses found
            </h3>
            <p className="text-slate-600">
              {initialQuery
                ? "Try searching with different keywords"
                : "Start by searching for a business"}
            </p>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
