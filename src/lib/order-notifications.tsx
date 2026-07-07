/**
 * Fire-and-forget email notifications for every product order lifecycle event.
 * All functions swallow errors so email failures never block user actions.
 */

import * as React from "react";
import { render } from "@react-email/render";
import { Resend } from "resend";
import { db } from "@/src/db";
import { businesses, orders, profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import OrderUpdateEmail from "@/lib/email/templates/order-update";
import { FROM } from "@/lib/email/resend";
import type { EmailAccent } from "@/lib/email/theme";

function resendClient() {
  return process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
}

const BASE = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

// ── Helpers ──────────────────────────────────────────────────────────────────

async function getEmail(profileId: string): Promise<string | null> {
  const p = await db.query.profiles.findFirst({
    where: eq(profiles.id, profileId),
    columns: { email: true },
  });
  return p?.email ?? null;
}

async function getOrderParties(orderId: string) {
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!order?.profile_id || !order?.business_id) return null;

  const business = await db.query.businesses.findFirst({
    where: eq(businesses.id, order.business_id),
    columns: { profiles_id: true, name: true },
  });
  if (!business?.profiles_id) return null;

  const [buyerEmail, sellerEmail] = await Promise.all([
    getEmail(order.profile_id),
    getEmail(business.profiles_id),
  ]);

  return { orderId, buyerEmail, sellerEmail, businessName: business.name };
}

async function send(
  to: string,
  subject: string,
  props: {
    title: string;
    paragraphs: React.ReactNode[];
    ctaLabel: string;
    ctaHref: string;
    accent: EmailAccent;
  },
) {
  const r = resendClient();
  if (!r) return;
  try {
    const html = await render(OrderUpdateEmail(props));
    await r.emails.send({ from: FROM, to, subject, html });
  } catch (err) {
    console.error("[order-notifications] email send failed:", err);
  }
}

function orderLink(role: "buyer" | "seller", orderId: string) {
  if (role === "buyer") return `${BASE}/customer-dashboard/orders/${orderId}`;
  return `${BASE}/dashboard/orders/${orderId}`;
}

function ref(orderId: string) {
  return `Order ref: ${orderId.slice(0, 8)}`;
}

// ── Notification functions ────────────────────────────────────────────────────

/** Called when TradeSafe confirms payment — buyer receives funds-secured confirmation */
export async function notifyPaymentConfirmed(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(parties.buyerEmail, "Your payment is secured — order confirmed", {
      title: "Your payment is secured in escrow",
      paragraphs: [
        <>
          Your funds for order <strong>{parties.orderId.slice(0, 8)}</strong>{" "}
          from <strong>{parties.businessName}</strong> are now held securely
          in TradeSafe escrow.
        </>,
        "The seller has been notified and will dispatch your order. You will receive a notification when it's on its way.",
        ref(parties.orderId),
      ],
      ctaLabel: "Track your order",
      ctaHref: orderLink("buyer", parties.orderId),
      accent: "success",
    });
  } catch (err) {
    console.error("[order-notifications] notifyPaymentConfirmed:", err);
  }
}

/** Called when seller dispatches the order */
export async function notifyOrderDispatched(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(
      parties.buyerEmail,
      `Your order from ${parties.businessName} has been dispatched`,
      {
        title: "Your order is on its way",
        paragraphs: [
          <>
            Good news — <strong>{parties.businessName}</strong> has dispatched
            your order.
          </>,
          "You will be notified once the seller marks the order as delivered. At that point you will have 24 hours to accept or open a dispute.",
          ref(parties.orderId),
        ],
        ctaLabel: "View order details",
        ctaHref: orderLink("buyer", parties.orderId),
        accent: "primary",
      },
    );
  } catch (err) {
    console.error("[order-notifications] notifyOrderDispatched:", err);
  }
}

