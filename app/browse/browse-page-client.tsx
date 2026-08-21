"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, AlertCircle, MapPin, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import Footer from "@/components/common/Footer";
import { reverseGeocode } from "@/lib/reverse-geocode";

interface BrowsePageClientProps {
  initialQuery: string;
  initialCategory: string;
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
  city?: string;
  suburb?: string;
  province?: string;
}

interface CategoryOption {
  value: string;
  label: string;
}

interface BusinessesResponse {
  businesses: Business[];
  categories: CategoryOption[];
  /** The category the API actually filtered on, resolved from value or label. */
  appliedCategory: string;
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
  initialCategory,
  isAuthenticated,
  isCustomer = false,
  isBusinessOwner = false,
  cartCount = 0,
}: BrowsePageClientProps) {
  const router = useRouter();

  const [businessesForDisplay, setBusinessesForDisplay] = useState<Business[]>(
    [],
  );
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);
  const [appliedCategory, setAppliedCategory] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  const [nearMeActive, setNearMeActive] = useState(false);
  const [resolvedSuburb, setResolvedSuburb] = useState("");
  const [resolvedCity, setResolvedCity] = useState("");
  const [locationStatus, setLocationStatus] = useState<
    "idle" | "locating" | "denied" | "unsupported" | "error"
  >("idle");
  const [manualLocation, setManualLocation] = useState("");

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
        if (initialCategory) {
          search.set("category", initialCategory);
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
          // The filter list comes back with the results, so the dropdown is
          // always populated from real category rows rather than hardcoded copy.
          if (Array.isArray(payload.categories)) {
            setCategoryOptions(payload.categories);
          }
          setAppliedCategory(
            typeof payload.appliedCategory === "string"
              ? payload.appliedCategory
              : "",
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
  }, [initialQuery, initialCategory]);

  // Category is a URL parameter, matching how `q` already works: filters stay
  // shareable, linkable from elsewhere in the app, and survive a refresh.
  const applyCategory = (nextCategory: string) => {
    const params = new URLSearchParams();
    if (initialQuery) {
      params.set("q", initialQuery);
    }
    if (nextCategory) {
      params.set("category", nextCategory);
    }
    const qs = params.toString();
    router.push(qs ? `/browse?${qs}` : "/browse");
  };

  const selectedCategory = appliedCategory || initialCategory;

  const activeCategoryLabel = selectedCategory
    ? (categoryOptions.find((c) => c.value === selectedCategory)?.label ??
      selectedCategory)
    : "";

  const selectValue = categoryOptions.some((c) => c.value === selectedCategory)
    ? selectedCategory
    : "all";

  const manualLocationOptions = useMemo(() => {
    const seen = new Map<string, string>();

    for (const business of businessesForDisplay) {
      for (const value of [business.suburb, business.city]) {
        if (!value) continue;
        const trimmed = value.trim();
        if (!trimmed) continue;
        const key = trimmed.toLowerCase();
        if (!seen.has(key)) {
          seen.set(key, trimmed);
        }
      }
    }

    return Array.from(seen.values()).sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base" }),
    );
  }, [businessesForDisplay]);

  const handleNearMeClick = () => {
    if (nearMeActive) {
      setNearMeActive(false);
      setLocationStatus("idle");
      setResolvedSuburb("");
      setResolvedCity("");
      setManualLocation("");
      return;
    }

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationStatus("unsupported");
      setNearMeActive(true);
      return;
    }

    setLocationStatus("locating");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const result = await reverseGeocode(latitude, longitude);

        if (!result) {
          // Keep the filter active so the manual area picker below can actually
          // filter — otherwise it renders but selecting an area does nothing.
          setNearMeActive(true);
          setLocationStatus("error");
          return;
        }

        // Keep both terms. OSM often returns an administrative ward as the
        // suburb (e.g. "Cape Town Ward 115"), which matches no seller-entered
        // value, so matching has to be able to fall back to the city.
        setResolvedSuburb(result.suburb);
        setResolvedCity(result.city);
        setLocationStatus("idle");
        setNearMeActive(true);
      },
      () => {
        setLocationStatus("denied");
        setNearMeActive(true);
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  };

  const handleClearNearMe = () => {
    setNearMeActive(false);
    setResolvedSuburb("");
    setResolvedCity("");
    setManualLocation("");
    setLocationStatus("idle");
  };

  // Location matching is a case-insensitive text match on city/suburb, mirroring
  // the existing name search. True radius/distance search would need latitude and
  // longitude columns on `businesses` plus a Haversine or PostGIS query — a schema
  // migration that isn't justified at the current seller count. Revisit when the
  // seller base is large enough that same-name suburbs across provinces collide.
  // OSM often reports an administrative ward as the suburb ("Cape Town Ward
  // 115"); show the city instead in that case, it means nothing to a buyer.
  const suburbIsWard = /ward *[0-9]+/i.test(resolvedSuburb);
  const activeLocation =
    manualLocation || (suburbIsWard ? resolvedCity : resolvedSuburb) || resolvedCity;

  // Match against every term we resolved, not just the most specific one - a
  // ward-style suburb would otherwise filter everything out.
  const locationTerms = (
    manualLocation ? [manualLocation] : [resolvedSuburb, resolvedCity]
  )
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean);

  const visibleBusinesses =
    nearMeActive && locationTerms.length > 0
      ? businessesForDisplay.filter((b) => {
          const fields = [b.city, b.suburb]
            .map((value) => (value || "").trim().toLowerCase())
            .filter(Boolean);

          // Compare both ways round. Nominatim returns broader names than
          // sellers type ("City of Cape Town" vs "Cape Town"), so checking
          // only one direction misses the obvious match.
          return fields.some((field) =>
            locationTerms.some(
              (term) =>
                field.includes(term) ||
                (field.length >= 3 && term.includes(field)),
            ),
          );
        })
      : businessesForDisplay;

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
            {initialCategory && (
              <input type="hidden" name="category" value={initialCategory} />
            )}
            <Button type="submit">Search</Button>
          </form>

          <div className="mb-8 flex flex-col sm:flex-row sm:items-center gap-2">
            <Select
              value={selectValue}
              onValueChange={(next) =>
                applyCategory(next === "all" ? "" : next)
              }
            >
              <SelectTrigger className="w-full sm:w-64">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categoryOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {initialCategory && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => applyCategory("")}
                className="w-full sm:w-auto"
              >
                <X className="w-4 h-4 mr-1" />
                Clear category
              </Button>
            )}
          </div>

          <div className="mb-8 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={nearMeActive ? "default" : "outline"}
                onClick={handleNearMeClick}
                disabled={locationStatus === "locating"}
              >
                <MapPin className="w-4 h-4 mr-1" />
                {locationStatus === "locating"
                  ? "Locating…"
                  : nearMeActive && activeLocation
                    ? `Near me: ${activeLocation}`
                    : "Near me"}
              </Button>

              {nearMeActive && (
                <Button type="button" variant="ghost" onClick={handleClearNearMe}>
                  Clear
                </Button>
              )}
            </div>

            {nearMeActive && (
              <p className="text-xs text-slate-500">
                Survex uses your location only to show nearby sellers — it
                isn&apos;t stored.
              </p>
            )}

            {locationStatus === "denied" && (
              <p className="text-sm text-slate-600">
                Location permission was denied. Pick your area manually
                instead.
              </p>
            )}
            {locationStatus === "unsupported" && (
              <p className="text-sm text-slate-600">
                Your browser doesn&apos;t support location. Pick your area
                manually instead.
              </p>
            )}
            {locationStatus === "error" && (
              <p className="text-sm text-slate-600">
                We couldn&apos;t work out your area. Pick your area manually
                instead.
              </p>
            )}

            {(locationStatus === "denied" ||
              locationStatus === "unsupported" ||
              locationStatus === "error") &&
              (manualLocationOptions.length > 0 ? (
                <Select value={manualLocation} onValueChange={setManualLocation}>
                  <SelectTrigger className="w-full sm:w-64">
                    <SelectValue placeholder="Choose your area" />
                  </SelectTrigger>
                  <SelectContent>
                    {manualLocationOptions.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm text-slate-600">
                  No areas available yet.
                </p>
              ))}
          </div>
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
        ) : visibleBusinesses.length > 0 ? (
          <>
            <p className="text-slate-600 mb-6">
              Found {visibleBusinesses.length} business
              {visibleBusinesses.length !== 1 ? "es" : ""}
              {initialQuery && ` matching "${initialQuery}"`}
              {activeCategoryLabel && ` in ${activeCategoryLabel}`}
              {nearMeActive && activeLocation && ` near ${activeLocation}`}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleBusinesses.map((business) => (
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
              {nearMeActive && activeLocation
                ? `No businesses found near ${activeLocation}. Try a different area or clear the location filter.`
                : activeCategoryLabel
                  ? `No businesses listed under ${activeCategoryLabel} yet. Try another category or clear the filter.`
                  : initialQuery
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
