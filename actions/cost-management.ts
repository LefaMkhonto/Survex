"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses, cost_items, cost_entries } from "@/src/db/schema";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { costItemSchema, costEntrySchema } from "@/validation/costs";

/**
 * Create a new cost item template for a business
 */
export const createCostItem = async (values: {
  name: string;
  unit: string;
  defaultCost?: number;
}): Promise<{ success?: string; error?: string; costItemId?: string }> => {
  const validatedFields = costItemSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid cost item data" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    // Get user's business
    const business = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, authData.user.id),
    });

    if (!business) {
      return { error: "No business found for this user" };
    }

    // Create cost item
    const result = await db
      .insert(cost_items)
      .values({
        business_id: business.id,
        name: validatedFields.data.name,
        unit: validatedFields.data.unit,
        default_cost: validatedFields.data.defaultCost
          ? validatedFields.data.defaultCost.toString()
          : null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .returning({ id: cost_items.id });

    revalidatePath("/dashboard/analytics");

    return {
      success: "Cost item created",
      costItemId: result[0]?.id,
    };
  } catch (error) {
    console.error("createCostItem error", error);
    return { error: "Failed to create cost item" };
  }
};

/**
 * Submit a monthly cost entry
 */
export const submitCostEntry = async (values: {
  costItemId: string;
  costPerUnit: number;
  quantity: number;
  monthBucket: string;
  entryDate?: string;
}): Promise<{ success?: string; error?: string }> => {
  const validatedFields = costEntrySchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid cost entry data" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    // Get user's business
    const business = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, authData.user.id),
    });

    if (!business) {
      return { error: "No business found for this user" };
    }

    // Verify cost item belongs to this business
    const costItem = await db.query.cost_items.findFirst({
      where: and(
        eq(cost_items.id, validatedFields.data.costItemId),
        eq(cost_items.business_id, business.id),
      ),
    });

    if (!costItem) {
      return {
        error: "Cost item not found or does not belong to your business",
      };
    }

    // Calculate total cost
    const totalCost =
      validatedFields.data.costPerUnit * validatedFields.data.quantity;

    // Submit cost entry
    await db.insert(cost_entries).values({
      cost_item_id: validatedFields.data.costItemId,
      business_id: business.id,
      cost_per_unit: validatedFields.data.costPerUnit.toString(),
      quantity: validatedFields.data.quantity.toString(),
      total_cost: totalCost.toString(),
      entry_date: validatedFields.data.entryDate || new Date().toISOString(),
      month_bucket: validatedFields.data.monthBucket,
      created_at: new Date().toISOString(),
    });

    revalidatePath("/dashboard/analytics");

    return { success: "Cost entry submitted" };
  } catch (error) {
    console.error("submitCostEntry error", error);
    return { error: "Failed to submit cost entry" };
  }
};
