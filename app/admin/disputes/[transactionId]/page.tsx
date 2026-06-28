"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type EvidenceItem = {
  id: string;
  submitter_role: "buyer" | "seller";
  description: string;
  file_paths: string[];
  signedUrls: string[];
  created_at: string;
};

type Message = {
  id: string;
  message: string;
  message_type: string;
  sender_id: string;
  created_at: string;
};

type Decision = {
  id: string;
  decision_type: string;
  partial_refund_buyer_amount: string | null;
  decision_notes: string;
  admin_email: string;
  executed_at: string | null;
  created_at: string;
};

type PendingConsent = {
  id: string;
  action_type: string;
  admin_notes: string | null;
  admin_email: string;
  buyer_consented_at: string | null;
  buyer_rejected_at: string | null;
  seller_consented_at: string | null;
  seller_rejected_at: string | null;
  expires_at: string;
  executed_at: string | null;
  created_at: string;
};

type FeeBreakdown = {
  productSubtotal: number;
  totalPayable: number;
  tradeSafeFixedFee: number;
  paymentProcessingFee: number;
  vatOnFees: number;
  platformFee: number;
};

type DisputeDetail = {
  transaction: {
    id: string;
    status: string;
    transaction_kind: string;
    dispute_count: number;
    tradesafe_transaction_id: string;
    tradesafe_allocation_id: string;
    arbitration_at: string | null;
    created_at: string;
  };
  buyer: { id: string; email: string | null; name: string | null };
  seller: { id: string; email: string | null; name: string | null };
  feeBreakdown: FeeBreakdown;
  evidence: EvidenceItem[];
  messages: Message[];
  decisions: Decision[];
  pendingConsent: PendingConsent | null;
};

const DECISION_LABELS: Record<string, string> = {
  full_refund_buyer: "Full Refund → Buyer",
  full_release_seller: "Full Release → Seller",
  escalate_tradesafe: "Escalated to TradeSafe",
};

function fmt(n: number) {
  return n.toFixed(2);
}

function isImage(url: string) {
  return /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(url);
}

