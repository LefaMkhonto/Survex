/**
 * Typed fire-and-forget email helpers for all Survex notification triggers.
 * All functions swallow errors — email failures never block the primary action.
 */

import { render } from "@react-email/render";
import { db } from "@/src/db";
import {
  profiles,
  businesses,
  orders,
  order_items,
  listing,
  service_conversations,
  quotes,
  quote_line_items,
  service_milestones,
  service_milestone_allocations,
} from "@/src/db/schema";
import { asc, eq, inArray } from "drizzle-orm";
import { getResend, FROM } from "./resend";
import { buildAttachmentSummary, type AttachmentSummaryItem } from "./attachment-summary";

import WelcomeSurvexEmail from "./templates/welcome";
import ServiceMessageEmail from "./templates/service-message";
import OrderReceiptBuyerEmail from "./templates/order-receipt-buyer";
import OrderNewSellerEmail from "./templates/order-new-seller";
import QuoteSentEmail from "./templates/quote-sent";
import QuoteResponseEmail from "./templates/quote-response";
import MilestoneDeliveryStartedEmail from "./templates/milestone-delivery-started";
import MilestoneDeliveryCompletedEmail from "./templates/milestone-delivery-completed";
import MilestoneFundsReleasedEmail from "./templates/milestone-funds-released";
import MilestonePaymentReceivedEmail from "./templates/milestone-payment-received";
import MilestoneDisputedEmail from "./templates/milestone-disputed";
import MilestoneCancelledEmail from "./templates/milestone-cancelled";
import WithdrawalCompletedEmail from "./templates/withdrawal-completed";
import { WITHDRAWAL_FEE_ZAR, subtractCurrency } from "@/src/lib/money";

// ── Internal helpers ──────────────────────────────────────────────────────────

async function getProfileEmail(profileId: string): Promise<string | null> {
  const p = await db.query.profiles.findFirst({
    where: eq(profiles.id, profileId),
    columns: { email: true },
  });
  return p?.email ?? null;
}

async function getProfileName(profileId: string): Promise<string> {
  const p = await db.query.profiles.findFirst({
    where: eq(profiles.id, profileId),
    columns: { name: true, surname: true },
  });
  return p?.name ? `${p.name} ${p.surname ?? ""}`.trim() : "Customer";
}

async function sendHtml(to: string, subject: string, html: string) {
  const r = getResend();
  if (!r) return;
  await r.emails.send({ from: FROM, to, subject, html });
}

async function renderAndSend(
  to: string,
  subject: string,
  element: React.ReactElement,
) {
  const html = await render(element);
  await sendHtml(to, subject, html);
}

// ── Milestone context ─────────────────────────────────────────────────────────

interface MilestoneCtx {
  milestone: { title: string; amount: string };
  conversationId: string;
  businessName: string;
  buyerEmail: string | null;
  sellerEmail: string | null;
  buyerName: string;
  allAllocations: { milestoneId: string; sequenceNumber: number }[];
  currentSequence: number;
}

async function getMilestoneCtx(
  allocationId: string,
): Promise<MilestoneCtx | null> {
  const allocation = await db.query.service_milestone_allocations.findFirst({
    where: eq(service_milestone_allocations.id, allocationId),
  });
  if (!allocation) return null;

  const [milestone, quote] = await Promise.all([
    db.query.service_milestones.findFirst({
      where: eq(service_milestones.id, allocation.milestone_id),
    }),
    db.query.quotes.findFirst({
      where: eq(quotes.id, allocation.quote_id),
    }),
  ]);
  if (!quote) return null;

  const conversation = await db.query.service_conversations.findFirst({
    where: eq(service_conversations.id, quote.conversation_id),
  });
  if (!conversation) return null;

  const business = await db.query.businesses.findFirst({
    where: eq(businesses.id, conversation.business_id),
    columns: { profiles_id: true, name: true },
  });
  if (!business?.profiles_id) return null;

  const allAllocationsRaw =
    await db.query.service_milestone_allocations.findMany({
      where: eq(service_milestone_allocations.quote_id, quote.id),
      orderBy: [asc(service_milestone_allocations.sequence_number)],
      columns: { milestone_id: true, sequence_number: true },
    });

  const [buyerEmail, sellerEmail, buyerName] = await Promise.all([
    getProfileEmail(conversation.customer_profile_id),
    getProfileEmail(business.profiles_id),
    getProfileName(conversation.customer_profile_id),
  ]);

  return {
    milestone: {
      title: milestone?.title ?? "Milestone",
      amount: milestone?.amount ?? allocation.amount ?? "0.00",
    },
    conversationId: conversation.id,
    businessName: business.name ?? "Business",
    buyerEmail,
    sellerEmail,
    buyerName,
    allAllocations: allAllocationsRaw.map((a) => ({
      milestoneId: a.milestone_id,
      sequenceNumber: a.sequence_number,
    })),
    currentSequence: allocation.sequence_number,
  };
}

