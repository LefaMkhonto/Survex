"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "next/navigation";
import { useState } from "react";
import EvidenceSubmissionDialog from "@/components/common/EvidenceSubmissionDialog";

type Props = {
  orderId: string;
  escrowId: string | null;
  escrowStatus: string;
  orderStatus: string;
};

export default function ProductOrderActions({
  orderId,
  escrowId,
  escrowStatus,
  orderStatus,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [rating, setRating] = useState("5");
  const [reviewComment, setReviewComment] = useState("");
  const [disputeMessage, setDisputeMessage] = useState("");
  const [cancelMessage, setCancelMessage] = useState("");

  const postAction = async (action: "accept" | "dispute" | "cancel", msg?: string) => {
    if (!escrowId && action !== "cancel") {
      setError("Escrow record is missing for this order.");
      return;
    }

    setBusy(action);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/customer-orders/${orderId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          message:
            action === "dispute" ? disputeMessage :
            action === "cancel" ? (msg || cancelMessage) :
            undefined,
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "Action failed");
        return;
      }

      setMessage(payload.success || "Updated successfully");
      router.refresh();
    } catch {
      setError("Action failed");
    } finally {
      setBusy("");
    }
  };

  const submitReview = async () => {
    setBusy("review");
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/analytics/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionType: "product",
          transactionId: orderId,
          rating: Number(rating),
          comment: reviewComment,
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "Failed to submit review");
        return;
      }

      setMessage(payload.success || "Review submitted");
      router.refresh();
    } catch {
      setError("Failed to submit review");
    } finally {
      setBusy("");
    }
  };

  const canActOnDelivery = escrowStatus === "PENDING_CONFIRMATION";
  const canCancel =
    orderStatus === "funds_received" &&
    (escrowStatus === "INITIATED" || escrowStatus === "");
  const isDisputedActive = escrowStatus === "DISPUTED";
  const isInPlatformArbitration = escrowStatus === "FUNDS_FROZEN_FOR_DISPUTE";
  const isEscalatedToTradeSafe =
    escrowStatus === "ARBITRATION" ||
    escrowStatus === "ARBITRATION_PENDING" ||
    escrowStatus === "ARBITRATION_ESCALATED";
  const isDisputed = isDisputedActive || isInPlatformArbitration || isEscalatedToTradeSafe;
  const isReadyForReview = orderStatus === "funds_released";

  if (!canActOnDelivery && !canCancel && !isDisputed && !isReadyForReview) {
    return null;
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-slate-900">Actions</h3>
        <p className="text-xs text-slate-500">
          Available actions for your order at this stage.
        </p>
      </div>

      {/* Accept / Dispute delivery */}
      {canActOnDelivery ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <Label htmlFor="dispute-message">Dispute message</Label>
            <Textarea
              id="dispute-message"
              value={disputeMessage}
              onChange={(event) => setDisputeMessage(event.target.value)}
              placeholder="Tell the seller what went wrong"
            />
            <Button
              variant="outline"
              className="w-full"
              onClick={() => postAction("dispute")}
              disabled={busy === "dispute" || !disputeMessage.trim()}
            >
              {busy === "dispute" ? "Submitting…" : "Open Dispute"}
            </Button>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <p className="text-sm font-medium text-slate-900">Confirm delivery</p>
            <p className="text-xs text-slate-500">
              If everything looks right, release the escrow and complete the order.
            </p>
            <Button
              className="w-full"
              onClick={() => postAction("accept")}
              disabled={busy === "accept"}
            >
              {busy === "accept" ? "Submitting…" : "Accept Delivery"}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Cancel (while funds_received, before dispatch) */}
      {canCancel ? (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-medium text-slate-900">Cancel order</p>
          <p className="text-xs text-slate-500">
            Funds are secured but the seller has not dispatched yet. You may request cancellation.
          </p>
          <Textarea
            value={cancelMessage}
            onChange={(e) => setCancelMessage(e.target.value)}
            placeholder="Reason for cancellation (optional)"
            rows={2}
          />
          <Button
            variant="outline"
            className="w-full border-red-200 text-red-700 hover:bg-red-50"
            onClick={() => postAction("cancel")}
            disabled={busy === "cancel"}
          >
            {busy === "cancel" ? "Requesting…" : "Request Cancellation"}
          </Button>
        </div>
      ) : null}

      {/* Dispute in progress (seller responding) */}
      {isDisputedActive ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <p className="font-medium">Dispute in progress</p>
          <p>The seller has 24 hours to respond. Use the chat below to communicate.</p>
        </div>
      ) : null}

      {/* Platform arbitration — funds frozen, evidence can be submitted */}
      {isInPlatformArbitration ? (
        <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
          <div>
            <p className="text-sm font-medium text-rose-900">Escalated to arbitration</p>
            <p className="text-xs text-rose-800 mt-1">
              Funds are frozen. The Survex team will review evidence from both parties and contact
              you with a resolution. Submitting evidence helps us reach a fair outcome.
            </p>
          </div>
          {escrowId && (
            <EvidenceSubmissionDialog
              escrowTransactionId={escrowId}
              submitterRole="buyer"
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

      {/* Review */}
      {isReadyForReview ? (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div>
            <h4 className="text-sm font-semibold text-emerald-950">Leave a review</h4>
            <p className="text-xs text-emerald-900/70">
              Your order is complete. Share your experience.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
            <div className="space-y-1">
              <Label htmlFor="rating">Rating (1–5)</Label>
              <Input
                id="rating"
                type="number"
                min={1}
                max={5}
                value={rating}
                onChange={(event) => setRating(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="reviewComment">Comment</Label>
              <Textarea
                id="reviewComment"
                value={reviewComment}
                onChange={(event) => setReviewComment(event.target.value)}
                placeholder="What stood out about the product or delivery?"
              />
            </div>
          </div>
          <Button
            onClick={submitReview}
            disabled={busy === "review"}
            className="w-full"
          >
            {busy === "review" ? "Submitting…" : "Submit Review"}
          </Button>
        </div>
      ) : null}

      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
