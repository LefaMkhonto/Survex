import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  arbitration_consent_requests,
  arbitration_decisions,
  escrow_transactions,
  orders,
  profiles,
  service_milestone_allocations,
} from "@/src/db/schema";
import { allocationAcceptDelivery } from "@/src/graphql/mutations/allocation-accept-delivery";
import { allocationDisputeDelivery } from "@/src/graphql/mutations/allocation-dispute-delivery";
import { cancelTransaction } from "@/src/graphql/mutations/cancel-or-refund-transaction";
import { ESCROW_STATUSES } from "@/src/lib/escrow-transactions";
import { TRADE_SAFE_ALLOCATION_STATES } from "@/src/lib/milestone-state";
import { updateTradeSafeAllocationState } from "@/src/lib/milestone-state-server";
import { cascadeQuoteCancellation } from "@/src/lib/quote-cancellation";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/** GET — returns the active pending consent request for a transaction (buyer or seller) */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ transactionId: string }> },
) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { transactionId } = await params;
    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, transactionId),
    });
    if (!transaction) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const isBuyer = transaction.buyer_id === authData.user.id;
    const isSeller = transaction.seller_id === authData.user.id;
    if (!isBuyer && !isSeller) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const now = new Date().toISOString();
    const requests = await db.query.arbitration_consent_requests.findMany({
      where: eq(arbitration_consent_requests.escrow_transaction_id, transactionId),
      orderBy: (c, { desc }) => [desc(c.created_at)],
    });

    const pending = requests.find((c) => !c.executed_at && c.expires_at > now) ?? null;

    if (!pending) {
      return NextResponse.json({ consent: null });
    }

    // Determine this caller's consent status
    const myConsent = isBuyer
      ? { consented_at: pending.buyer_consented_at, rejected_at: pending.buyer_rejected_at }
      : { consented_at: pending.seller_consented_at, rejected_at: pending.seller_rejected_at };

    return NextResponse.json({
      consent: {
        id: pending.id,
        action_type: pending.action_type,
        admin_notes: pending.admin_notes,
        expires_at: pending.expires_at,
        my_consented_at: myConsent.consented_at,
        my_rejected_at: myConsent.rejected_at,
        buyer_responded: !!(pending.buyer_consented_at || pending.buyer_rejected_at),
        seller_responded: !!(pending.seller_consented_at || pending.seller_rejected_at),
      },
    });
  } catch (error) {
    console.error("GET /api/disputes/[transactionId]/consent error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

/** POST — buyer or seller submits their consent or rejection */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ transactionId: string }> },
) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { transactionId } = await params;
    const body = await request.json();
    const decision = body.decision as "consent" | "reject";

    if (decision !== "consent" && decision !== "reject") {
      return NextResponse.json({ error: "decision must be 'consent' or 'reject'" }, { status: 400 });
    }

    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, transactionId),
    });
    if (!transaction) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const isBuyer = transaction.buyer_id === authData.user.id;
    const isSeller = transaction.seller_id === authData.user.id;
    if (!isBuyer && !isSeller) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const now = new Date().toISOString();
    const requests = await db.query.arbitration_consent_requests.findMany({
      where: eq(arbitration_consent_requests.escrow_transaction_id, transactionId),
      orderBy: (c, { desc }) => [desc(c.created_at)],
    });

    const pending = requests.find((c) => !c.executed_at && c.expires_at > now);
    if (!pending) {
      return NextResponse.json({ error: "No active consent request found" }, { status: 404 });
    }

    // Record this party's decision
    const updateField =
      decision === "consent"
        ? isBuyer
          ? { buyer_consented_at: now }
          : { seller_consented_at: now }
        : isBuyer
          ? { buyer_rejected_at: now }
          : { seller_rejected_at: now };

    await db
      .update(arbitration_consent_requests)
      .set(updateField)
      .where(eq(arbitration_consent_requests.id, pending.id));

    // Re-fetch to check if both parties have now responded
    const updated = await db.query.arbitration_consent_requests.findFirst({
      where: eq(arbitration_consent_requests.id, pending.id),
    });
    if (!updated) {
      return NextResponse.json({ success: "Response recorded" });
    }

    const bothConsented = !!(updated.buyer_consented_at && updated.seller_consented_at);
    const eitherRejected = !!(updated.buyer_rejected_at || updated.seller_rejected_at);

    // ── If either party rejects → run TradeSafe mutations and escalate ──
    if (eitherRejected) {
      try {
        await allocationDisputeDelivery({
          allocationId: transaction.tradesafe_allocation_id,
          comment: "Auto-escalated to TradeSafe: a party rejected the admin-proposed resolution.",
        });
      } catch (mutationErr) {
        console.error("[consent] TradeSafe escalation mutations failed:", mutationErr);
        // Continue — record the decision even if TradeSafe API call failed
      }

      // Update escrow and order status — handed to TradeSafe (Stage 2 arbitration)
      await db
        .update(escrow_transactions)
        .set({
          status: ESCROW_STATUSES.ARBITRATION_ESCALATED,
          arbitration_at: transaction.arbitration_at ?? now,
          updated_at: now,
        })
        .where(eq(escrow_transactions.id, transactionId));

      if (transaction.order_id) {
        await db
          .update(orders)
          .set({ status: "disputed", updated_at: now })
          .where(eq(orders.id, transaction.order_id));
      }

      await db
        .update(arbitration_consent_requests)
        .set({ executed_at: now })
        .where(eq(arbitration_consent_requests.id, pending.id));

      await db.insert(arbitration_decisions).values({
        escrow_transaction_id: transactionId,
        admin_email: pending.admin_email,
        decision_type: "escalate_tradesafe",
        decision_notes: "Auto-escalated: a party rejected the proposed resolution. TradeSafe mutations executed.",
        executed_at: now,
        created_at: now,
      });

      return NextResponse.json({
        success: "You have rejected the proposed resolution. The dispute has been escalated to TradeSafe.",
        outcome: "rejected",
      });
    }

    // ── If both consent → execute the action ──
    if (bothConsented) {
      if (updated.action_type === "full_refund_buyer") {
        await cancelTransaction({
          id: transaction.tradesafe_transaction_id,
          comment: updated.admin_notes || "Admin-mediated resolution: full refund to buyer. Both parties consented.",
        });

        await db
          .update(escrow_transactions)
          .set({ status: ESCROW_STATUSES.CANCELLED, cancelled_at: now, updated_at: now })
          .where(eq(escrow_transactions.id, transactionId));

        if (transaction.order_id) {
          await db
            .update(orders)
            .set({ status: "cancelled", updated_at: now })
            .where(eq(orders.id, transaction.order_id));
        }
      } else if (updated.action_type === "full_release_seller") {
        await allocationAcceptDelivery({ id: transaction.tradesafe_allocation_id });

        await db
          .update(escrow_transactions)
          .set({ status: ESCROW_STATUSES.COMPLETED, completed_at: now, updated_at: now })
          .where(eq(escrow_transactions.id, transactionId));

        if (transaction.order_id) {
          await db
            .update(orders)
            .set({ status: "funds_released", completed_at: now, updated_at: now })
            .where(eq(orders.id, transaction.order_id));
        }
      }

      // For service milestones, sync the local allocation so the milestone
      // lifecycle and sequential unlock stay correct. (Products have no
      // allocation rows; their order status is updated above instead.)
      if (
        transaction.transaction_kind === "service_milestone" &&
        transaction.milestone_id
      ) {
        try {
          const allocation =
            await db.query.service_milestone_allocations.findFirst({
              where: eq(
                service_milestone_allocations.milestone_id,
                transaction.milestone_id,
              ),
            });

          if (allocation) {
            if (updated.action_type === "full_refund_buyer") {
              await updateTradeSafeAllocationState({
                milestoneId: allocation.milestone_id,
                allocationId: allocation.id,
                state: TRADE_SAFE_ALLOCATION_STATES.CANCELED,
                cancelledAt: now,
                lastSyncedAt: now,
              });

              if (
                transaction.quote_id &&
                allocation.sequence_number !== undefined
              ) {
                await cascadeQuoteCancellation({
                  quoteId: transaction.quote_id,
                  startingSequence: allocation.sequence_number,
                  cancelledAt: now,
                });
              }
            } else if (updated.action_type === "full_release_seller") {
              // Releasing the disputed milestone unlocks the next one
              // (canProceed requires the previous allocation = FUNDS_RELEASED).
              await updateTradeSafeAllocationState({
                milestoneId: allocation.milestone_id,
                allocationId: allocation.id,
                state: TRADE_SAFE_ALLOCATION_STATES.FUNDS_RELEASED,
                releasedAt: now,
                lastSyncedAt: now,
              });
            }
          }
        } catch (syncErr) {
          console.error(
            "[consent] failed to sync service milestone allocation:",
            syncErr,
          );
        }
      }

      await db
        .update(arbitration_consent_requests)
        .set({ executed_at: now })
        .where(eq(arbitration_consent_requests.id, pending.id));

      await db.insert(arbitration_decisions).values({
        escrow_transaction_id: transactionId,
        admin_email: pending.admin_email,
        decision_type: updated.action_type,
        decision_notes: `${updated.admin_notes || ""} (Executed after both parties consented.)`,
        executed_at: now,
        created_at: now,
      });

      // Notify both parties via email
      const [buyer, seller] = await Promise.all([
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.buyer_id) }),
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.seller_id) }),
      ]);

      const actionLabel =
        updated.action_type === "full_refund_buyer" ? "Full Refund to Buyer" : "Full Release to Seller";
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

      const outcomeHtml = (role: string, dashboardPath: string) => `
        <div style="background:#f8fafc;padding:40px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
          <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;padding:40px 32px">
            <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#059669">Survex Arbitration</p>
            <h1 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#0f172a">Dispute resolved: ${actionLabel}</h1>
            <p style="font-size:15px;line-height:24px;color:#374151">
              Both parties have consented to the proposed resolution. The following action has been executed:
            </p>
            <div style="margin:16px 0;padding:16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px">
              <p style="margin:0;font-size:16px;font-weight:700;color:#065f46">${actionLabel}</p>
            </div>
            <a href="${baseUrl}${dashboardPath}" style="display:inline-block;background:#065f46;color:#fff;text-decoration:none;padding:12px 24px;border-radius:10px;font-size:15px;font-weight:600">View order</a>
          </div>
        </div>`;

      try {
        const { Resend } = await import("resend");
        const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
        if (resend && transaction.order_id) {
          await Promise.allSettled([
            buyer?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <onboarding@resend.dev>",
                  to: buyer.email,
                  subject: `Dispute resolved: ${actionLabel}`,
                  html: outcomeHtml("buyer", `/customer-dashboard/orders/${transaction.order_id}`),
                })
              : null,
            seller?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <onboarding@resend.dev>",
                  to: seller.email,
                  subject: `Dispute resolved: ${actionLabel}`,
                  html: outcomeHtml("seller", `/dashboard/orders/${transaction.order_id}`),
                })
              : null,
          ]);
        }
      } catch {}

      return NextResponse.json({
        success: `Both parties consented. ${actionLabel} executed.`,
        outcome: "executed",
      });
    }

    return NextResponse.json({ success: "Response recorded. Waiting for the other party." });
  } catch (error) {
    console.error("POST /api/disputes/[transactionId]/consent error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
