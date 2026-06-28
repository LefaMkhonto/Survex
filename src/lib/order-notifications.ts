/**
 * Fire-and-forget email notifications for every product order lifecycle event.
 * All functions swallow errors so email failures never block user actions.
 */

import { Resend } from "resend";
import { db } from "@/src/db";
import { businesses, orders, profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";

function resend() {
  return process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
}

const FROM = "Survex <onboarding@resend.dev>";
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

type Parties = NonNullable<Awaited<ReturnType<typeof getOrderParties>>>;

async function send(to: string, subject: string, html: string) {
  const r = resend();
  if (!r) return;
  try {
    await r.emails.send({ from: FROM, to, subject, html });
  } catch (err) {
    console.error("[order-notifications] email send failed:", err);
  }
}

function orderLink(role: "buyer" | "seller", orderId: string) {
  if (role === "buyer") return `${BASE}/customer-dashboard/orders/${orderId}`;
  return `${BASE}/dashboard/orders/${orderId}`;
}

function baseHtml(title: string, body: string, ctaLabel: string, ctaHref: string) {
  return `
    <div style="background:#f8fafc;padding:40px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
      <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;padding:40px 32px">
        <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0f766e">Survex</p>
        <h1 style="margin:0 0 20px;font-size:24px;font-weight:700;color:#0f172a">${title}</h1>
        ${body}
        <div style="margin:28px 0">
          <a href="${ctaHref}" style="display:inline-block;background:#0f172a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:10px;font-size:15px;font-weight:600">${ctaLabel}</a>
        </div>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 0">
        <p style="margin:16px 0 0;font-size:12px;color:#94a3b8">Survex — South Africa's escrow-protected marketplace</p>
      </div>
    </div>`;
}

function p(text: string) {
  return `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#374151">${text}</p>`;
}

function ref(orderId: string) {
  return `<p style="margin:0 0 16px;font-size:13px;color:#94a3b8">Order ref: ${orderId.slice(0, 8)}</p>`;
}

// ── Notification functions ────────────────────────────────────────────────────

/** Called when TradeSafe confirms payment — buyer receives funds-secured confirmation */
export async function notifyPaymentConfirmed(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    const html = baseHtml(
      "Your payment is secured in escrow",
      p(`Your funds for order <strong>${parties.orderId.slice(0, 8)}</strong> from <strong>${parties.businessName}</strong> are now held securely in TradeSafe escrow.`) +
      p("The seller has been notified and will dispatch your order. You will receive a notification when it's on its way.") +
      ref(parties.orderId),
      "Track your order",
      orderLink("buyer", parties.orderId),
    );
    await send(parties.buyerEmail, "Your payment is secured — order confirmed", html);
  } catch (err) {
    console.error("[order-notifications] notifyPaymentConfirmed:", err);
  }
}

/** Called when seller dispatches the order */
export async function notifyOrderDispatched(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    const html = baseHtml(
      "Your order is on its way",
      p(`Good news — <strong>${parties.businessName}</strong> has dispatched your order.`) +
      p("You will be notified once the seller marks the order as delivered. At that point you will have 24 hours to accept or open a dispute.") +
      ref(parties.orderId),
      "View order details",
      orderLink("buyer", parties.orderId),
    );
    await send(parties.buyerEmail, `Your order from ${parties.businessName} has been dispatched`, html);
  } catch (err) {
    console.error("[order-notifications] notifyOrderDispatched:", err);
  }
}

/** Called when seller marks delivery as confirmed — buyer must accept or dispute */
export async function notifyDeliveryPendingConfirmation(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    const html = baseHtml(
      "Your delivery needs your confirmation",
      p(`The seller (<strong>${parties.businessName}</strong>) has marked your order as delivered.`) +
      p("Please review the delivery and either <strong>accept it</strong> (which releases payment to the seller) or <strong>open a dispute</strong> if there is a problem. You have <strong>24 hours</strong> to respond.") +
      ref(parties.orderId),
      "Review delivery",
      orderLink("buyer", parties.orderId),
    );
    await send(parties.buyerEmail, "Action required: confirm or dispute your delivery", html);
  } catch (err) {
    console.error("[order-notifications] notifyDeliveryPendingConfirmation:", err);
  }
}

/** Called when buyer accepts delivery — seller gets notified funds are being released */
export async function notifyDeliveryAccepted(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.sellerEmail) return;
    const html = baseHtml(
      "Buyer accepted delivery — funds are being released",
      p("Great news! The buyer has confirmed receipt of their order. The escrow funds are now being released to you.") +
      p("Payments are typically processed within 1–3 business days by TradeSafe.") +
      ref(parties.orderId),
      "View order",
      orderLink("seller", parties.orderId),
    );
    await send(parties.sellerEmail, "Delivery accepted — funds releasing to you", html);
  } catch (err) {
    console.error("[order-notifications] notifyDeliveryAccepted:", err);
  }
}

