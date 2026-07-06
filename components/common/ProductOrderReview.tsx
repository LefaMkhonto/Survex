"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StarRating } from "@/components/ui/star-rating";
import { submitReview } from "@/actions/submit-review";

interface ProductOrderReviewProps {
  orderId: string;
  existingReview?: { rating: number; comment: string } | null;
}

export default function ProductOrderReview({
  orderId,
  existingReview,
}: ProductOrderReviewProps) {
  const [rating, setRating] = useState(existingReview?.rating ?? 5);
  const [comment, setComment] = useState(existingReview?.comment ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    const result = await submitReview({
      transactionType: "product",
      transactionId: orderId,
      rating,
      comment,
    });
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
    } else {
      setDone(true);
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
        <p className="text-sm font-semibold text-emerald-800">
          {existingReview ? "Review updated!" : "Review submitted — thank you!"}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      <div className="bg-slate-50 px-4 py-3 border-b border-slate-200">
        <h3 className="font-semibold text-slate-900 text-sm">
          {existingReview ? "Update your review" : "Leave a review"}
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          5 stars means excellent. Drag to set half stars.
        </p>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex items-center gap-3">
          <StarRating value={rating} onChange={setRating} size="lg" />
          <span className="text-sm tabular-nums text-slate-600">
            {rating} / 5
          </span>
        </div>

        <Textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add a comment (optional) — tell others about your experience"
        />

        {error && <p className="text-xs text-red-600">{error}</p>}

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            {submitting
              ? "Saving…"
              : existingReview
                ? "Update review"
                : "Submit review"}
          </Button>
        </div>
      </div>
    </form>
  );
}