/** Called when seller marks delivery as confirmed — buyer must accept or dispute */
export async function notifyDeliveryPendingConfirmation(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(parties.buyerEmail, "Action required: confirm or dispute your delivery", {
      title: "Your delivery needs your confirmation",
      paragraphs: [
        <>
          The seller (<strong>{parties.businessName}</strong>) has marked
          your order as delivered.
        </>,
        <>
          Please review the delivery and either <strong>accept it</strong>{" "}
          (which releases payment to the seller) or{" "}
          <strong>open a dispute</strong> if there is a problem. You have{" "}
          <strong>24 hours</strong> to respond.
        </>,
        ref(parties.orderId),
      ],
      ctaLabel: "Review delivery",
      ctaHref: orderLink("buyer", parties.orderId),
      accent: "warning",
    });
  } catch (err) {
    console.error("[order-notifications] notifyDeliveryPendingConfirmation:", err);
  }
}

/** Called when buyer accepts delivery — seller gets notified funds are being released */
export async function notifyDeliveryAccepted(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.sellerEmail) return;
    await send(parties.sellerEmail, "Delivery accepted — funds releasing to you", {
      title: "Buyer accepted delivery — funds are being released",
      paragraphs: [
        "Great news! The buyer has confirmed receipt of their order. The escrow funds are now being released to you.",
        "Payments are typically processed within 1–3 business days by TradeSafe.",
        ref(parties.orderId),
      ],
      ctaLabel: "View order",
      ctaHref: orderLink("seller", parties.orderId),
      accent: "success",
    });
  } catch (err) {
    console.error("[order-notifications] notifyDeliveryAccepted:", err);
  }
}

/** Called when buyer raises a dispute */
export async function notifyDisputeRaised(orderId: string, disputeMessage?: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.sellerEmail) return;
    const paragraphs: React.ReactNode[] = [
      <>
        The buyer has raised a dispute on order{" "}
        <strong>{parties.orderId.slice(0, 8)}</strong>.
      </>,
    ];
    if (disputeMessage) {
      paragraphs.push(<em>Buyer&apos;s message: &quot;{disputeMessage}&quot;</em>);
    }
    paragraphs.push(
      <>
        You have <strong>24 hours</strong> to respond. You can choose to
        resolve and resend, or escalate to arbitration. Open the order to
        take action.
      </>,
      ref(parties.orderId),
    );
    await send(parties.sellerEmail, "Dispute opened — action required within 24 hours", {
      title: "A dispute has been opened on your order",
      paragraphs,
      ctaLabel: "Respond to dispute",
      ctaHref: orderLink("seller", parties.orderId),
      accent: "destructive",
    });
  } catch (err) {
    console.error("[order-notifications] notifyDisputeRaised:", err);
  }
}

/** Called when seller acknowledges a dispute and agrees to re-dispatch */
export async function notifyDisputeAcknowledged(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(parties.buyerEmail, `${parties.businessName} has responded to your dispute`, {
      title: "The seller has responded to your dispute",
      paragraphs: [
        <>
          <strong>{parties.businessName}</strong> has acknowledged your
          dispute and committed to resolving it.
        </>,
        "They will resend or replace your order. You will receive a new dispatch notification once it is on its way.",
        ref(parties.orderId),
      ],
      ctaLabel: "View order",
      ctaHref: orderLink("buyer", parties.orderId),
      accent: "primary",
    });
  } catch (err) {
    console.error("[order-notifications] notifyDisputeAcknowledged:", err);
  }
}

/** Called when seller voluntarily refunds the buyer after a dispute */
export async function notifyRefundIssued(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(parties.buyerEmail, "Refund issued for your order", {
      title: "Your refund has been issued",
      paragraphs: [
        <>
          <strong>{parties.businessName}</strong> has issued a full refund
          for your order.
        </>,
        "The funds will be returned to your original payment method by TradeSafe. This typically takes 3–7 business days depending on your bank.",
        ref(parties.orderId),
      ],
      ctaLabel: "View order",
      ctaHref: orderLink("buyer", parties.orderId),
      accent: "success",
    });
  } catch (err) {
    console.error("[order-notifications] notifyRefundIssued:", err);
  }
}

