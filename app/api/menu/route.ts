import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import {
  businesses,
  business_sections,
  categories,
  listing,
  service_forms,
  subcategories,
} from "@/src/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getSignedUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";

export async function GET() {
  try {
    // Get current user
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {},
        },
      },
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user's business
    const userBusiness = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, user.id),
    });

    if (!userBusiness) {
      return NextResponse.json({ error: "No business found" }, { status: 404 });
    }

    // Fetch business sections with their listings
    const sections = await db.query.business_sections.findMany({
      where: eq(business_sections.business_id, userBusiness.id),
      orderBy: [asc(business_sections.display_order)],
    });

    // Resolve stored subcategory/category values to human-friendly labels for UI.
    const subcategoryValues = Array.from(
      new Set(
        sections
          .map((section) => section.subcategory)
          .filter((value): value is string => Boolean(value && value.trim())),
      ),
    );

    let sectionsWithLabels = sections.map((section) => ({
      ...section,
      subcategoryLabel: null as string | null,
      categoryLabel: null as string | null,
    }));

    if (subcategoryValues.length > 0) {
      const subcategoryRows = await db
        .select({
          value: subcategories.value,
          label: subcategories.label,
          categoryLabel: categories.label,
        })
        .from(subcategories)
        .leftJoin(categories, eq(subcategories.category_id, categories.id))
        .where(inArray(subcategories.value, subcategoryValues));

      const subcategoryLabelMap = new Map(
        subcategoryRows.map((row) => [
          row.value,
          {
            subcategoryLabel: row.label,
            categoryLabel: row.categoryLabel,
          },
        ]),
      );

      sectionsWithLabels = sections.map((section) => {
        const labels = section.subcategory
          ? subcategoryLabelMap.get(section.subcategory)
          : undefined;

        return {
          ...section,
          subcategoryLabel: labels?.subcategoryLabel ?? null,
          categoryLabel: labels?.categoryLabel ?? null,
        };
      });
    }

    // Fetch all listings for this business
    const listings = await db.query.listing.findMany({
      where: eq(listing.business_id, userBusiness.id),
      orderBy: [asc(listing.display_order)],
    });

    const signedListings = await Promise.all(
      listings.map(async (item) => {
        const imageReferences = [
          ...(Array.isArray(item.images) ? item.images : []),
          ...(item.image_url ? [item.image_url] : []),
        ].filter((value): value is string => Boolean(value));

        const signedImages = await Promise.all(
          imageReferences.map(async (imageReference) => {
            try {
              return await getSignedUrlForBucketFile({
                bucket: STORAGE_BUCKETS.listingImages,
                filePathOrUrl: imageReference,
              });
            } catch {
              return imageReference.startsWith("http://") ||
                imageReference.startsWith("https://")
                ? imageReference
                : "";
            }
          }),
        );

        const primarySignedImage = signedImages[0] || "";

        return {
          ...item,
          image_path: item.image_url || "",
          image_url: primarySignedImage,
          images: signedImages.filter(Boolean),
        };
      }),
    );

    // Fetch active service forms for this business to surface form status in the UI
    const activeForms = await db.query.service_forms.findMany({
      where: and(
        eq(service_forms.business_id, userBusiness.id),
        eq(service_forms.is_active, true),
      ),
      columns: { section_id: true },
    });
    const sectionFormStatus: Record<string, boolean> = {};
    for (const form of activeForms) {
      if (form.section_id) sectionFormStatus[form.section_id] = true;
    }

    return NextResponse.json({
      sections: sectionsWithLabels,
      listings: signedListings,
      sectionFormStatus,
    });
  } catch (error) {
    console.error("Error fetching menu data:", error);
    return NextResponse.json(
      { error: "Failed to fetch menu data" },
      { status: 500 },
    );
  }
}
