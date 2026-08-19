import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses, listing, product_cart, profiles } from "@/src/db/schema";
import { eq, inArray } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import DeliveryAddressCheckout from "@/components/common/DeliveryAddressCheckout";
import CartItemControls from "@/components/common/CartItemControls";
import { calculateTransactionFees, calculateDeliveryFee } from "@/src/lib/fee-calculator";
import {
  getSignedUrlForBucketFile,
  STORAGE_BUCKETS,
} from "@/src/lib/storage";

type Customisation = {
  groupName: string;
  selectedOptions: Array<{ label: string }>;
};

/** Resolve the first usable signed image URL for a listing row, or null. */
async function resolveListingThumb(
  row: { image_url: string | null; images: string[] | null } | null,
): Promise<string | null> {
  if (!row) return null;

  // Collect candidate references: images array first, then image_url fallback
  const candidates = [
    ...(Array.isArray(row.images) ? row.images : []),
    ...(row.image_url ? [row.image_url] : []),
  ].filter(Boolean);

  for (const ref of candidates) {
    try {
      const url = await getSignedUrlForBucketFile({
        bucket: STORAGE_BUCKETS.listingImages,
        filePathOrUrl: ref,
      });
      if (url) return url;
    } catch {
      // try next candidate
    }
  }

  return null;
}

