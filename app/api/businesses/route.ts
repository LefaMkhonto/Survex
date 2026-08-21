import { NextRequest, NextResponse } from "next/server";
import { and, arrayContains, ilike } from "drizzle-orm";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import { getSignedUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";

export async function GET(request: NextRequest) {
  try {
    const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const category = request.nextUrl.searchParams.get("category")?.trim() ?? "";

    const columns = {
      id: businesses.id,
      name: businesses.name,
      category: businesses.category,
      description: businesses.description,
      logo_url: businesses.logo_url,
      header_image: businesses.header_image,
      city: businesses.city,
      suburb: businesses.suburb,
      province: businesses.province,
      delivery: businesses.delivery,
      delivery_fee: businesses.delivery_fee,
      website: businesses.website,
    };

    const categoryRows = await db.query.categories.findMany({
      columns: {
        value: true,
        label: true,
      },
    });

    // Accept either a category value ("personal-lifestyle") or its display
    // label ("Personal & Lifestyle"), so links written against what the UI
    // shows keep working even if the underlying slug differs. An unresolved
    // category is passed through unchanged rather than dropped: it then
    // matches nothing, which is honest, instead of silently widening the
    // result set to every business.
    const resolvedCategory = category
      ? (categoryRows.find(
          (row) =>
            row.value === category ||
            row.label.toLowerCase() === category.toLowerCase(),
        )?.value ?? category)
      : "";

    // `businesses.category` is a text[] of category *values* (slugs), populated
    // during onboarding from the categories table. Match with the array
    // containment operator rather than a LIKE over the joined labels.
    const filters = [
      query ? ilike(businesses.name, `%${query}%`) : undefined,
      resolvedCategory
        ? arrayContains(businesses.category, [resolvedCategory])
        : undefined,
    ].filter((f) => f !== undefined);

    const businessesList = filters.length
      ? await db
          .select(columns)
          .from(businesses)
          .where(and(...filters))
          .limit(50)
      : await db.select(columns).from(businesses).limit(50);

    const businessesWithSignedLogos = await Promise.all(
      businessesList.map(async (business) => {
        if (!business.logo_url) {
          return business;
        }

        try {
          const signedLogoUrl = await getSignedUrlForBucketFile({
            bucket: STORAGE_BUCKETS.businessImages,
            filePathOrUrl: business.logo_url,
          });

          return {
            ...business,
            logo_url: signedLogoUrl,
          };
        } catch {
          const fallbackLogoUrl =
            business.logo_url.startsWith("http://") ||
            business.logo_url.startsWith("https://")
              ? business.logo_url
              : "";

          return {
            ...business,
            logo_url: fallbackLogoUrl,
          };
        }
      }),
    );

    const categoryLabelMap = new Map(
      categoryRows.map((categoryRow) => [categoryRow.value, categoryRow.label]),
    );

    const businessesForDisplay = businessesWithSignedLogos.map((business) => ({
      ...business,
      categoryLabels: (business.category || []).map(
        (categoryValue: string) =>
          categoryLabelMap.get(categoryValue) || categoryValue,
      ),
    }));

    return NextResponse.json({
      businesses: businessesForDisplay,
      categories: [...categoryRows].sort((a, b) =>
        a.label.localeCompare(b.label, "en-ZA"),
      ),
      appliedCategory: resolvedCategory,
    });
  } catch (error) {
    console.error("Error fetching businesses:", error);
    return NextResponse.json(
      { error: "Failed to fetch businesses" },
      { status: 500 },
    );
  }
}
