import { NextResponse } from "next/server";
import { db } from "@/src/db";
import { subcategories, categories } from "@/src/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    // Fetch all subcategories with their parent categories
    const allSubcategories = await db
      .select({
        id: subcategories.id,
        value: subcategories.value,
        label: subcategories.label,
        category_id: subcategories.category_id,
        category_label: categories.label,
        category_value: categories.value,
        category_type: categories.type,
      })
      .from(subcategories)
      .leftJoin(categories, eq(subcategories.category_id, categories.id));

    return NextResponse.json(allSubcategories);
  } catch (error) {
    console.error("Error fetching subcategories:", error);
    return NextResponse.json(
      { error: "Failed to fetch subcategories" },
      { status: 500 },
    );
  }
}