// ── Public send functions ─────────────────────────────────────────────────────

/** Welcome email sent after a new profile is created. */
export async function sendWelcomeEmail(params: {
  email: string;
  name: string;
}) {
  try {
    const html = await render(WelcomeSurvexEmail({ name: params.name }));
    await sendHtml(
      params.email,
      "Welcome to Survex — your escrow-protected marketplace",
      html,
    );
  } catch (err) {
    console.error("[email] sendWelcomeEmail failed:", { to: params.email, err });
  }
}

/**
 * Notification sent to the OTHER party when a service_message is inserted.
 * The sender is never emailed.
 */
export async function sendServiceMessageNotification(params: {
  conversationId: string;
  senderProfileId: string;
  senderRole: "CUSTOMER" | "BUSINESS";
  messageBody: string;
  attachments?: AttachmentSummaryItem[];
}) {
  try {
    const conversation = await db.query.service_conversations.findFirst({
      where: eq(service_conversations.id, params.conversationId),
    });
    if (!conversation) return;

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, conversation.business_id),
      columns: { profiles_id: true, name: true },
    });
    if (!business?.profiles_id) return;

    const isSenderCustomer = params.senderRole === "CUSTOMER";
    const recipientProfileId = isSenderCustomer
      ? business.profiles_id
      : conversation.customer_profile_id;
    const recipientRole: "buyer" | "seller" = isSenderCustomer
      ? "seller"
      : "buyer";

    const [recipientEmail, senderName] = await Promise.all([
      getProfileEmail(recipientProfileId),
      isSenderCustomer
        ? getProfileName(conversation.customer_profile_id)
        : Promise.resolve(business.name ?? "Business"),
    ]);

    if (!recipientEmail) return;

    const attachmentSummary = buildAttachmentSummary(params.attachments ?? []);

    const html = await render(
      ServiceMessageEmail({
        senderName,
        messageBody: params.messageBody,
        conversationId: params.conversationId,
        role: recipientRole,
        attachmentSummary,
      }),
    );
    await sendHtml(
      recipientEmail,
      `New message from ${senderName}`,
      html,
    );
  } catch (err) {
    console.error("[email] sendServiceMessageNotification failed:", {
      conversationId: params.conversationId,
      err,
    });
  }
}

/**
 * Buyer receipt + seller notification on product order payment confirmed.
 * Replaces notifyPaymentConfirmed in handle-payment-success.ts.
 */
export async function sendProductOrderEmails(orderId: string) {
  try {
    const order = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
    });
    if (!order?.profile_id || !order.business_id) return;

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, order.business_id),
      columns: { profiles_id: true, name: true },
    });
    if (!business?.profiles_id) return;

    // Fetch order items with listing titles
    const items = await db.query.order_items.findMany({
      where: eq(order_items.order_id, orderId),
    });

    const listingIds = items
      .map((i) => i.listing_id)
      .filter(Boolean) as string[];

    const listings =
      listingIds.length > 0
        ? await db.query.listing.findMany({
            where: inArray(listing.id, listingIds),
            columns: { id: true, title: true },
          })
        : [];

    const listingMap = Object.fromEntries(listings.map((l) => [l.id, l.title]));

    const lineItems = items.map((item) => ({
      title: item.listing_id ? (listingMap[item.listing_id] ?? "Item") : "Item",
      quantity: item.quantity,
      unitPrice: String(item.unit_price),
      lineTotal: String(item.line_total),
    }));

    const total = String(order.total_amount ?? "0.00");

    const [buyerEmail, sellerEmail, buyerName] = await Promise.all([
      getProfileEmail(order.profile_id),
      getProfileEmail(business.profiles_id),
      getProfileName(order.profile_id),
    ]);

    const deliveryParts = [
      order.street,
      order.city || order.town,
      order.province,
      order.postalCode,
    ].filter(Boolean);
    const deliveryAddress =
      deliveryParts.length > 0 ? deliveryParts.join(", ") : undefined;

    await Promise.all([
      buyerEmail
        ? renderAndSend(
            buyerEmail,
            `Order confirmed — ${business.name ?? "your order"} (ref ${orderId.slice(0, 8)})`,
            OrderReceiptBuyerEmail({
              orderId,
              businessName: business.name ?? "Business",
              items: lineItems,
              total,
              deliveryAddress,
            }),
          )
        : null,
      sellerEmail
        ? renderAndSend(
            sellerEmail,
            `New order from ${buyerName} (ref ${orderId.slice(0, 8)})`,
            OrderNewSellerEmail({
              orderId,
              buyerName,
              items: lineItems,
              total,
            }),
          )
        : null,
    ]);
  } catch (err) {
    console.error("[email] sendProductOrderEmails failed:", { orderId, err });
  }
}

