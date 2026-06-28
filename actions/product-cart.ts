"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  business_sections,
  listing,
  product_cart,
  service_conversations,
} from "@/src/db/schema";
import { and, eq, inArray } from "drizzle-orm";

type SelectedCustomisationOption = {
  optionId: string;
  label: string;
  priceAdjustment: number;
};

type SelectedCustomisationGroup = {
  groupId: string;
  groupName: string;
  selectedOptions: SelectedCustomisationOption[];
};

function normalizeCustomisations(
  selectedCustomisations: SelectedCustomisationGroup[] = [],
) {
  return selectedCustomisations
    .map((group) => ({
      groupId: group.groupId,
      groupName: group.groupName,
      selectedOptions: [...group.selectedOptions]
        .map((option) => ({
          optionId: option.optionId,
          label: option.label,
          priceAdjustment: Number(option.priceAdjustment || 0),
        }))
        .sort((left, right) => left.optionId.localeCompare(right.optionId)),
    }))
    .sort((left, right) => left.groupId.localeCompare(right.groupId));
}

function customizationKeyFor(
  selectedCustomisations: SelectedCustomisationGroup[],
) {
  return JSON.stringify(normalizeCustomisations(selectedCustomisations));
}

function calculateUnitPrice(
  basePrice: number,
  selectedCustomisations: SelectedCustomisationGroup[],
) {
  const adjustment = selectedCustomisations.reduce((sum, group) => {
    return (
      sum +
      group.selectedOptions.reduce(
        (groupSum, option) => groupSum + Number(option.priceAdjustment || 0),
        0,
      )
    );
  }, 0);

  return Number((basePrice + adjustment).toFixed(2));
}

async function getAuthenticatedUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data?.user?.id || null;
}

async function isProductListing(listingId: string) {
  const listingRecord = await db.query.listing.findFirst({
    where: eq(listing.id, listingId),
  });

  if (!listingRecord) {
    return { isProduct: false, listingRecord: null as any };
  }

  const section = listingRecord.business_section_id
    ? await db.query.business_sections.findFirst({
        where: eq(business_sections.id, listingRecord.business_section_id),
      })
    : null;

  const listingType = (listingRecord.type || "").toLowerCase();
  const sectionType = (section?.type || "").toLowerCase();

  return {
    isProduct: listingType === "product" || sectionType === "product",
    listingRecord,
  };
}

async function ensureLogisticsConversationForProduct(input: {
  listingId: string;
  businessId: string;
  customerProfileId: string;
}) {
  const existing = await db.query.service_conversations.findFirst({
    where: and(
      eq(service_conversations.listing_id, input.listingId),
      eq(service_conversations.customer_profile_id, input.customerProfileId),
    ),
  });

  if (!existing) {
    await db.insert(service_conversations).values({
      listing_id: input.listingId,
      business_id: input.businessId,
      customer_profile_id: input.customerProfileId,
      latest_message_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }
}

export async function addProductToCart(input: {
  listingId: string;
  quantity?: number;
  selectedCustomisations?: SelectedCustomisationGroup[];
}) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: "Unauthenticated" };
    }

    const { isProduct, listingRecord } = await isProductListing(
      input.listingId,
    );
    if (!listingRecord || !listingRecord.business_id) {
      return { error: "Listing not found" };
    }

    if (!isProduct) {
      return {
        error:
          "Only product listings can be added to cart. Use chat for service listings.",
      };
    }

    const quantityToAdd = Math.max(1, Math.floor(input.quantity || 1));
    const selectedCustomisations = normalizeCustomisations(
      input.selectedCustomisations || [],
    );
    const customizationKey = customizationKeyFor(selectedCustomisations);
    // base_price defaults to "0.00" in the schema (truthy string) so we can't
    // rely on ||. Prefer base_price when it is genuinely > 0, else fall back
    // to the required `price` field.
    const basePrice = (() => {
      const bp = Number(listingRecord.base_price);
      const p  = Number(listingRecord.price);
      return bp > 0 ? bp : p > 0 ? p : 0;
    })();
    const calculatedUnitPrice = calculateUnitPrice(
      basePrice,
      selectedCustomisations,
    );
    const lineTotal = Number((calculatedUnitPrice * quantityToAdd).toFixed(2));

    const existingCartItems = await db.query.product_cart.findMany({
      where: eq(product_cart.profile_id, userId),
    });

    const hasDifferentBusiness = existingCartItems.some(
      (item) =>
        item.business_id && item.business_id !== listingRecord.business_id,
    );

    if (hasDifferentBusiness) {
      return {
        error:
          "Cart can only contain products from one business at a time. Clear your cart first.",
      };
    }

    const existingItem = existingCartItems.find(
      (item) =>
        item.listing_id === input.listingId &&
        (item.customization_key || "") === customizationKey,
    );

    if (existingItem) {
      const updatedQuantity = existingItem.quantity + quantityToAdd;
      await db
        .update(product_cart)
        .set({
          quantity: updatedQuantity,
          customization_key: customizationKey,
          selected_customisations: selectedCustomisations,
          calculated_unit_price: calculatedUnitPrice.toFixed(2),
          line_total: Number(
            (calculatedUnitPrice * updatedQuantity).toFixed(2),
          ).toFixed(2),
        })
        .where(eq(product_cart.id, existingItem.id));
    } else {
      await db.insert(product_cart).values({
        listing_id: input.listingId,
        business_id: listingRecord.business_id,
        profile_id: userId,
        quantity: quantityToAdd,
        customization_key: customizationKey,
        selected_customisations: selectedCustomisations,
        calculated_unit_price: calculatedUnitPrice.toFixed(2),
        line_total: lineTotal.toFixed(2),
      });
    }

    await ensureLogisticsConversationForProduct({
      listingId: input.listingId,
      businessId: listingRecord.business_id,
      customerProfileId: userId,
    });

    return { success: "Added to cart" };
  } catch (error) {
    console.error("addProductToCart error", error);
    return { error: "Failed to add product to cart" };
  }
}

