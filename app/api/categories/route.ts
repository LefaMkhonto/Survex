import { NextResponse } from "next/server";
import { db } from "@/src/db";

export async function GET() {
  try {
    const allCategories = await db.query.categories.findMany();

    const categoriesByType: Record<string, typeof allCategories> = {
      product: [],
      service: [],
    };

    // Consumers of this endpoint (BusinessOnboardingForm) render only the
    // "product" and "service" groups, so a row typed "SERVICES" instead of
    // "SERVICE" used to land in a third group and become impossible for a
    // seller to select. Fold plurals into the singular group name so a stray
    // value cannot hide a category again.
    const normaliseType = (rawType: string | null | undefined) => {
      const type = rawType?.toLowerCase().trim() ?? "";
      if (type === "service" || type === "services") return "service";
      if (type === "product" || type === "products") return "product";
      return type;
    };

    for (const category of allCategories) {
      const type = normaliseType(category.type);
      if (!type) {
        continue;
      }

      if (!categoriesByType[type]) {
        categoriesByType[type] = [];
      }

      categoriesByType[type].push(category);
    }

    return NextResponse.json(categoriesByType);
  } catch (error) {
    console.error("Error fetching categories:", error);
    return NextResponse.json(
      { error: "Failed to fetch categories" },
      { status: 500 },
    );
  }
}