/** Email buyer when seller creates a new quote. */
export async function sendQuoteSentToBuyer(quoteId: string) {
  try {
    const quote = await db.query.quotes.findFirst({
      where: eq(quotes.id, quoteId),
    });
    if (!quote) return;

    const [lineItems, milestones, conversation] = await Promise.all([
      db.query.quote_line_items.findMany({
        where: eq(quote_line_items.quote_id, quoteId),
        orderBy: [asc(quote_line_items.display_order)],
      }),
      db.query.service_milestones.findMany({
        where: eq(service_milestones.quote_id, quoteId),
        orderBy: [asc(service_milestones.display_order)],
      }),
      db.query.service_conversations.findFirst({
        where: eq(service_conversations.id, quote.conversation_id),
      }),
    ]);
    if (!conversation) return;

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, conversation.business_id),
      columns: { name: true },
    });

    const buyerEmail = await getProfileEmail(conversation.customer_profile_id);
    if (!buyerEmail) return;

    const html = await render(
      QuoteSentEmail({
        conversationId: conversation.id,
        businessName: business?.name ?? "Business",
        total: String(quote.total),
        lineItems: lineItems.map((li) => ({
          description: li.description,
          quantity: String(li.quantity),
          unitPrice: String(li.unit_price),
          lineTotal: String(li.line_total),
        })),
        milestones: milestones.map((m) => ({
          title: m.title,
          amount: String(m.amount),
        })),
        notes: quote.notes || undefined,
      }),
    );
    await sendHtml(
      buyerEmail,
      `${business?.name ?? "A business"} sent you a quote — R ${quote.total}`,
      html,
    );
  } catch (err) {
    console.error("[email] sendQuoteSentToBuyer failed:", { quoteId, err });
  }
}

/** Emails both parties when buyer accepts a quote. */
export async function sendQuoteAcceptedEmails(quoteId: string) {
  await _sendQuoteResponseEmails(quoteId, "accepted");
}

/** Emails both parties when buyer declines a quote. */
export async function sendQuoteDeclinedEmails(quoteId: string) {
  await _sendQuoteResponseEmails(quoteId, "declined");
}

async function _sendQuoteResponseEmails(
  quoteId: string,
  action: "accepted" | "declined",
) {
  try {
    const quote = await db.query.quotes.findFirst({
      where: eq(quotes.id, quoteId),
    });
    if (!quote) return;

    const [lineItems, milestones, conversation] = await Promise.all([
      db.query.quote_line_items.findMany({
        where: eq(quote_line_items.quote_id, quoteId),
        orderBy: [asc(quote_line_items.display_order)],
      }),
      db.query.service_milestones.findMany({
        where: eq(service_milestones.quote_id, quoteId),
        orderBy: [asc(service_milestones.display_order)],
      }),
      db.query.service_conversations.findFirst({
        where: eq(service_conversations.id, quote.conversation_id),
      }),
    ]);
    if (!conversation) return;

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, conversation.business_id),
      columns: { profiles_id: true, name: true },
    });
    if (!business?.profiles_id) return;

    const [buyerEmail, sellerEmail, buyerName] = await Promise.all([
      getProfileEmail(conversation.customer_profile_id),
      getProfileEmail(business.profiles_id),
      getProfileName(conversation.customer_profile_id),
    ]);

    const sharedLineItems = lineItems.map((li) => ({
      description: li.description,
      quantity: String(li.quantity),
      unitPrice: String(li.unit_price),
      lineTotal: String(li.line_total),
    }));

    const sharedMilestones = milestones.map((m) => ({
      title: m.title,
      amount: String(m.amount),
    }));

    const total = String(quote.total);
    const subjectPrefix = action === "accepted" ? "Quote accepted" : "Quote declined";

    await Promise.all([
      sellerEmail
        ? renderAndSend(
            sellerEmail,
            `${subjectPrefix} by ${buyerName}`,
            QuoteResponseEmail({
              action,
              role: "seller",
              conversationId: conversation.id,
              total,
              lineItems: sharedLineItems,
              milestones: sharedMilestones,
              buyerName,
            }),
          )
        : null,
      buyerEmail
        ? renderAndSend(
            buyerEmail,
            `${subjectPrefix} — ${business.name ?? "quote"}`,
            QuoteResponseEmail({
              action,
              role: "buyer",
              conversationId: conversation.id,
              total,
              lineItems: sharedLineItems,
              milestones: sharedMilestones,
              businessName: business.name ?? undefined,
            }),
          )
        : null,
    ]);
  } catch (err) {
    console.error("[email] sendQuoteResponseEmails failed:", { quoteId, action, err });
  }
}