function ConsentStatus({ consent }: { consent: PendingConsent }) {
  const expired = new Date(consent.expires_at) < new Date();
  const buyerResponded = !!(consent.buyer_consented_at || consent.buyer_rejected_at);
  const sellerResponded = !!(consent.seller_consented_at || consent.seller_rejected_at);

  return (
    <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 space-y-2 text-xs">
      <p className="text-xs font-semibold text-violet-800 uppercase tracking-wide">
        Pending consent — {DECISION_LABELS[consent.action_type] ?? consent.action_type}
      </p>
      {consent.admin_notes && (
        <p className="text-violet-700 italic">{consent.admin_notes}</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className={`rounded-lg p-2 text-center ${buyerResponded ? "bg-emerald-50 border border-emerald-200" : "bg-white border border-slate-200"}`}>
          <p className="font-medium text-slate-600">Buyer</p>
          {consent.buyer_consented_at && <p className="text-emerald-700 font-semibold">Consented ✓</p>}
          {consent.buyer_rejected_at && <p className="text-rose-700 font-semibold">Rejected ✗</p>}
          {!buyerResponded && <p className="text-slate-400">Awaiting…</p>}
        </div>
        <div className={`rounded-lg p-2 text-center ${sellerResponded ? "bg-emerald-50 border border-emerald-200" : "bg-white border border-slate-200"}`}>
          <p className="font-medium text-slate-600">Seller</p>
          {consent.seller_consented_at && <p className="text-emerald-700 font-semibold">Consented ✓</p>}
          {consent.seller_rejected_at && <p className="text-rose-700 font-semibold">Rejected ✗</p>}
          {!sellerResponded && <p className="text-slate-400">Awaiting…</p>}
        </div>
      </div>
      <p className="text-violet-600">
        Expires: {new Date(consent.expires_at).toLocaleString("en-ZA")}
        {expired && <span className="text-rose-600 font-medium ml-1">(expired)</span>}
      </p>
    </div>
  );
}

export default function AdminDisputeDetailPage() {
  const params = useParams();
  const transactionId = params.transactionId as string;

  const [data, setData] = useState<DisputeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [actionError, setActionError] = useState("");

  const load = async () => {
    try {
      const res = await fetch(`/api/admin/disputes/${transactionId}`);
      if (!res.ok) {
        setError("Failed to load dispute.");
        return;
      }
      setData(await res.json());
    } catch {
      setError("Failed to load dispute.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [transactionId]);

  const act = async (action: string, extra?: Record<string, unknown>) => {
    setBusy(action);
    setActionMsg("");
    setActionError("");
    try {
      const res = await fetch(`/api/admin/disputes/${transactionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, notes, ...extra }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setActionError(payload.error || "Action failed");
        return;
      }
      setActionMsg(payload.success || "Done");
      await load();
    } catch {
      setActionError("Action failed");
    } finally {
      setBusy("");
    }
  };

  if (loading) return <p className="text-sm text-slate-500 p-6">Loading…</p>;
  if (error || !data) return <p className="text-sm text-rose-600 p-6">{error || "Not found."}</p>;

  const { transaction, buyer, seller, feeBreakdown, evidence, messages, decisions, pendingConsent } = data;
  const buyerEvidence = evidence.filter((e) => e.submitter_role === "buyer");
  const sellerEvidence = evidence.filter((e) => e.submitter_role === "seller");
  const isResolved =
    transaction.status === "COMPLETED" ||
    transaction.status === "CANCELLED" ||
    transaction.status === "ARBITRATION" ||
    transaction.status === "ARBITRATION_PENDING" ||
    transaction.status === "ARBITRATION_ESCALATED";
  const hasPendingConsent = !!(pendingConsent && !pendingConsent.executed_at && new Date(pendingConsent.expires_at) > new Date());

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/disputes" className="text-sm text-slate-500 underline">
          ← All disputes
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Dispute {transaction.id.slice(0, 12)}…
          </h2>
          <Badge className="bg-rose-100 text-rose-800 border-rose-300 text-xs">
            {transaction.status.replace(/_/g, " ")}
          </Badge>
          <Badge variant="outline" className="text-xs">
            {transaction.transaction_kind}
          </Badge>
          <span className="text-xs text-rose-600 font-medium">
            Dispute #{transaction.dispute_count}
          </span>
        </div>
        {transaction.arbitration_at && (
          <p className="mt-1 text-xs text-slate-400">
            Escalated {new Date(transaction.arbitration_at).toLocaleString("en-ZA")}
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* ── Left: parties + fees + evidence + messages ── */}
        <div className="space-y-6">

          {/* Parties & fee breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Parties &amp; Financials</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-3 space-y-0.5">
                  <p className="text-xs text-slate-400 uppercase tracking-wide">Buyer</p>
                  <p className="font-medium text-slate-900">{buyer.name || "—"}</p>
                  <p className="text-xs text-slate-500">{buyer.email}</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 space-y-0.5">
                  <p className="text-xs text-slate-400 uppercase tracking-wide">Seller</p>
                  <p className="font-medium text-slate-900">{seller.name || "—"}</p>
                  <p className="text-xs text-slate-500">{seller.email}</p>
                </div>
              </div>

              {/* Fee breakdown */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
                <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Fee breakdown</p>
                <div className="flex justify-between text-slate-600">
                  <span>Product subtotal (seller payout)</span>
                  <span className="font-medium">R{fmt(feeBreakdown.productSubtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>TradeSafe fixed fee</span>
                  <span>R{fmt(feeBreakdown.tradeSafeFixedFee)}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>Payment processing fee (2.5%)</span>
                  <span>R{fmt(feeBreakdown.paymentProcessingFee)}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>VAT on fees (15%)</span>
                  <span>R{fmt(feeBreakdown.vatOnFees)}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>Platform protection fee (7.5%)</span>
                  <span>R{fmt(feeBreakdown.platformFee)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900 border-t pt-2">
                  <span>Total paid by buyer</span>
                  <span>R{fmt(feeBreakdown.totalPayable)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Evidence */}
          {[
            { label: "Buyer evidence", items: buyerEvidence },
            { label: "Seller evidence", items: sellerEvidence },
          ].map(({ label, items }) => (
            <Card key={label}>
              <CardHeader>
                <CardTitle>{label}</CardTitle>
                <CardDescription>
                  {items.length === 0
                    ? "No evidence submitted yet."
                    : `${items.length} submission${items.length > 1 ? "s" : ""}`}
                </CardDescription>
              </CardHeader>
              {items.length > 0 && (
                <CardContent className="space-y-4">
                  {items.map((ev) => (
                    <div key={ev.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                      <p className="text-xs text-slate-400">
                        {new Date(ev.created_at).toLocaleString("en-ZA")}
                      </p>
                      {ev.description && (
                        <p className="text-sm text-slate-700 whitespace-pre-wrap">{ev.description}</p>
                      )}
                      {ev.signedUrls.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {ev.signedUrls.map((url, i) =>
                            isImage(url) ? (
                              <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                                <img
                                  src={url}
                                  alt={`evidence-${i}`}
                                  className="h-24 w-24 rounded-lg object-cover border border-slate-200 hover:opacity-80 transition"
                                />
                              </a>
                            ) : (
                              <a
                                key={i}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-primary hover:bg-slate-100"
                              >
                                Document {i + 1} →
                              </a>
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
          ))}

          {/* Messages */}
          <Card>
            <CardHeader>
              <CardTitle>Dispute messages</CardTitle>
              <CardDescription>Chat and system events for this transaction</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 max-h-96 overflow-y-auto">
              {messages.length === 0 ? (
                <p className="text-sm text-slate-400">No messages.</p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3 text-xs ${
                      m.message_type === "dispute_comment"
                        ? "bg-rose-50 border border-rose-200"
                        : m.message_type === "dispute_response"
                          ? "bg-blue-50 border border-blue-200"
                          : m.message_type === "system"
                            ? "bg-slate-50 border border-slate-200 text-slate-500"
                            : "bg-white border border-slate-200"
                    }`}
                  >
                    <span className="font-medium uppercase tracking-wide mr-2">
                      [{m.message_type.replace(/_/g, " ")}]
                    </span>
                    {m.message}
                    <span className="ml-2 text-slate-400">
                      · {new Date(m.created_at).toLocaleString("en-ZA")}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* ── Right: admin actions + decision history ── */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Admin decision</CardTitle>
              <CardDescription>
                {transaction.status === "ARBITRATION" ||
                transaction.status === "ARBITRATION_PENDING" ||
                transaction.status === "ARBITRATION_ESCALATED"
                  ? "Escalated to TradeSafe. Their arbitration team is now handling this dispute."
                  : transaction.status === "COMPLETED"
                    ? "Funds released to seller."
                    : transaction.status === "CANCELLED"
                      ? "Transaction cancelled — buyer refunded."
                      : "Issue a ruling after reviewing evidence from both parties."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isResolved && (
                <>
                  {/* Pending consent status */}
                  {hasPendingConsent && pendingConsent && (
                    <ConsentStatus consent={pendingConsent} />
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="admin-notes">Decision notes</Label>
                    <Textarea
                      id="admin-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Explain the reasoning for your decision. This is sent to both parties."
                      rows={3}
                      disabled={!!busy}
                    />
                  </div>

                  {/* ── Full Refund ── */}
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 space-y-2">
                    <p className="text-xs font-semibold text-rose-900">Full Refund → Buyer</p>
                    <p className="text-xs text-rose-700">
                      Sends a consent request to both parties. Once both agree, TradeSafe cancels
                      the transaction and the buyer is fully refunded.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full border-rose-300 text-rose-800 hover:bg-rose-100"
                      onClick={() =>
                        act("send_consent_request", { action_type: "full_refund_buyer" })
                      }
                      disabled={!!busy || hasPendingConsent}
                    >
                      {busy === "send_consent_request"
                        ? "Sending…"
                        : hasPendingConsent
                          ? "Consent already pending"
                          : "Send Consent Request"}
                    </Button>
                  </div>

                  {/* ── Full Release ── */}
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2">
                    <p className="text-xs font-semibold text-emerald-900">Full Release → Seller</p>
                    <p className="text-xs text-emerald-700">
                      Sends a consent request to both parties. Once both agree, TradeSafe releases
                      funds in full to the seller.
                    </p>
                    <Button
                      size="sm"
                      className="w-full bg-emerald-700 hover:bg-emerald-800"
                      onClick={() =>
                        act("send_consent_request", { action_type: "full_release_seller" })
                      }
                      disabled={!!busy || hasPendingConsent}
                    >
                      {busy === "send_consent_request"
                        ? "Sending…"
                        : hasPendingConsent
                          ? "Consent already pending"
                          : "Send Consent Request"}
                    </Button>
                  </div>

                  {/* ── Escalate to TradeSafe (immediate) ── */}
                  <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                    <p className="text-xs font-semibold text-slate-700">Escalate to TradeSafe</p>
                    <p className="text-xs text-slate-500">
                      Runs <code className="bg-slate-100 px-1 rounded">allocationStartDelivery</code> then{" "}
                      <code className="bg-slate-100 px-1 rounded">allocationDisputeDelivery</code> immediately.
                      No consent required — TradeSafe's team then arbitrates directly.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => act("escalate_tradesafe")}
                      disabled={!!busy}
                    >
                      {busy === "escalate_tradesafe" ? "Escalating…" : "Escalate to TradeSafe"}
                    </Button>
                  </div>
                </>
              )}

              {actionMsg && (
                <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-sm text-emerald-800">
                  {actionMsg}
                </p>
              )}
              {actionError && <p className="text-sm text-rose-600">{actionError}</p>}
            </CardContent>
          </Card>

          {/* Decision history */}
          {decisions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Decision history</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {decisions.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {DECISION_LABELS[d.decision_type] ?? d.decision_type}
                      </span>
                      <span className="text-slate-400">
                        {new Date(d.created_at).toLocaleString("en-ZA")}
                      </span>
                    </div>
                    {d.decision_notes && (
                      <p className="text-slate-600 whitespace-pre-wrap">{d.decision_notes}</p>
                    )}
                    <p className="text-slate-400">By {d.admin_email}</p>
                    {d.executed_at && (
                      <p className="text-emerald-700">
                        Executed {new Date(d.executed_at).toLocaleString("en-ZA")}
                      </p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