/** Called when buyer raises a dispute */
export async function notifyDisputeRaised(orderId: string, disputeMessage?: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.sellerEmail) return;
    const html = baseHtml(
      "A dispute has been opened on your order",
      p(`The buyer has raised a dispute on order <strong>${parties.orderId.slice(0, 8)}</strong>.`) +
      (disputeMessage ? p(`<em>Buyer's message: "${disputeMessage}"</em>`) : "") +
      p("You have <strong>24 hours</strong> to respond. You can choose to resolve and resend, or escalate to arbitration. Open the order to take action.") +
      ref(parties.orderId),
      "Respond to dispute",
      orderLink("seller", parties.orderId),
    );
    await send(parties.sellerEmail, "Dispute opened — action required within 24 hours", html);
  } catch (err) {
    console.error("[order-notifications] notifyDisputeRaised:", err);
  }
}

/** Called when seller acknowledges a dispute and agrees to re-dispatch */
export async function notifyDisputeAcknowledged(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    const html = baseHtml(
      "The seller has responded to your dispute",
      p(`<strong>${parties.businessName}</strong> has acknowledged your dispute and committed to resolving it.`) +
      p("They will resend or replace your order. You will receive a new dispatch notification once it is on its way.") +
      ref(parties.orderId),
      "View order",
      orderLink("buyer", parties.orderId),
    );
    await send(parties.buyerEmail, `${parties.businessName} has responded to your dispute`, html);
  } catch (err) {
    console.error("[order-notifications] notifyDisputeAcknowledged:", err);
  }
}

/** Called when seller voluntarily refunds the buyer after a dispute */
export async function notifyRefundIssued(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    const html = baseHtml(
      "Your refund has been issued",
      p(`<strong>${parties.businessName}</strong> has issued a full refund for your order.`) +
      p("The funds will be returned to your original payment method by TradeSafe. This typically takes 3–7 business days depending on your bank.") +
      ref(parties.orderId),
      "View order",
      orderLink("buyer", parties.orderId),
    );
    await send(parties.buyerEmail, "Refund issued for your order", html);
  } catch (err) {
    console.error("[order-notifications] notifyRefundIssued:", err);
  }
}

/** Called when either party escalates to arbitration — both are notified */
export async function notifyArbitrationStarted(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties) return;

    const sharedBody =
      p("A dispute on this order has been escalated to the Survex arbitration team. The escrow funds are now frozen until a decision is made.") +
      p("Both parties may submit evidence through the order page. The Survex team will review all evidence and contact you with a resolution.") +
      ref(parties.orderId);

    const [buyerHtml, sellerHtml] = [
      baseHtml("Your dispute has been escalated to arbitration", sharedBody, "Submit evidence", orderLink("buyer", parties.orderId)),
      baseHtml("Dispute escalated to arbitration", sharedBody, "Submit evidence", orderLink("seller", parties.orderId)),
    ];

    await Promise.all([
      parties.buyerEmail ? send(parties.buyerEmail, "Dispute escalated to arbitration — funds frozen", buyerHtml) : null,
      parties.sellerEmail ? send(parties.sellerEmail, "Dispute escalated to arbitration — funds frozen", sellerHtml) : null,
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

    const buyerHtml = baseHtml(
      "Your order has been cancelled",
      p(`Your order from <strong>${parties.businessName}</strong> has been cancelled.`) +
      p("If funds were secured in escrow, a refund will be processed by TradeSafe and returned to your original payment method.") +
      ref(parties.orderId),
      "View order history",
      `${BASE}/customer-dashboard/orders`,
    );
    const sellerHtml = baseHtml(
      "An order has been cancelled",
      p(`Order <strong>${parties.orderId.slice(0, 8)}</strong> has been cancelled and the buyer will be refunded.`) +
      ref(parties.orderId),
      "View orders",
      `${BASE}/dashboard/orders`,
    );

    await Promise.all([
      parties.buyerEmail ? send(parties.buyerEmail, "Your order has been cancelled", buyerHtml) : null,
      parties.sellerEmail ? send(parties.sellerEmail, "Order cancelled", sellerHtml) : null,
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

    const html = baseHtml(
      "New message on your order",
      p(`<strong>${senderLabel}</strong> sent a message on order <strong>${parties.orderId.slice(0, 8)}</strong>:`) +
      `<blockquote style="margin:0 0 16px;padding:12px 16px;background:#f8fafc;border-left:3px solid #e2e8f0;border-radius:4px;font-size:14px;color:#374151;font-style:italic">${messagePreview.slice(0, 300)}${messagePreview.length > 300 ? "…" : ""}</blockquote>` +
      p("Reply through the order chat in your dashboard.") +
      ref(parties.orderId),
      "Open order chat",
      orderLink(recipientRole, parties.orderId),
    );
    await send(recipientEmail, `New message on order ${parties.orderId.slice(0, 8)}`, html);
  } catch (err) {
    console.error("[order-notifications] notifyNewMessage:", err);
  }
}