/** Both parties notified when seller starts delivery on a milestone. */
export async function sendMilestoneDeliveryStartedEmails(allocationId: string) {
  try {
    const ctx = await getMilestoneCtx(allocationId);
    if (!ctx) return;

    const props = {
      milestoneTitle: ctx.milestone.title,
      milestoneAmount: ctx.milestone.amount,
      conversationId: ctx.conversationId,
      businessName: ctx.businessName,
    };

    await Promise.all([
      ctx.buyerEmail
        ? renderAndSend(
            ctx.buyerEmail,
            `${ctx.businessName} started work on "${ctx.milestone.title}"`,
            MilestoneDeliveryStartedEmail({ ...props, role: "buyer" }),
          )
        : null,
      ctx.sellerEmail
        ? renderAndSend(
            ctx.sellerEmail,
            `Delivery started — "${ctx.milestone.title}"`,
            MilestoneDeliveryStartedEmail({ ...props, role: "seller" }),
          )
        : null,
    ]);
  } catch (err) {
    console.error("[email] sendMilestoneDeliveryStartedEmails failed:", {
      allocationId,
      err,
    });
  }
}

/** Both parties notified when seller marks a milestone as delivered. */
export async function sendMilestoneDeliveryCompletedEmails(
  allocationId: string,
) {
  try {
    const ctx = await getMilestoneCtx(allocationId);
    if (!ctx) return;

    const props = {
      milestoneTitle: ctx.milestone.title,
      milestoneAmount: ctx.milestone.amount,
      conversationId: ctx.conversationId,
      businessName: ctx.businessName,
    };

    await Promise.all([
      ctx.buyerEmail
        ? renderAndSend(
            ctx.buyerEmail,
            `Action required: review delivery for "${ctx.milestone.title}"`,
            MilestoneDeliveryCompletedEmail({ ...props, role: "buyer" }),
          )
        : null,
      ctx.sellerEmail
        ? renderAndSend(
            ctx.sellerEmail,
            `Delivery marked complete — awaiting buyer confirmation`,
            MilestoneDeliveryCompletedEmail({ ...props, role: "seller" }),
          )
        : null,
    ]);
  } catch (err) {
    console.error("[email] sendMilestoneDeliveryCompletedEmails failed:", {
      allocationId,
      err,
    });
  }
}

/** Both parties notified when buyer accepts delivery and funds are released. */
/** Both parties notified once TradeSafe confirms a milestone payment landed in escrow. */
export async function sendMilestonePaymentReceivedEmails(allocationId: string) {
  try {
    const ctx = await getMilestoneCtx(allocationId);
    if (!ctx) return;

    const props = {
      milestoneTitle: ctx.milestone.title,
      milestoneAmount: ctx.milestone.amount,
      conversationId: ctx.conversationId,
      businessName: ctx.businessName,
    };

    await Promise.all([
      ctx.buyerEmail
        ? renderAndSend(
            ctx.buyerEmail,
            `Payment confirmed — "${ctx.milestone.title}"`,
            MilestonePaymentReceivedEmail({ ...props, role: "buyer" }),
          )
        : null,
      ctx.sellerEmail
        ? renderAndSend(
            ctx.sellerEmail,
            `Payment received — "${ctx.milestone.title}"`,
            MilestonePaymentReceivedEmail({ ...props, role: "seller" }),
          )
        : null,
    ]);
  } catch (err) {
    console.error("[email] sendMilestonePaymentReceivedEmails failed:", {
      allocationId,
      err,
    });
  }
}

