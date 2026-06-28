import { NextRequest, NextResponse } from "next/server";
import { ilike } from "drizzle-orm";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import { getSignedUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";

export async function GET(request: NextRequest) {
  try {
    const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";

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

    const businessesList = query
      ? await db
          .select(columns)
          .from(businesses)
          .where(ilike(businesses.name, `%${query}%`))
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

    const categoryRows = await db.query.categories.findMany({
      columns: {
        value: true,
        label: true,
      },
    });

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
    });
  } catch (error) {
    console.error("Error fetching businesses:", error);
    return NextResponse.json(
      { error: "Failed to fetch businesses" },
      { status: 500 },
    );
  }
}
