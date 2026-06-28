import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  arbitration_consent_requests,
  arbitration_decisions,
  arbitration_evidence,
  escrow_transaction_messages,
  escrow_transactions,
  orders,
  profiles,
} from "@/src/db/schema";
import { STORAGE_BUCKETS } from "@/src/lib/storage";
import { allocationAcceptDelivery } from "@/src/graphql/mutations/allocation-accept-delivery";
import { allocationDisputeDelivery } from "@/src/graphql/mutations/allocation-dispute-delivery";
import { cancelTransaction } from "@/src/graphql/mutations/cancel-or-refund-transaction";
import { ESCROW_STATUSES } from "@/src/lib/escrow-transactions";
import { calculateTransactionFees } from "@/src/lib/fee-calculator";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

async function assertAdmin(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email?.toLowerCase() ?? "";
  if (!data.user || !getAdminEmails().includes(email)) return null;
  return data.user;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ transactionId: string }> },
) {
  try {
    const supabase = await createClient();
    const admin = await assertAdmin(supabase);
    if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { transactionId } = await params;

    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, transactionId),
    });
    if (!transaction) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    const [buyer, seller] = await Promise.all([
      db.query.profiles.findFirst({ where: eq(profiles.id, transaction.buyer_id) }),
      db.query.profiles.findFirst({ where: eq(profiles.id, transaction.seller_id) }),
    ]);

    // Fee breakdown — use stored values if present, else calculate from the order total
    let feeBreakdown = {
      productSubtotal: Number(transaction.milestone_amount || 0),
      totalPayable: Number(transaction.total_payable || 0),
      tradeSafeFixedFee: Number(transaction.tradesafe_fixed_fee || 0),
      paymentProcessingFee: Number(transaction.payment_processing_fee || 0),
      vatOnFees: Number(transaction.vat_on_fees || 0),
      platformFee: Number(transaction.platform_fee || 0),
    };

    if (feeBreakdown.totalPayable === 0 && transaction.order_id) {
      const order = await db.query.orders.findFirst({
        where: eq(orders.id, transaction.order_id),
        columns: { total_amount: true },
      });
      if (order) {
        const checkoutTotal = Number(order.total_amount || 0);
        const fees = calculateTransactionFees(checkoutTotal);
        feeBreakdown = {
          productSubtotal: checkoutTotal,
          totalPayable: fees.totalPayable,
          tradeSafeFixedFee: fees.tradeSafeFixedFee,
          paymentProcessingFee: fees.paymentProcessingFee,
          vatOnFees: fees.vatOnFees,
          platformFee: fees.platformFee,
        };
      }
    }

    const evidence = await db.query.arbitration_evidence.findMany({
      where: eq(arbitration_evidence.escrow_transaction_id, transactionId),
      orderBy: (e, { asc }) => [asc(e.created_at)],
    });

    const evidenceWithUrls = await Promise.all(
      evidence.map(async (ev) => {
        const signedUrls: string[] = [];
        for (const path of ev.file_paths ?? []) {
          const { data } = await supabase.storage
            .from(STORAGE_BUCKETS.disputeEvidence)
            .createSignedUrl(path, 3600);
          if (data?.signedUrl) signedUrls.push(data.signedUrl);
        }
        return { ...ev, signedUrls };
      }),
    );

    const messages = await db.query.escrow_transaction_messages.findMany({
      where: eq(escrow_transaction_messages.transaction_id, transactionId),
      orderBy: (m, { asc }) => [asc(m.created_at)],
    });

    const decisions = await db.query.arbitration_decisions.findMany({
      where: eq(arbitration_decisions.escrow_transaction_id, transactionId),
      orderBy: (d, { desc }) => [desc(d.created_at)],
    });

    // Pending consent request (most recent, not yet executed/expired)
    const now = new Date().toISOString();
    const allConsent = await db.query.arbitration_consent_requests.findMany({
      where: eq(arbitration_consent_requests.escrow_transaction_id, transactionId),
      orderBy: (c, { desc }) => [desc(c.created_at)],
    });
    const pendingConsent = allConsent.find(
      (c) => !c.executed_at && c.expires_at > now,
    ) ?? null;

    return NextResponse.json({
      transaction,
      buyer: { email: buyer?.email, name: buyer?.name, id: buyer?.id },
      seller: { email: seller?.email, name: seller?.name, id: seller?.id },
      feeBreakdown,
      evidence: evidenceWithUrls,
      messages,
      decisions,
      pendingConsent,
    });
  } catch (error) {
    console.error("GET /api/admin/disputes/[transactionId] error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ transactionId: string }> },
) {
  try {
    const supabase = await createClient();
    const admin = await assertAdmin(supabase);
    if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { transactionId } = await params;
    const body = await request.json();
    const action = body.action as string;
    const adminEmail = admin.email!;
    const now = new Date().toISOString();

    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, transactionId),
    });
    if (!transaction) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    // ── Send consent request (Full Refund or Full Release) ──
    if (action === "send_consent_request") {
      const actionType = body.action_type as string;
      if (actionType !== "full_refund_buyer" && actionType !== "full_release_seller") {
        return NextResponse.json({ error: "Invalid action_type for consent" }, { status: 400 });
      }

      // Cancel any existing pending consent requests for this transaction
      const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      await db.insert(arbitration_consent_requests).values({
        escrow_transaction_id: transactionId,
        action_type: actionType,
        admin_notes: body.notes || "",
        admin_email: adminEmail,
        expires_at: expiry,
        created_at: now,
      });

      // Fire-and-forget emails to both parties
      const [buyer, seller] = await Promise.all([
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.buyer_id) }),
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.seller_id) }),
      ]);

      const actionLabel =
        actionType === "full_refund_buyer" ? "Full Refund to Buyer" : "Full Release to Seller";
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

      const emailHtml = (role: string, dashboardPath: string) => `
        <div style="background:#f8fafc;padding:40px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
          <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;padding:40px 32px">
            <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#7c3aed">Survex Arbitration</p>
            <h1 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#0f172a">Consent required: ${actionLabel}</h1>
            <p style="font-size:15px;line-height:24px;color:#374151">
              Following our arbitration review, the Survex team has proposed the following resolution for your dispute:
            </p>
            <div style="margin:16px 0;padding:16px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:10px">
              <p style="margin:0;font-size:16px;font-weight:700;color:#5b21b6">${actionLabel}</p>
              ${body.notes ? `<p style="margin:8px 0 0;font-size:14px;color:#6d28d9">${body.notes}</p>` : ""}
            </div>
            <p style="font-size:15px;line-height:24px;color:#374151">
              As the <strong>${role}</strong> on this transaction, you have <strong>24 hours</strong> to consent or reject this resolution via your order page.
            </p>
            <p style="font-size:13px;color:#94a3b8">
              If either party rejects, or if no response is received within 24 hours, the dispute will be escalated to TradeSafe for external arbitration.
            </p>
            <div style="margin:28px 0">
              <a href="${baseUrl}${dashboardPath}" style="display:inline-block;background:#5b21b6;color:#fff;text-decoration:none;padding:12px 24px;border-radius:10px;font-size:15px;font-weight:600">Review & respond</a>
            </div>
          </div>
        </div>`;

      if (transaction.order_id) {
        const { Resend } = await import("resend");
        const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
        if (resend) {
          await Promise.allSettled([
            buyer?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <onboarding@resend.dev>",
                  to: buyer.email,
                  subject: `[Action required] Consent requested: ${actionLabel}`,
                  html: emailHtml("buyer", `/customer-dashboard/orders/${transaction.order_id}`),
                })
              : null,
            seller?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <onboarding@resend.dev>",
                  to: seller.email,
                  subject: `[Action required] Consent requested: ${actionLabel}`,
                  html: emailHtml("seller", `/dashboard/orders/${transaction.order_id}`),
                })
              : null,
          ]);
        }
      }

      return NextResponse.json({
        success: `Consent request sent to both parties. They have 24 hours to respond.`,
        expiresAt: expiry,
      });
    }

    // ── Escalate to TradeSafe (immediate, no consent needed) ──
    if (action === "escalate_tradesafe") {
      const comment = body.notes || "Escalated to TradeSafe by platform admin for external arbitration.";
      await allocationDisputeDelivery({
        allocationId: transaction.tradesafe_allocation_id,
        comment,
      });

      await db
        .update(escrow_transactions)
        .set({
          status: ESCROW_STATUSES.ARBITRATION_ESCALATED,
          arbitration_at: transaction.arbitration_at ?? now,
          updated_at: now,
        })
        .where(eq(escrow_transactions.id, transactionId));

      await db.insert(arbitration_decisions).values({
        escrow_transaction_id: transactionId,
        admin_email: adminEmail,
        decision_type: "escalate_tradesafe",
        decision_notes: body.notes || "",
        executed_at: now,
        created_at: now,
      });

      return NextResponse.json({
        success: "Dispute escalated to TradeSafe. allocationDisputeDelivery executed.",
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/admin/disputes/[transactionId] error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