export async function sendMilestoneFundsReleasedEmails(allocationId: string) {
  try {
    const ctx = await getMilestoneCtx(allocationId);
    if (!ctx) return;

    // Check if there is a next milestone
    const nextAlloc = ctx.allAllocations.find(
      (a) => a.sequenceNumber === ctx.currentSequence + 1,
    );
    let nextMilestoneTitle: string | undefined;
    if (nextAlloc) {
      const nextMilestone = await db.query.service_milestones.findFirst({
        where: eq(service_milestones.id, nextAlloc.milestoneId),
        columns: { title: true },
      });
      nextMilestoneTitle = nextMilestone?.title;
    }

    const props = {
      milestoneTitle: ctx.milestone.title,
      milestoneAmount: ctx.milestone.amount,
      conversationId: ctx.conversationId,
      businessName: ctx.businessName,
      hasNextMilestone: !!nextAlloc,
      nextMilestoneTitle,
    };

    await Promise.all([
      ctx.buyerEmail
        ? renderAndSend(
            ctx.buyerEmail,
            `Funds released for "${ctx.milestone.title}"`,
            MilestoneFundsReleasedEmail({ ...props, role: "buyer" }),
          )
        : null,
      ctx.sellerEmail
        ? renderAndSend(
            ctx.sellerEmail,
            `Funds released — "${ctx.milestone.title}"`,
            MilestoneFundsReleasedEmail({ ...props, role: "seller" }),
          )
        : null,
    ]);
  } catch (err) {
    console.error("[email] sendMilestoneFundsReleasedEmails failed:", {
      allocationId,
      err,
    });
  }
}

/** Both parties notified when a milestone is disputed. */
export async function sendMilestoneDisputedEmails(params: {
  allocationId: string;
  message?: string;
}) {
  try {
    const ctx = await getMilestoneCtx(params.allocationId);
    if (!ctx) return;

    const props = {
      milestoneTitle: ctx.milestone.title,
      milestoneAmount: ctx.milestone.amount,
      conversationId: ctx.conversationId,
      businessName: ctx.businessName,
      disputeMessage: params.message,
    };

    await Promise.all([
      ctx.buyerEmail
        ? renderAndSend(
            ctx.buyerEmail,
            `Dispute submitted for "${ctx.milestone.title}"`,
            MilestoneDisputedEmail({ ...props, role: "buyer" }),
          )
        : null,
      ctx.sellerEmail
        ? renderAndSend(
            ctx.sellerEmail,
            `Dispute opened on "${ctx.milestone.title}" — respond within 24h`,
            MilestoneDisputedEmail({ ...props, role: "seller" }),
          )
        : null,
    ]);
  } catch (err) {
    console.error("[email] sendMilestoneDisputedEmails failed:", {
      allocationId: params.allocationId,
      err,
    });
  }
}

/** Both parties notified when a milestone is cancelled. */
export async function sendMilestoneCancelledEmails(allocationId: string) {
  try {
    const ctx = await getMilestoneCtx(allocationId);
    if (!ctx) return;

    const props = {
      milestoneTitle: ctx.milestone.title,
      milestoneAmount: ctx.milestone.amount,
      conversationId: ctx.conversationId,
      businessName: ctx.businessName,
    };

    await Promise.all([
      ctx.buyerEmail
        ? renderAndSend(
            ctx.buyerEmail,
            `Milestone cancelled — "${ctx.milestone.title}"`,
            MilestoneCancelledEmail({ ...props, role: "buyer" }),
          )
        : null,
      ctx.sellerEmail
        ? renderAndSend(
            ctx.sellerEmail,
            `Milestone cancelled — "${ctx.milestone.title}"`,
            MilestoneCancelledEmail({ ...props, role: "seller" }),
          )
        : null,
    ]);
  } catch (err) {
    console.error("[email] sendMilestoneCancelledEmails failed:", {
      allocationId,
      err,
    });
  }
}

/** Sent to the requester once a withdrawal has been submitted to TradeSafe. */
export async function sendWithdrawalCompletedEmail(profileId: string, amount: number) {
  try {
    const email = await getProfileEmail(profileId);
    if (!email) return;

    const profile = await db.query.profiles.findFirst({
      where: eq(profiles.id, profileId),
      columns: { business_owner: true },
    });

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const financesUrl = profile?.business_owner
      ? `${baseUrl}/dashboard/finances`
      : `${baseUrl}/customer-dashboard/finances`;

    const netAmount = subtractCurrency(amount, WITHDRAWAL_FEE_ZAR);

    await renderAndSend(
      email,
      `Withdrawal of R${amount.toFixed(2)} submitted`,
      WithdrawalCompletedEmail({
        amount: amount.toFixed(2),
        fee: WITHDRAWAL_FEE_ZAR.toFixed(2),
        netAmount: netAmount.toFixed(2),
        financesUrl,
      }),
    );
  } catch (err) {
    console.error("[email] sendWithdrawalCompletedEmail failed:", { profileId, err });
  }
}
