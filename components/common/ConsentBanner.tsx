"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type ConsentState = {
  id: string;
  action_type: "full_refund_buyer" | "full_release_seller";
  admin_notes: string | null;
  expires_at: string;
  my_consented_at: string | null;
  my_rejected_at: string | null;
  buyer_responded: boolean;
  seller_responded: boolean;
};

type Props = {
  escrowTransactionId: string;
  /** pass "buyer" or "seller" so the fetch URL is correct */
  role: "buyer" | "seller";
  onOutcome?: () => void;
};

const ACTION_LABELS: Record<string, string> = {
  full_refund_buyer: "Full Refund to Buyer",
  full_release_seller: "Full Release to Seller",
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function useCountdown(expiresAt: string | null) {
  const [ms, setMs] = useState(() =>
    expiresAt ? Math.max(0, new Date(expiresAt).getTime() - Date.now()) : 0,
  );
  useEffect(() => {
    if (!expiresAt) return;
    const iv = setInterval(() => {
      setMs(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    }, 1000);
    return () => clearInterval(iv);
  }, [expiresAt]);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return { expired: ms === 0, label: `${pad(h)}h ${pad(m)}m ${pad(s)}s` };
}

export default function ConsentBanner({ escrowTransactionId, role, onOutcome }: Props) {
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  const { expired, label } = useCountdown(consent?.expires_at ?? null);

  const load = async () => {
    try {
      const res = await fetch(`/api/disputes/${escrowTransactionId}/consent`);
      if (!res.ok) return;
      const data = await res.json();
      setConsent(data.consent ?? null);
    } catch {
      // silently ignore — not a critical error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [escrowTransactionId]);

  const respond = async (decision: "consent" | "reject") => {
    setBusy(decision);
    setError("");
    setResult("");
    try {
      const res = await fetch(`/api/disputes/${escrowTransactionId}/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || "Failed to submit response.");
        return;
      }
      setResult(payload.success || "Response recorded.");
      onOutcome?.();
      await load();
    } catch {
      setError("Failed to submit response.");
    } finally {
      setBusy("");
    }
  };

  if (loading || !consent) return null;

  const alreadyResponded = !!(consent.my_consented_at || consent.my_rejected_at);
  const actionLabel = ACTION_LABELS[consent.action_type] ?? consent.action_type;
  const isConsented = !!consent.my_consented_at;
  const isRejected = !!consent.my_rejected_at;

  return (
    <div className="rounded-2xl border border-violet-300 bg-violet-50 p-4 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-block rounded-full bg-violet-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-800">
          Arbitration Decision — Consent Required
        </span>
        {!expired && !alreadyResponded && (
          <span className="text-xs font-mono text-violet-700">{label} remaining</span>
        )}
        {expired && !alreadyResponded && (
          <span className="text-xs text-rose-600 font-medium">Expired</span>
        )}
      </div>

      {/* Proposed action */}
      <div className="rounded-xl border border-violet-200 bg-white px-4 py-3 space-y-1">
        <p className="text-xs text-violet-500 font-medium uppercase tracking-wide">Proposed resolution</p>
        <p className="text-base font-semibold text-violet-900">{actionLabel}</p>
        {consent.admin_notes && (
          <p className="text-sm text-slate-600 mt-1">{consent.admin_notes}</p>
        )}
      </div>

      <p className="text-sm text-violet-800">
        Following the arbitration review, the Survex team has proposed the above resolution.
        Both parties must consent within the time window for it to be executed.
        If either party rejects, the dispute is escalated to TradeSafe.
      </p>

      {/* Response area */}
      {result ? (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">
          {result}
        </div>
      ) : alreadyResponded ? (
        <div className="rounded-lg bg-slate-100 border border-slate-200 p-3 text-sm text-slate-700">
          {isConsented && "You have consented to this resolution. Waiting for the other party."}
          {isRejected && "You have rejected this resolution. The dispute will be escalated to TradeSafe."}
        </div>
      ) : expired ? (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
          The consent window has expired. The dispute will be escalated to TradeSafe.
        </div>
      ) : (
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1 border-rose-300 text-rose-700 hover:bg-rose-50"
            onClick={() => respond("reject")}
            disabled={!!busy}
          >
            {busy === "reject" ? "Submitting…" : "Reject"}
          </Button>
          <Button
            className="flex-1 bg-violet-700 hover:bg-violet-800"
            onClick={() => respond("consent")}
            disabled={!!busy}
          >
            {busy === "consent" ? "Submitting…" : "I Consent"}
          </Button>
        </div>
      )}

      {/* Other-party status */}
      <div className="flex gap-4 text-xs text-violet-600">
        <span>
          Buyer:{" "}
          {consent.buyer_responded ? (
            <span className="font-medium text-emerald-700">responded</span>
          ) : (
            <span className="text-slate-400">awaiting</span>
          )}
        </span>
        <span>
          Seller:{" "}
          {consent.seller_responded ? (
            <span className="font-medium text-emerald-700">responded</span>
          ) : (
            <span className="text-slate-400">awaiting</span>
          )}
        </span>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
