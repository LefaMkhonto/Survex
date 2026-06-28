// app/guides/buying-a-product/page.tsx
import { Guide, Step, Note, Shot } from "../_components/guide";

export const metadata = {
  title: "Buying a product — Survex",
  description:
    "How to browse listings, add items to your cart, pay securely through escrow, and confirm delivery.",
};

export default function BuyingAProductGuide() {
  return (
    <Guide
      eyebrow="For buyers · Products"
      title="Buying a product"
      intro={
        <>
          When you buy a product on Survex, your payment goes into escrow — it
          is held securely and only released to the seller once you confirm the
          delivery is right. This guide walks you through the full journey from
          browsing to completion.
        </>
      }
    >
      <Step n={1} title="Browse and add to cart">
        <p>
          Find a listing in Browse and tap <strong>Add to cart</strong>. If the
          product has options — size, colour, or other variations — select them
          first. You can add items from the same business in one go; all items
          in your cart must come from a single seller to check out.
        </p>
        <Shot
          id="buy-01-listing"
          route="/browse/[listingId]"
          state="product listing, availability=true, customisation_groups present"
          as="public"
          caption="A product listing with customisation options."
        />
        <Shot
          id="buy-02-cart"
          route="/customer-dashboard/cart"
          state="product_cart with 2 items from same business"
          as="buyer"
          caption="The cart with items ready to check out."
        />
      </Step>

      <Step n={2} title="Confirm your delivery address and check out">
        <p>
          Tap <strong>Checkout</strong>. Confirm your delivery address — this is
          where your order will be sent. Review the order summary including any
          delivery fee, then proceed to payment.
        </p>
        <Shot
          id="buy-03-checkout"
          route="/customer-dashboard/cart"
          state="checkout step, delivery address filled, total shown"
          as="buyer"
          caption="The checkout screen showing order total and delivery address."
        />
        <Note kind="warn">
          Prices are verified at checkout against the current listing price, not
          the price when you added items to the cart. If a seller changes a
          price between those two moments, the total updates automatically.
        </Note>
      </Step>

      <Step n={3} title="Pay securely through TradeSafe">
        <p>
          You&apos;ll be redirected to TradeSafe&apos;s secure payment page to
          complete the transaction. TradeSafe is a licensed South African escrow
          provider — your money is held there, not sent directly to the seller.
        </p>
        <Note>
          The TradeSafe payment page is hosted externally and is not captured in
          this guide, but it is a standard card or EFT payment screen. Once
          payment clears you are returned to Survex automatically.
        </Note>
      </Step>

      <Step n={4} title="Payment confirmed — order is placed">
        <p>
          Once payment clears you&apos;ll receive an order receipt by email and
          the order appears under <strong>Orders</strong>. The seller is
          notified immediately to prepare your items.
        </p>
        <Shot
          id="buy-04-order-confirmed"
          route="/customer-dashboard/orders"
          state="orders.status=in_transit (payment confirmed, seller notified)"
          as="buyer"
          caption="An order confirmed and awaiting dispatch."
        />
      </Step>

      <Step n={5} title="Track your delivery">
        <p>
          When the seller dispatches your order they add tracking information.
          You&apos;ll get an email with the courier name, tracking number, and a
          link to follow your parcel. The order status updates to{" "}
          <strong>In transit</strong>.
        </p>
        <Shot
          id="buy-05-in-transit"
          route="/customer-dashboard/orders/[orderId]"
          state="orders.status=in_transit, tracking_number + courier_name set"
          as="buyer"
          caption="An order in transit with tracking details visible."
        />
      </Step>

      <Step n={6} title="Confirm delivery to release payment">
        <p>
          When your order arrives, open it under <strong>Orders</strong> and tap{" "}
          <strong>Confirm delivery</strong>. This releases the escrowed funds to
          the seller. You have <strong>24 hours</strong> from when the seller
          marks it delivered to confirm or raise a concern — if you do nothing,
          it confirms automatically.
        </p>
        <Shot
          id="buy-06-pending-confirmation"
          route="/customer-dashboard/orders/[orderId]"
          state="orders.status=delivered, escrow PENDING_CONFIRMATION, Confirm + Dispute visible"
          as="buyer"
          caption="The 24-hour review window — confirm or dispute the delivery."
        />
        <Note kind="warn">
          Something wrong with the order? Tap <strong>Dispute</strong> instead.
          This pauses the release and gives the seller a chance to resolve it.
          See the{" "}
          <a className="text-primary underline" href="/guides/disputes-and-arbitration">
            disputes &amp; arbitration guide
          </a>{" "}
          for what happens next.
        </Note>
      </Step>

      <Step n={7} title="Order complete">
        <p>
          Once confirmed, the order status moves to <strong>Complete</strong>{" "}
          and the seller receives their funds. You can leave a review for the
          seller from the completed order view.
        </p>
        <Shot
          id="buy-07-completed"
          route="/customer-dashboard/orders/[orderId]"
          state="orders.status=completed, escrow COMPLETED"
          as="buyer"
          caption="A completed order with the option to leave a review."
        />
        <Shot
          id="buy-08-finances"
          route="/customer-dashboard/finances"
          state="buyer wallet showing at least one completed product payment"
          as="buyer"
          caption="Your payment history under Finances."
        />
      </Step>
    </Guide>
  );
}
