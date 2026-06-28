"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import EvidenceSubmissionDialog from "@/components/common/EvidenceSubmissionDialog";
import DisputeCountdown from "@/components/common/DisputeCountdown";

type Props = {
  orderId: string;
  escrowId: string | null;
  orderStatus: string;
  escrowStatus: string;
  disputeCount: number;
  lastActionAt?: string | null;
};

export default function SellerOrderActions({
  orderId,
  escrowId,
  orderStatus,
  escrowStatus,
  disputeCount,
  lastActionAt,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Dispatch form state
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingLink, setTrackingLink] = useState("");
  const [estimatedDate, setEstimatedDate] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");

  // Dispute response
  const [disputeResponse, setDisputeResponse] = useState("");
  const [escalateReason, setEscalateReason] = useState("");
  // Cancel / refund
  const [cancelReason, setCancelReason] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const post = async (action: string, body?: Record<string, unknown>) => {
    setBusy(action);
    setError("");
    setMessage("");

    try {
      const res = await fetch(`/api/seller-orders/${orderId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...body }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || "Action failed");
        return;
      }
      setMessage(payload.success || "Done");
      router.refresh();
    } catch {
      setError("Action failed");
    } finally {
      setBusy("");
    }
  };

  // Post-dispute state: escrow returned to INITIATED after seller acknowledged a dispute.
  // dispute_count > 0 distinguishes this from a fresh funds_received state.
  const isPostDisputeResolution =
    orderStatus === "funds_received" && disputeCount > 0;

  const canDispatch = orderStatus === "funds_received";
  const canConfirmDelivery = orderStatus === "in_transit";
  // Cancellation is permanently closed once any dispute has occurred.
  const canCancel = orderStatus === "funds_received" && disputeCount === 0;
  const canRefundBuyer = isPostDisputeResolution;
  const isDisputed = escrowStatus === "DISPUTED";
  const isInPlatformArbitration = escrowStatus === "FUNDS_FROZEN_FOR_DISPUTE";
  const isEscalatedToTradeSafe =
    escrowStatus === "ARBITRATION" ||
    escrowStatus === "ARBITRATION_PENDING" ||
    escrowStatus === "ARBITRATION_ESCALATED";
  const isArbitration = isInPlatformArbitration || isEscalatedToTradeSafe;

  const hasAnyAction =
    canDispatch ||
    canConfirmDelivery ||
    canCancel ||
    canRefundBuyer ||
    isDisputed ||
    isArbitration;

  if (!hasAnyAction) return null;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-slate-900">Actions</h3>
        <p className="text-xs text-slate-500">Take the next step in the order lifecycle.</p>
      </div>

      {/* Dispatch */}
      {canDispatch ? (
        <div className="space-y-3 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-medium text-slate-900">Send for delivery</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="courier">Courier</Label>
              <Input
                id="courier"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="e.g. Courier Guy"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tracking">Tracking #</Label>
              <Input
                id="tracking"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="e.g. CG1234567"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="trackingLink">Tracking URL</Label>
              <Input
                id="trackingLink"
                value={trackingLink}
                onChange={(e) => setTrackingLink(e.target.value)}
                placeholder="https://track.courierguy.co.za/…"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="estDate">Est. delivery date</Label>
              <Input
                id="estDate"
                type="date"
                value={estimatedDate}
                onChange={(e) => setEstimatedDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="notes">Notes for buyer</Label>
              <Input
                id="notes"
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>
          <Button
            className="w-full"
            onClick={() =>
              post("dispatch", {
                courierName,
                trackingNumber,
                trackingLink,
                estimatedDeliveryDate: estimatedDate || undefined,
                deliveryNotes,
              })
            }
            disabled={busy === "dispatch"}
          >
            {busy === "dispatch" ? "Dispatching…" : "Mark as Dispatched"}
          </Button>
        </div>
      ) : null}

      {/* Confirm delivery */}
      {canConfirmDelivery ? (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-medium text-slate-900">Confirm delivery</p>
          <p className="text-xs text-slate-500">
            Mark the item as delivered. The buyer will have 24 hours to accept or dispute.
          </p>
          <Button
            className="w-full"
            onClick={() => post("confirm_delivery")}
            disabled={busy === "confirm_delivery"}
          >
            {busy === "confirm_delivery" ? "Confirming…" : "Confirm Delivery"}
          </Button>
        </div>
      ) : null}

      {/* Cancel (before dispatch, no prior disputes) */}
      {canCancel ? (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-medium text-slate-900">Cancel order</p>
          <p className="text-xs text-slate-500">
            Funds are secured but not yet dispatched. Cancelling now will refund the buyer immediately.
          </p>
          <Textarea
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Reason for cancellation"
            rows={2}
          />
          <Button
            variant="outline"
            className="w-full border-red-200 text-red-700 hover:bg-red-50"
            onClick={() => post("cancel", { message: cancelReason })}
            disabled={busy === "cancel"}
          >
            {busy === "cancel" ? "Cancelling…" : "Cancel Order"}
          </Button>
        </div>
      ) : null}

      {/* Refund buyer — only after a dispute has been acknowledged */}
      {canRefundBuyer ? (
        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-900">Issue refund</p>
          <p className="text-xs text-amber-800">
            If you do not intend to resend the product, you may refund the buyer. This
            permanently closes the order. This option is only available because a dispute was raised.
          </p>
          <Textarea
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Reason for refund (optional)"
            rows={2}
          />
          <Button
            variant="outline"
            className="w-full border-amber-400 text-amber-900 hover:bg-amber-100"
            onClick={() => post("refund_buyer", { message: refundReason })}
            disabled={busy === "refund_buyer"}
          >
            {busy === "refund_buyer" ? "Issuing refund…" : "Refund Buyer"}
          </Button>
        </div>
      ) : null}

      {/* Dispute response */}
      {isDisputed ? (
        <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
          <p className="text-sm font-medium text-rose-900">Dispute #{disputeCount} — Respond required</p>
          {lastActionAt && (
            <DisputeCountdown disputeRaisedAt={lastActionAt} />
          )}
          <p className="text-xs text-rose-700">
            The buyer has raised a dispute. Respond before the timer expires or the dispute will auto-escalate to arbitration.
          </p>

          {/* Option A: Resolve and re-dispatch */}
          <div className="space-y-2 rounded-lg border border-rose-200 bg-white/60 p-2">
            <p className="text-xs font-semibold text-rose-900">Option A — Resolve &amp; resend</p>
            <Textarea
              value={disputeResponse}
              onChange={(e) => setDisputeResponse(e.target.value)}
              placeholder="Explain your resolution or what replacement action you'll take…"
              rows={3}
            />
            <Button
              className="w-full"
              onClick={() =>
                post("acknowledge_dispute", { message: disputeResponse })
              }
              disabled={busy === "acknowledge_dispute" || !disputeResponse.trim()}
            >
              {busy === "acknowledge_dispute" ? "Responding…" : "Respond &amp; Resend Product"}
            </Button>
          </div>

          {/* Option B: Escalate to arbitration */}
          <div className="space-y-2 rounded-lg border border-rose-300 bg-white/60 p-2">
            <p className="text-xs font-semibold text-rose-900">Option B — Escalate to arbitration</p>
            <p className="text-xs text-rose-700">
              If you believe this dispute is unjustified, escalate to the Survex team. Funds will be
              frozen until the platform makes a final decision.
            </p>
            <Textarea
              value={escalateReason}
              onChange={(e) => setEscalateReason(e.target.value)}
              placeholder="Explain why you believe the dispute is unjustified…"
              rows={2}
            />
            <Button
              variant="outline"
              className="w-full border-rose-300 text-rose-800 hover:bg-rose-100"
              onClick={() =>
                post("escalate_arbitration", { message: escalateReason })
              }
              disabled={busy === "escalate_arbitration"}
            >
              {busy === "escalate_arbitration" ? "Escalating…" : "Escalate to Arbitration"}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Platform arbitration — funds frozen, evidence can be submitted */}
      {isInPlatformArbitration ? (
        <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
          <div>
            <p className="text-sm font-medium text-rose-900">Escalated to arbitration</p>
            <p className="text-xs text-rose-800 mt-1">
              Funds are frozen. The Survex team will review evidence from both parties and contact
              you with a resolution. Submitting evidence helps us reach a fair outcome for you.
            </p>
          </div>
          {escrowId && (
            <EvidenceSubmissionDialog
              escrowTransactionId={escrowId}
              submitterRole="seller"
            />
          )}
        </div>
      ) : null}

      {/* Escalated to TradeSafe — no further platform action */}
      {isEscalatedToTradeSafe ? (
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">
          <p className="font-medium text-orange-900">Escalated to TradeSafe</p>
          <p className="mt-1">
            This dispute has been handed to TradeSafe&apos;s arbitration team. They will review
            the matter independently and contact both parties with their final decision.
            No further action is required from you on this platform.
          </p>
        </div>
      ) : null}

      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