/** Called when either party escalates to arbitration — both are notified */
export async function notifyArbitrationStarted(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties) return;

    const paragraphs: React.ReactNode[] = [
      "A dispute on this order has been escalated to the Survex arbitration team. The escrow funds are now frozen until a decision is made.",
      "Both parties may submit evidence through the order page. The Survex team will review all evidence and contact you with a resolution.",
      ref(parties.orderId),
    ];

    await Promise.all([
      parties.buyerEmail
        ? send(parties.buyerEmail, "Dispute escalated to arbitration — funds frozen", {
            title: "Your dispute has been escalated to arbitration",
            paragraphs,
            ctaLabel: "Submit evidence",
            ctaHref: orderLink("buyer", parties.orderId),
            accent: "destructive",
          })
        : null,
      parties.sellerEmail
        ? send(parties.sellerEmail, "Dispute escalated to arbitration — funds frozen", {
            title: "Dispute escalated to arbitration",
            paragraphs,
            ctaLabel: "Submit evidence",
            ctaHref: orderLink("seller", parties.orderId),
            accent: "destructive",
          })
        : null,
    ]);
  } catch (err) {
    console.error("[order-notifications] notifyArbitrationStarted:", err);
  }
}

/** Called when an order is cancelled — both parties are notified */
export async function notifyOrderCancelled(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties) return;

    await Promise.all([
      parties.buyerEmail
        ? send(parties.buyerEmail, "Your order has been cancelled", {
            title: "Your order has been cancelled",
            paragraphs: [
              <>
                Your order from <strong>{parties.businessName}</strong> has
                been cancelled.
              </>,
              "If funds were secured in escrow, a refund will be processed by TradeSafe and returned to your original payment method.",
              ref(parties.orderId),
            ],
            ctaLabel: "View order history",
            ctaHref: `${BASE}/customer-dashboard/orders`,
            accent: "warning",
          })
        : null,
      parties.sellerEmail
        ? send(parties.sellerEmail, "Order cancelled", {
            title: "An order has been cancelled",
            paragraphs: [
              <>
                Order <strong>{parties.orderId.slice(0, 8)}</strong> has been
                cancelled and the buyer will be refunded.
              </>,
              ref(parties.orderId),
            ],
            ctaLabel: "View orders",
            ctaHref: `${BASE}/dashboard/orders`,
            accent: "warning",
          })
        : null,
    ]);
  } catch (err) {
    console.error("[order-notifications] notifyOrderCancelled:", err);
  }
}

/** Called when a chat message is sent — notifies the other party */
export async function notifyNewMessage(
  orderId: string,
  senderProfileId: string,
  messagePreview: string,
) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties) return;

    const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
    if (!order) return;

    const isBuyer = order.profile_id === senderProfileId;
    const recipientEmail = isBuyer ? parties.sellerEmail : parties.buyerEmail;
    if (!recipientEmail) return;

    const senderLabel = isBuyer ? "The buyer" : parties.businessName;
    const recipientRole = isBuyer ? "seller" : "buyer";
    const truncated =
      messagePreview.length > 300
        ? `${messagePreview.slice(0, 300)}…`
        : messagePreview;

    await send(recipientEmail, `New message on order ${parties.orderId.slice(0, 8)}`, {
      title: "New message on your order",
      paragraphs: [
        <>
          <strong>{senderLabel}</strong> sent a message on order{" "}
          <strong>{parties.orderId.slice(0, 8)}</strong>: <em>&quot;{truncated}&quot;</em>
        </>,
        "Reply through the order chat in your dashboard.",
        ref(parties.orderId),
      ],
      ctaLabel: "Open order chat",
      ctaHref: orderLink(recipientRole, parties.orderId),
      accent: "primary",
    });
  } catch (err) {
    console.error("[order-notifications] notifyNewMessage:", err);
  }
}
