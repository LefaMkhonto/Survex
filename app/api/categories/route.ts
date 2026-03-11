import { NextResponse } from "next/server";
import { db } from "@/src/db";

export async function GET() {
  try {
    const allCategories = await db.query.categories.findMany();

    const categoriesByType: Record<string, typeof allCategories> = {
      product: [],
      service: [],
    };

    for (const category of allCategories) {
      const type = category.type?.toLowerCase().trim();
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