export default async function CustomerCartPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return <div className="p-6">You must be logged in.</div>;
  }

  const [cartItems, profile] = await Promise.all([
    db.query.product_cart.findMany({
      where: eq(product_cart.profile_id, user.id),
    }),
    db.query.profiles.findFirst({
      where: eq(profiles.id, user.id),
      columns: { street: true, city: true, town: true, province: true, postalCode: true },
    }),
  ]);

  const listingIds = cartItems
    .map((item) => item.listing_id)
    .filter((id): id is string => Boolean(id));

  const listings = listingIds.length
    ? await db.query.listing.findMany({
        where: inArray(listing.id, listingIds),
      })
    : [];

  const businessIds = [
    ...new Set(
      cartItems
        .map((item) => item.business_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const businessesInCart = businessIds.length
    ? await db.query.businesses.findMany({
        where: inArray(businesses.id, businessIds),
      })
    : [];

  const listingMap = new Map(listings.map((row) => [row.id, row]));
  const businessMap = new Map(businessesInCart.map((row) => [row.id, row]));

  // Resolve signed image URLs for each listing in parallel
  const thumbMap = new Map<string, string | null>();
  await Promise.all(
    listings.map(async (row) => {
      const url = await resolveListingThumb(row);
      thumbMap.set(row.id, url);
    }),
  );

  const subtotal = cartItems.reduce(
    (sum, item) => sum + Number(item.line_total || 0),
    0,
  );

  // Pick the single business in cart (cart is single-seller)
  const cartBusiness = businessesInCart[0] ?? null;
  const delivery = calculateDeliveryFee(subtotal, {
    delivery: cartBusiness?.delivery ?? false,
    delivery_fee: cartBusiness?.delivery_fee ?? 0,
    conditional_delivery: cartBusiness?.conditional_delivery ?? false,
    delivery_price_threshold: cartBusiness?.delivery_price_threshold ?? 0,
    delivery_discount_percentage: cartBusiness?.delivery_discount_percentage ?? 0,
  });

  const totalWithDelivery = subtotal + delivery.chargedFee;
  const fees = calculateTransactionFees(totalWithDelivery);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="space-y-2">
        <Badge variant="outline" className="w-fit">
          Product Cart
        </Badge>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Your cart</h1>
        <p className="max-w-2xl text-sm text-slate-600">
          One business per cart. Adjust quantities, remove items, then proceed
          to TradeSafe checkout when you're ready.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_0.9fr]">
        {/* ── Items list ── */}
        <Card>
          <CardHeader>
            <CardTitle>Cart items</CardTitle>
            <CardDescription>
              {cartItems.length === 0
                ? "No products in your cart yet."
                : `${cartItems.length} item${cartItems.length === 1 ? "" : "s"} ready to checkout`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {cartItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-sm text-slate-500">
                Your cart is empty.{" "}
                <Link href="/browse" className="text-slate-900 underline">
                  Browse products
                </Link>{" "}
                to add something.
              </div>
            ) : (
              cartItems.map((item) => {
                const itemListing = item.listing_id
                  ? listingMap.get(item.listing_id)
                  : null;
                const business = item.business_id
                  ? businessMap.get(item.business_id)
                  : null;
                const customisations =
                  (item.selected_customisations as Customisation[] | null) ??
                  [];
                const lineTotal = Number(item.line_total || 0);
                const unitPrice = Number(item.calculated_unit_price || 0);
                const thumbUrl = item.listing_id
                  ? (thumbMap.get(item.listing_id) ?? null)
                  : null;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-4 space-y-3"
                  >
                    {/* Top row: image + info */}
                    <div className="flex items-start gap-4">
                      {thumbUrl ? (
                        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                          <img
                            src={thumbUrl}
                            alt={itemListing?.title ?? "Product"}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="h-16 w-16 shrink-0 rounded-lg bg-slate-100 flex items-center justify-center text-2xl text-slate-300">
                          📦
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-900 truncate">
                          {itemListing?.title || "Item"}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {business?.name || "Business"}
                        </p>

                        {customisations.length > 0 && (
                          <div className="mt-1.5 space-y-0.5 text-xs text-slate-500">
                            {customisations.map((group, i) => (
                              <p key={`${item.id}-${i}`}>
                                <span className="font-medium text-slate-600">
                                  {group.groupName}:
                                </span>{" "}
                                {group.selectedOptions
                                  .map((o) => o.label)
                                  .join(", ")}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Bottom row: controls + pricing */}
                    <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100">
                      <CartItemControls
                        cartItemId={item.id}
                        quantity={item.quantity}
                      />

                      <div className="text-right shrink-0">
                        {item.quantity > 1 && unitPrice > 0 && (
                          <p className="text-xs text-slate-400">
                            R{unitPrice.toFixed(2)} each
                          </p>
                        )}
                        <p className="text-sm font-semibold text-slate-900">
                          R{lineTotal.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* ── Checkout summary ── */}
        <Card className="h-fit sticky top-6">
          <CardHeader>
            <CardTitle>Checkout summary</CardTitle>
            <CardDescription>
              Fees are calculated on the cart subtotal.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span className="font-medium">R{subtotal.toFixed(2)}</span>
              </div>

              {/* Delivery fee row */}
              {delivery.available ? (
                delivery.meetsThreshold ? (
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      Delivery
                      {delivery.conditional && delivery.discountPct > 0
                        ? ` (${delivery.discountPct}% discount applied)`
                        : ""}
                    </span>
                    <span className="font-medium">
                      {delivery.chargedFee === 0
                        ? "Free"
                        : `R${delivery.chargedFee.toFixed(2)}`}
                      {delivery.discountPct > 0 && delivery.chargedFee > 0 ? (
                        <span className="ml-1 text-xs line-through text-slate-400">
                          R{delivery.baseFee.toFixed(2)}
                        </span>
                      ) : null}
                    </span>
                  </div>
                ) : (
                  // Conditional delivery — threshold not met
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-800">
                    <span className="font-medium">Delivery available</span> on
                    orders over R{delivery.threshold.toFixed(2)}.{" "}
                    <span className="text-slate-500">
                      Add R{(delivery.threshold - subtotal).toFixed(2)} more to unlock delivery.
                    </span>
                  </div>
                )
              ) : null}

              <div className="flex items-center justify-between text-slate-500">
                <span>TradeSafe fee</span>
                <span>R{fees.tradeSafeFixedFee.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-500">
                <span>Processing fee (2.5%)</span>
                <span>R{fees.paymentProcessingFee.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-500">
                <span>VAT on fees (15%)</span>
                <span>R{fees.vatOnFees.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-500">
                <span>Platform fee (2.5%)</span>
                <span>R{fees.platformFee.toFixed(2)}</span>
              </div>
              <div className="border-t pt-3 mt-1">
                <div className="flex items-center justify-between text-base">
                  <span className="font-semibold text-slate-900">
                    Total payable
                  </span>
                  <span className="font-bold text-slate-900">
                    R{fees.totalPayable.toFixed(2)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Includes delivery{delivery.available && delivery.meetsThreshold ? "" : " (not included)"} &amp; all escrow fees
                </p>
              </div>
            </div>

            <DeliveryAddressCheckout
              initialAddress={{
                street: profile?.street ?? "",
                city: profile?.city ?? "",
                town: profile?.town ?? "",
                province: profile?.province ?? "",
                postalCode: profile?.postalCode ?? "",
              }}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
