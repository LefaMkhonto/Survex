"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses, listing, orders, product_cart, order_items } from "@/src/db/schema";
import { eq, inArray } from "drizzle-orm";
import { createTradeSafeTransactionForProductOrder } from "@/src/lib/product-tradesafe";
import { calculateDeliveryFee } from "@/src/lib/fee-calculator";
import { revalidatePath } from "next/cache";
import { isListingVisible } from "@/src/lib/store-visibility";

interface CheckoutResult {
  success?: string;
  error?: string;
  checkoutLink?: string;
  orderId?: string;
}

/**
 * Checkout product cart: create order, TradeSafe transaction, and return checkout link.
 *
 * Flow:
 * 1. Authenticate user
 * 2. Fetch cart items
 * 3. Validate cart (not empty, single seller)
 * 4. Re-validate prices against current listing prices
 * 5. Create order row with all cart items
 * 6. Create TradeSafe transaction with single allocation
 * 7. Update order with transaction/allocation IDs
 * 8. Clear cart
 * 9. Return checkout link
 */
export interface DeliveryAddress {
  street?: string;
  city?: string;
  town?: string;
  province?: string;
  postalCode?: string;
}

export async function checkoutProductCart(deliveryAddress?: DeliveryAddress): Promise<CheckoutResult> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const userId = authData.user.id;

    // Step 1: Fetch cart items
    const cartItems = await db.query.product_cart.findMany({
      where: eq(product_cart.profile_id, userId),
    });

    if (cartItems.length === 0) {
      return { error: "Cart is empty" };
    }

    // Step 2: Fetch listing details to validate and re-price
    const listingIds = cartItems
      .map((item) => item.listing_id)
      .filter((id): id is string => Boolean(id));

    const listings = listingIds.length
      ? await db.query.listing.findMany({
          where: inArray(listing.id, listingIds),
        })
      : [];

    if (listings.length !== listingIds.length) {
      return { error: "One or more items in cart were not found" };
    }

    const listingMap = new Map(listings.map((row) => [row.id, row]));

    // Items can sit in a cart after the seller switches them off. Re-check
    // visibility here, before any order or TradeSafe transaction is created.
    const visibility = await Promise.all(
      listings.map(async (row) => ({
        title: row.title,
        visible: await isListingVisible(row.id),
      })),
    );
    const unavailable = visibility.filter((v) => !v.visible).map((v) => v.title);
    if (unavailable.length > 0) {
      return {
        error: `No longer available: ${unavailable.join(", ")}. Remove ${
          unavailable.length === 1 ? "it" : "them"
        } from your cart to continue.`,
      };
    }

    // Step 3: Validate single seller constraint
    const businessIds = new Set<string>();
    for (const cartItem of cartItems) {
      const listingRecord = cartItem.listing_id
        ? listingMap.get(cartItem.listing_id)
        : null;

      if (!listingRecord?.business_id) {
        return { error: "Invalid listing information" };
      }

      businessIds.add(listingRecord.business_id);
    }

    if (businessIds.size !== 1) {
      return {
        error:
          "Cart contains items from multiple sellers. Please remove items from different sellers.",
      };
    }

    const businessId = Array.from(businessIds)[0];

    // Step 4: Re-validate prices and build order totals
    let recalculatedTotal = 0;
    const cartItemsWithValidatedPrices = cartItems.map((cartItem) => {
      const listingRecord = cartItem.listing_id
        ? listingMap.get(cartItem.listing_id)
        : null;

      // base_price defaults to "0.00" (truthy string) — must use numeric
      // comparison so non-customised items don't resolve to R 0.
      const bp = Number(listingRecord?.base_price ?? 0);
      const p  = Number(listingRecord?.price ?? 0);
      const basePrice = bp > 0 ? bp : p > 0 ? p : 0;

      // Recalculate unit price with customization adjustments
      const customizations = (
        cartItem.selected_customisations as any[]
      ).flatMap((group: any) =>
        (group.selectedOptions || []).map((opt: any) =>
          Number(opt.priceAdjustment || 0),
        ),
      );

      const adjustmentTotal = customizations.reduce((sum, adj) => sum + adj, 0);
      const recalculatedUnitPrice = Number(
        (basePrice + adjustmentTotal).toFixed(2),
      );
      const recalculatedLineTotal = Number(
        (recalculatedUnitPrice * cartItem.quantity).toFixed(2),
      );

      recalculatedTotal += recalculatedLineTotal;

      return {
        ...cartItem,
        listing: listingRecord,
        recalculatedUnitPrice,
        recalculatedLineTotal,
      };
    });

    if (recalculatedTotal <= 0) {
      return { error: "Order total must be greater than 0" };
    }

    recalculatedTotal = Number(recalculatedTotal.toFixed(2));

    // Fetch business delivery config and add delivery fee to checkout total
    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, businessId),
    });
    const deliveryResult = calculateDeliveryFee(recalculatedTotal, {
      delivery: business?.delivery ?? false,
      delivery_fee: business?.delivery_fee ?? 0,
      conditional_delivery: business?.conditional_delivery ?? false,
      delivery_price_threshold: business?.delivery_price_threshold ?? 0,
      delivery_discount_percentage: business?.delivery_discount_percentage ?? 0,
    });
    const checkoutTotal = Number(
      (recalculatedTotal + deliveryResult.chargedFee).toFixed(2),
    );

    // Step 5: Create order in DB with status='pending'
    const orderDescription = cartItemsWithValidatedPrices
      .slice(0, 3)
      .map((item) => item.listing?.title || "Item")
      .join(", ");

    const finalDescription =
      cartItemsWithValidatedPrices.length > 3
        ? `${orderDescription}, and ${cartItemsWithValidatedPrices.length - 3} more`
        : orderDescription;

    const orderId = crypto.randomUUID();

    await db.insert(orders).values({
      id: orderId,
      profile_id: userId,
      business_id: businessId,
      status: "payment_pending",
      // total_amount = product subtotal + delivery fee (seller payout).
      // Escrow fees are on top and tracked on the escrow_transaction record.
      total_amount: checkoutTotal.toString(),
      tradesafe_transaction_token: "",
      tradesafe_transaction_id: "",
      tradesafe_allocation_id: "",
      street: deliveryAddress?.street ?? null,
      city: deliveryAddress?.city ?? null,
      town: deliveryAddress?.town ?? null,
      province: deliveryAddress?.province ?? null,
      postalCode: deliveryAddress?.postalCode ?? null,
      createdAt: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    // Step 6: Create TradeSafe transaction
    // product-tradesafe.ts calculates fees and passes totalPayable to TradeSafe
    // so the amount on TradeSafe's payment page matches the cart summary.
    let transactionResult;
    try {
      transactionResult = await createTradeSafeTransactionForProductOrder({
        buyerProfileId: userId,
        sellerBusinessId: businessId,
        totalAmount: checkoutTotal,   // product subtotal + delivery; escrow fees added inside
        itemDescription: finalDescription,
      });
    } catch (error) {
      // Rollback order if transaction creation fails
      await db.delete(orders).where(eq(orders.id, orderId));
      throw error;
    }

    // Step 7: Update order with transaction IDs and fee snapshot
    await db
      .update(orders)
      .set({
        tradesafe_transaction_id: transactionResult.transactionId,
        tradesafe_allocation_id: transactionResult.allocationId,
        tradesafe_transaction_token: transactionResult.transactionId,
        updated_at: new Date().toISOString(),
      })
      .where(eq(orders.id, orderId));

    // Step 8: Persist order line-items snapshot (do NOT clear the cart yet)
    // Keep the cart intact until payment is confirmed so buyers can retry if
    // the payment is abandoned or fails. The worker / payment webhook will
    // mark orders as initiated/completed or cancelled as appropriate.
    const orderItemsToInsert = cartItemsWithValidatedPrices.map((item) => ({
      order_id: orderId,
      listing_id: item.listing_id,
      quantity: item.quantity,
      unit_price: item.recalculatedUnitPrice.toFixed(2),
      line_total: item.recalculatedLineTotal.toFixed(2),
      selected_customisations: item.selected_customisations || [],
      createdAt: new Date().toISOString(),
    }));

    if (orderItemsToInsert.length > 0) {
      await db.insert(order_items).values(orderItemsToInsert);
    }

    // Step 9: Revalidate cache (cart remains until payment completes)
    revalidatePath("/customer-dashboard");
    revalidatePath("/customer-dashboard/cart");

    return {
      success: "Order created successfully",
      checkoutLink: transactionResult.checkoutLink,
      orderId,
    };
  } catch (error) {
    console.error("checkoutProductCart error:", error);

    const message =
      error instanceof Error ? error.message : "Failed to checkout cart";
    return { error: message };
  }
}