export async function updateProductCartQuantity(input: {
  cartItemId: string;
  quantity: number;
}) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: "Unauthenticated" };
    }

    const item = await db.query.product_cart.findFirst({
      where: and(
        eq(product_cart.id, input.cartItemId),
        eq(product_cart.profile_id, userId),
      ),
    });

    if (!item) {
      return { error: "Cart item not found" };
    }

    if (input.quantity <= 0) {
      await db.delete(product_cart).where(eq(product_cart.id, item.id));
      return { success: "Cart item removed" };
    }

    // If stored unit price is somehow 0, re-fetch from the listing so the
    // line total is always correct when the buyer adjusts quantity.
    let unitPrice = Number(item.calculated_unit_price || 0);
    if (unitPrice === 0 && item.listing_id) {
      const listingRecord = await db.query.listing.findFirst({
        where: eq(listing.id, item.listing_id),
      });
      if (listingRecord) {
        const bp = Number(listingRecord.base_price);
        const p  = Number(listingRecord.price);
        unitPrice = bp > 0 ? bp : p > 0 ? p : 0;
        // Persist the corrected unit price so future updates are instant
        await db
          .update(product_cart)
          .set({ calculated_unit_price: unitPrice.toFixed(2) })
          .where(eq(product_cart.id, item.id));
      }
    }

    const lineTotal = Number(
      (unitPrice * Math.floor(input.quantity)).toFixed(2),
    );

    await db
      .update(product_cart)
      .set({
        quantity: Math.floor(input.quantity),
        line_total: lineTotal.toFixed(2),
      })
      .where(eq(product_cart.id, item.id));

    return { success: "Cart quantity updated" };
  } catch (error) {
    console.error("updateProductCartQuantity error", error);
    return { error: "Failed to update cart item" };
  }
}

export async function removeProductCartItem(input: { cartItemId: string }) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: "Unauthenticated" };
    }

    await db
      .delete(product_cart)
      .where(
        and(
          eq(product_cart.id, input.cartItemId),
          eq(product_cart.profile_id, userId),
        ),
      );

    return { success: "Cart item removed" };
  } catch (error) {
    console.error("removeProductCartItem error", error);
    return { error: "Failed to remove cart item" };
  }
}

export async function clearProductCart() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: "Unauthenticated" };
    }

    await db.delete(product_cart).where(eq(product_cart.profile_id, userId));
    return { success: "Cart cleared" };
  } catch (error) {
    console.error("clearProductCart error", error);
    return { error: "Failed to clear cart" };
  }
}

export async function getProductCart() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: "Unauthenticated" };
    }

    const cartItems = await db.query.product_cart.findMany({
      where: eq(product_cart.profile_id, userId),
    });

    if (cartItems.length === 0) {
      return { items: [], total: 0 };
    }

    const listingIds = cartItems
      .map((item) => item.listing_id)
      .filter((id): id is string => Boolean(id));

    const listings = listingIds.length
      ? await db.query.listing.findMany({
          where: inArray(listing.id, listingIds),
        })
      : [];

    const listingMap = new Map(listings.map((row) => [row.id, row]));

    const items = cartItems.map((item) => {
      const listingRecord = item.listing_id
        ? listingMap.get(item.listing_id)
        : null;
      // Prefer stored calculated_unit_price; if 0 (legacy items), derive
      // from the listing's price fields using the same safe logic.
      const storedUnitPrice = Number(item.calculated_unit_price || 0);
      const unitPrice = storedUnitPrice > 0
        ? storedUnitPrice
        : (() => {
            const bp = Number(listingRecord?.base_price ?? 0);
            const p  = Number(listingRecord?.price ?? 0);
            return bp > 0 ? bp : p > 0 ? p : 0;
          })();

      return {
        ...item,
        listing: listingRecord,
        selectedCustomisations: item.selected_customisations || [],
        calculatedUnitPrice: unitPrice,
        lineTotal: Number(
          Number(item.line_total || unitPrice * item.quantity).toFixed(2),
        ),
      };
    });

    const total = items.reduce((sum, item) => sum + item.lineTotal, 0);

    return {
      items,
      total,
    };
  } catch (error) {
    console.error("getProductCart error", error);
    return { error: "Failed to fetch cart" };
  }
}
