/**
 * Shared email notifications for arbitration-lifecycle transitions
 * (entering Stage 1 local Survex arbitration, entering Stage 2 external
 * TradeSafe arbitration). Works for both product orders and service
 * milestones, since both are rows in `escrow_transactions`.
 */

import { render } from "@react-email/render";
import { db } from "@/src/db";
import { escrow_transactions, quotes } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { getParticipantEmails } from "@/src/lib/escrow-transactions";
import { getResend, FROM } from "@/lib/email/resend";
import ArbitrationOpenedEmail from "@/lib/email/templates/arbitration-opened";
import ArbitrationEscalatedEmail from "@/lib/email/templates/arbitration-escalated";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

type EscrowTransactionRow = typeof escrow_transactions.$inferSelect;

/**
 * Resolves each party's dashboard link for a transaction. Product orders
 * link to the order page; service milestones have no order_id, so this
 * resolves through quote_id -> quotes.conversation_id to link to the chat
 * instead. Returns null if the necessary id is missing (nothing to link to).
 */
export async function resolveDashboardLinks(
  transaction: EscrowTransactionRow,
): Promise<{ buyerHref: string; sellerHref: string } | null> {
  if (transaction.transaction_kind === "product") {
    if (!transaction.order_id) return null;
    return {
      buyerHref: `${BASE_URL}/customer-dashboard/orders/${transaction.order_id}`,
      sellerHref: `${BASE_URL}/dashboard/orders/${transaction.order_id}`,
    };
  }

  if (!transaction.quote_id) return null;
  const quote = await db.query.quotes.findFirst({
    where: eq(quotes.id, transaction.quote_id),
    columns: { conversation_id: true },
  });
  if (!quote) return null;

  return {
    buyerHref: `${BASE_URL}/customer-dashboard/chats/${quote.conversation_id}`,
    sellerHref: `${BASE_URL}/dashboard/chats/${quote.conversation_id}`,
  };
}

/** Sent when a transaction first enters Stage 1 (FUNDS_FROZEN_FOR_DISPUTE). */
export async function notifyArbitrationOpened(transactionId: string) {
  try {
    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, transactionId),
    });
    if (!transaction) return;

    const [links, { buyerEmail, sellerEmail }] = await Promise.all([
      resolveDashboardLinks(transaction),
      getParticipantEmails(transaction),
    ]);
    if (!links) return;

    const resend = getResend();
    if (!resend) return;

    await Promise.allSettled([
      buyerEmail
        ? resend.emails.send({
            from: FROM,
            to: buyerEmail,
            subject: "Your transaction has entered arbitration",
            html: await render(
              ArbitrationOpenedEmail({ role: "buyer", dashboardHref: links.buyerHref }),
            ),
          })
        : null,
      sellerEmail
        ? resend.emails.send({
            from: FROM,
            to: sellerEmail,
            subject: "Your transaction has entered arbitration",
            html: await render(
              ArbitrationOpenedEmail({ role: "seller", dashboardHref: links.sellerHref }),
            ),
          })
        : null,
    ]);
  } catch (err) {
    console.error("[arbitration-notifications] notifyArbitrationOpened:", err);
  }
}

/** Sent when a transaction reaches Stage 2 (ARBITRATION_ESCALATED). */
export async function notifyArbitrationEscalated(
  transactionId: string,
  reason: "admin_escalated" | "party_rejected",
) {
  try {
    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, transactionId),
    });
    if (!transaction) return;

    const [links, { buyerEmail, sellerEmail }] = await Promise.all([
      resolveDashboardLinks(transaction),
      getParticipantEmails(transaction),
    ]);
    if (!links) return;

    const resend = getResend();
    if (!resend) return;

    await Promise.allSettled([
      buyerEmail
        ? resend.emails.send({
            from: FROM,
            to: buyerEmail,
            subject: "Your case has been escalated to TradeSafe",
            html: await render(
              ArbitrationEscalatedEmail({ reason, role: "buyer", dashboardHref: links.buyerHref }),
            ),
          })
        : null,
      sellerEmail
        ? resend.emails.send({
            from: FROM,
            to: sellerEmail,
            subject: "Your case has been escalated to TradeSafe",
            html: await render(
              ArbitrationEscalatedEmail({ reason, role: "seller", dashboardHref: links.sellerHref }),
            ),
          })
        : null,
    ]);
  } catch (err) {
    console.error("[arbitration-notifications] notifyArbitrationEscalated:", err);
  }
}
