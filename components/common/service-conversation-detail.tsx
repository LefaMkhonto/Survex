"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FileText, Paperclip, X, CalendarPlus } from "lucide-react";
import { StarRating } from "@/components/ui/star-rating";
import { TransactionProgress } from "@/components/common/allocation-progress";
import { isQuoteInactiveForReview } from "@/src/lib/quote-review";
import { buildGoogleCalendarUrl, formatScheduledSlot } from "@/lib/calendar-link";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

type MessageAttachment = {
  url: string;
  name: string;
  mimeType: string;
  kind: "image" | "document";
};

type DraftAttachment = {
  dataUrl: string;
  name: string;
  kind: "image" | "document";
};

type ConversationMessage = {
  id: string;
  sender_profile_id: string;
  sender_role: string;
  body: string;
  image_urls?: string[] | null;
  attachments?: MessageAttachment[] | null;
  created_at: string;
};

type FormResponse = {
  field_key: string;
  response_value: string | null;
  response_values: string[] | null;
};

type FormSubmission = {
  id: string;
  submitted_at: string;
  form_snapshot: {
    form?: {
      title?: string;
      description?: string;
    };
    fields?: Array<{
      fieldKey?: string;
      label?: string;
      fieldType?: string;
    }>;
  };
  responses: FormResponse[];
};

type QuoteLineItem = {
  id: string;
  description: string;
  amount: string;
  quantity?: string | null;
  unit_price?: string | null;
  line_total?: string | null;
};

type QuoteMilestone = {
  id: string;
  title: string;
  amount: string;
  status: string;
  expected_date?: string | null;
};

type QuoteAllocation = {
  id: string;
  quote_id: string;
  milestone_id: string;
  sequence_number: number;
  tradesafe_transaction_id: string;
  tradesafe_allocation_id: string;
  amount: string;
  description: string;
  metadata?: Record<string, unknown> | null;
  state: string;
  started_at?: string | null;
  completed_at?: string | null;
  released_at?: string | null;
  cancelled_at?: string | null;
  deadline?: string | null;
};

type QuoteCard = {
  id: string;
  status: string;
  total: string;
  reviewSubmitted?: boolean;
  review?: {
    id: string;
    rating: number;
    comment: string;
  } | null;
  notes: string | null;
  terms: string | null;
  scheduled_start?: string | null;
  scheduled_end?: string | null;
  lineItems: QuoteLineItem[];
  milestones: QuoteMilestone[];
  allocations: QuoteAllocation[];
};

interface CustomerProfileSnippet {
  name?: string | null;
  surname?: string | null;
  street?: string | null;
  city?: string | null;
  town?: string | null;
  province?: string | null;
  postalCode?: string | null;
}

interface ServiceConversationDetailProps {
  conversationId: string;
  listingTitle: string;
  role: "BUSINESS" | "CUSTOMER";
  currentUserId: string;
  messages: ConversationMessage[];
  submissions: FormSubmission[];
  quotes: QuoteCard[];
  customerProfile?: CustomerProfileSnippet | null;
  business?: { name: string; city: string | null; suburb: string | null } | null;
}

type DraftLineItem = {
  description: string;
  quantity: string;
  unitPrice: string;
};

type DraftMilestone = {
  title: string;
  amount: string;
  expectedDate: string;
};

const ACCEPTED_ATTACHMENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
].join(",");

const TIME_SLOTS = Array.from({ length: 30 }, (_, i) => {
  const totalMinutes = 6 * 60 + i * 30;
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const minutes = String(totalMinutes % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
});

function formatDate(value: string | null | undefined) {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleString();
}

function moneyToCents(value: string): number {
  const normalized = Number(value || 0);
  if (Number.isNaN(normalized)) return 0;
  return Math.round(normalized * 100);
}

function getSenderLabel(roleValue: string, isOwnMessage: boolean) {
  if (isOwnMessage) {
    return "You";
  }

  return roleValue === "BUSINESS" ? "Business" : "Customer";
}

function getSenderInitials(label: string) {
  return label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || "")
    .join("");
}

export default function ServiceConversationDetail({
  conversationId,
  listingTitle,
  role,
  currentUserId,
  messages,
  submissions,
  quotes,
  customerProfile,
  business = null,
}: ServiceConversationDetailProps) {
  const [draftMessage, setDraftMessage] = useState("");
  const [draftAttachments, setDraftAttachments] = useState<DraftAttachment[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [pageUrl, setPageUrl] = useState("");
  const [lineItems, setLineItems] = useState<DraftLineItem[]>([
    { description: "", quantity: "1", unitPrice: "0" },
  ]);
  const [milestones, setMilestones] = useState<DraftMilestone[]>([
    { title: "", amount: "0", expectedDate: "" },
  ]);

  const [actionBusyQuoteId, setActionBusyQuoteId] = useState("");
  const [allocationBusyId, setAllocationBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [reviewSubmittingQuoteId, setReviewSubmittingQuoteId] = useState("");
  const [reviewErrors, setReviewErrors] = useState<Record<string, string>>({});
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { rating: number; comment: string }>
  >({});
  const [pendingCommentAction, setPendingCommentAction] = useState<{
    allocationId: string;
    action: "dispute" | "acknowledge_dispute";
  } | null>(null);
  const [pendingComment, setPendingComment] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [requestChangesMap, setRequestChangesMap] = useState<
    Record<string, string>
  >({});

  const latestSubmission = submissions[0] || null;

  const responseLookup = useMemo(() => {
    if (!latestSubmission) {
      return new Map<string, FormResponse>();
    }

    return new Map(
      latestSubmission.responses.map((response) => [
        response.field_key,
        response,
      ]),
    );
  }, [latestSubmission]);

  const quoteTotals = useMemo(() => {
    const lineTotalCents = lineItems.reduce((sum, item) => {
      const qty = Number(item.quantity || 0);
      const unit = Number(item.unitPrice || 0);
      if (Number.isNaN(qty) || Number.isNaN(unit)) {
        return sum;
      }
      return sum + Math.round(qty * unit * 100);
    }, 0);

    const milestoneTotalCents = milestones.reduce(
      (sum, item) => sum + moneyToCents(item.amount),
      0,
    );

    return {
      lineTotalCents,
      milestoneTotalCents,
    };
  }, [lineItems, milestones]);

  useEffect(() => {
    setPageUrl(window.location.href);
  }, []);

  useEffect(() => {
    setReviewDrafts(
      Object.fromEntries(
        quotes.map((quote) => [
          quote.id,
          quote.review ?? { rating: 5, comment: "" },
        ]),
      ),
    );
  }, [quotes]);

  const addDraftAttachments = async (files: FileList | null) => {
    if (!files?.length) return;

    const remainingSlots = Math.max(0, 5 - draftAttachments.length);
    const selectedFiles = Array.from(files).slice(0, remainingSlots);

    const maxBytes = 10 * 1024 * 1024;
    const oversizedFiles = selectedFiles.filter((file) => file.size > maxBytes);
    const filesToRead = selectedFiles.filter((file) => file.size <= maxBytes);

    if (oversizedFiles.length > 0) {
      setError(
        `${oversizedFiles.map((file) => file.name).join(", ")} exceeds the 10MB limit and was skipped.`,
      );
    }

    const newAttachments = await Promise.all(
      filesToRead.map(
        (file) =>
          new Promise<DraftAttachment>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve({
                dataUrl: String(reader.result || ""),
                name: file.name,
                kind: file.type.startsWith("image/") ? "image" : "document",
              });
            reader.onerror = () => reject(new Error("Failed to read file"));
            reader.readAsDataURL(file);
          }),
      ),
    );

    setDraftAttachments((prev) => [...prev, ...newAttachments].slice(0, 5));
  };

  const removeDraftAttachment = (index: number) => {
    setDraftAttachments((prev) =>
      prev.filter((_, attachmentIndex) => attachmentIndex !== index),
    );
  };

  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      { description: "", quantity: "1", unitPrice: "0" },
    ]);
  };

  const removeLineItem = (index: number) => {
    setLineItems((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  };

  const addMilestone = () => {
    setMilestones((prev) => [
      ...prev,
      { title: "", amount: "0", expectedDate: "" },
    ]);
  };

  const removeMilestone = (index: number) => {
    setMilestones((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  };

  const sendMessage = async () => {
    if (!draftMessage.trim() && draftAttachments.length === 0) {
      setError("Message cannot be empty.");
      return;
    }

    setError("");
    setSending(true);

    try {
      const response = await fetch("/api/service/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId,
          body: draftMessage.trim(),
          attachments: draftAttachments.map((attachment) => ({
            dataUrl: attachment.dataUrl,
            name: attachment.name,
          })),
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "Failed to send message.");
        return;
      }

      setDraftMessage("");
      setDraftAttachments([]);
      window.location.reload();
    } catch {
      setError("Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const submitQuote = async () => {
    if (lineItems.some((item) => !item.description.trim())) {
      setQuoteError("Each line item needs a description.");
      return;
    }

    if (milestones.some((item) => !item.title.trim())) {
      setQuoteError("Each milestone needs a title.");
      return;
    }

    if (quoteTotals.lineTotalCents <= 0) {
      setQuoteError("Quote total must be greater than zero.");
      return;
    }

    if (quoteTotals.lineTotalCents !== quoteTotals.milestoneTotalCents) {
      setQuoteError("Milestone amounts must exactly match quote total.");
      return;
    }

    setQuoteError("");
    setQuoteSubmitting(true);

    // Optional booking slot. Only sent when the seller actually picked a date;
    // quotes for ongoing/undated work stay blank.
    let scheduledStart: string | undefined;
    if (scheduledDate) {
      const time = scheduledTime || "09:00";
      const parsed = new Date(`${scheduledDate}T${time}`);
      if (Number.isNaN(parsed.getTime())) {
        setQuoteError("The proposed date and time is not valid.");
        setQuoteSubmitting(false);
        return;
      }
      scheduledStart = parsed.toISOString();
    }

    try {
      const response = await fetch("/api/service/quotes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId,
          notes,
          terms,
          scheduledStart,
          lineItems: lineItems.map((item, index) => ({
            description: item.description.trim(),
            quantity: Number(item.quantity || 0),
            unitPrice: Number(item.unitPrice || 0),
            displayOrder: index,
          })),
          milestones: milestones.map((item, index) => ({
            title: item.title.trim(),
            amount: Number(item.amount || 0),
            expectedDate: item.expectedDate
              ? new Date(item.expectedDate).toISOString()
              : undefined,
            displayOrder: index,
          })),
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setQuoteError(payload.error || "Failed to send quote.");
        return;
      }

      setComposerOpen(false);
      window.location.reload();
    } catch {
      setQuoteError("Failed to send quote.");
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const submitQuoteReview = async (quoteId: string) => {
    const draft = reviewDrafts[quoteId] || { rating: 5, comment: "" };

    const rating = Number(draft.rating || 0);
    const comment = String(draft.comment || "");

    if (!quoteId) {
      return;
    }

    setReviewSubmittingQuoteId(quoteId);
    setReviewErrors((prev) => {
      const next = { ...prev };
      delete next[quoteId];
      return next;
    });

    try {
      const response = await fetch("/api/analytics/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          transactionType: "service",
          transactionId: quoteId,
          rating,
          comment,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setReviewErrors((prev) => ({
          ...prev,
          [quoteId]: payload.error || "Failed to submit review.",
        }));
        return;
      }

      window.location.reload();
    } catch {
      setReviewErrors((prev) => ({
        ...prev,
        [quoteId]: "Failed to submit review.",
      }));
    } finally {
      setReviewSubmittingQuoteId("");
    }
  };

  const updateReviewDraft = (
    quoteId: string,
    nextDraft: Partial<{ rating: number; comment: string }>,
  ) => {
    setReviewDrafts((prev) => ({
      ...prev,
      [quoteId]: {
        rating: prev[quoteId]?.rating ?? 5,
        comment: prev[quoteId]?.comment ?? "",
        ...nextDraft,
      },
    }));
  };

  const submitQuoteReviewForm = async (
    event: FormEvent<HTMLFormElement>,
    quoteId: string,
  ) => {
    event.preventDefault();
    await submitQuoteReview(quoteId);
  };

  const respondToQuote = async (
    quoteId: string,
    action: "ACCEPT" | "DECLINE" | "REQUEST_CHANGES",
  ) => {
    setActionError("");
    setActionBusyQuoteId(quoteId);

    try {
      const response = await fetch("/api/service/quotes", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          quoteId,
          action,
          message: requestChangesMap[quoteId] || "",
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setActionError(payload.error || "Failed to update quote.");
        return;
      }

      if (action === "ACCEPT") {
        if (payload.checkoutLink) {
          window.location.assign(payload.checkoutLink);
          return;
        }

        setActionError(
          "Quote was accepted, but no checkout link was returned.",
        );
        return;
      }

      window.location.reload();
    } catch {
      setActionError("Failed to update quote.");
    } finally {
      setActionBusyQuoteId("");
    }
  };

  const handleAllocationAction = async (input: {
    allocationId: string;
    message?: string;
    action:
      | "start"
      | "start_transaction"
      | "complete"
      | "accept"
      | "dispute"
      | "acknowledge_dispute"
      | "escalate_arbitration"
      | "cancel"
      | "request_cancellation";
  }) => {
    if (
      (input.action === "dispute" || input.action === "acknowledge_dispute") &&
      !input.message?.trim()
    ) {
      setPendingCommentAction({
        allocationId: input.allocationId,
        action: input.action,
      });
      setPendingComment("");
      return;
    }

    setActionError("");
    setAllocationBusyId(input.allocationId);

    try {
      if (input.action === "request_cancellation") {
        const response = await fetch("/api/service/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            conversationId,
            body: "The buyer has requested cancellation for this allocation.",
            attachments: [],
          }),
        });

        const payload = await response.json();

        if (!response.ok) {
          setActionError(payload.error || "Failed to request cancellation.");
          return;
        }

        window.location.reload();
        return;
      }

      const response = await fetch("/api/service/milestones", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          allocationId: input.allocationId,
          action: input.action,
          message: input.message,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setActionError(
          payload.error
            ? `(${response.status}) ${payload.error}`
            : `(${response.status}) Failed to update allocation.`,
        );
        return;
      }

      // If starting a transaction, navigate to TradeSafe checkout when available
      if (input.action === "start_transaction" && payload?.checkoutLink) {
        window.location.assign(payload.checkoutLink);
        return;
      }

      window.location.reload();
    } catch {
      setActionError("Failed to update allocation.");
    } finally {
      setAllocationBusyId("");
    }
  };

  const submitPendingCommentAction = async () => {
    if (!pendingCommentAction) return;

    if (!pendingComment.trim()) {
      setActionError("Please provide a comment before continuing.");
      return;
    }

    setCommentSubmitting(true);
    try {
      await handleAllocationAction({
        allocationId: pendingCommentAction.allocationId,
        action: pendingCommentAction.action,
        message: pendingComment.trim(),
      });
      setPendingCommentAction(null);
      setPendingComment("");
    } finally {
      setCommentSubmitting(false);
    }
  };

  const locationLine = customerProfile
    ? [customerProfile.town, customerProfile.city, customerProfile.province, customerProfile.postalCode]
        .filter(Boolean)
        .join(", ")
    : null;

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{listingTitle}</h1>
        <p className="text-sm text-slate-500 mt-1">Service conversation</p>
      </div>

      {role === "BUSINESS" && customerProfile && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 flex flex-wrap items-start gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-0.5">Customer</p>
            <p className="text-sm font-medium text-blue-900">
              {[customerProfile.name, customerProfile.surname].filter(Boolean).join(" ") || "Unknown"}
            </p>
          </div>
          {(customerProfile.street || locationLine) && (
            <div className="min-w-0">
              <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-0.5">Location</p>
              {customerProfile.street && (
                <p className="text-sm text-blue-800">{customerProfile.street}</p>
              )}
              {locationLine && (
                <p className="text-sm text-blue-800">{locationLine}</p>
              )}
            </div>
          )}
        </div>
      )}

      <section className="order-3 md:order-1 rounded-xl border border-indigo-200 bg-white overflow-hidden">
        <div className="bg-indigo-50 px-4 py-3 border-b border-indigo-200 flex items-center justify-between">
          <h2 className="font-semibold text-indigo-900 text-sm">Intake Form Submission</h2>
          {latestSubmission && (
            <span className="text-xs text-indigo-600">
              {formatDate(latestSubmission.submitted_at)}
            </span>
          )}
        </div>
        <div className="p-4">
          {!latestSubmission && (
            <p className="text-sm text-slate-500">No form submission yet.</p>
          )}
          {latestSubmission && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {latestSubmission.form_snapshot?.fields?.map((field, index) => {
                const fieldKey = field.fieldKey || "";
                const response = responseLookup.get(fieldKey);
                const singleValue = response?.response_value || "";
                const multiValue = response?.response_values || [];
                const value = multiValue.length
                  ? multiValue.join(", ")
                  : singleValue || "-";

                return (
                  <div key={`${fieldKey}-${index}`} className="bg-slate-50 rounded-lg px-3 py-2.5">
                    <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide mb-1">{field.label || fieldKey}</p>
                    <p className="text-sm text-slate-800">{value}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {pendingCommentAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white p-4 shadow-xl space-y-3">
            <h3 className="text-base font-semibold">
              {pendingCommentAction.action === "dispute"
                ? "Dispute Delivery"
                : "Acknowledge Dispute"}
            </h3>
            <p className="text-sm text-slate-600">
              {pendingCommentAction.action === "dispute"
                ? "Please explain why you are disputing this delivery."
                : "Please provide your response to the dispute before resuming work."}
            </p>
            <Textarea
              rows={4}
              value={pendingComment}
              onChange={(event) => setPendingComment(event.target.value)}
              placeholder={
                pendingCommentAction.action === "dispute"
                  ? "Enter dispute reason"
                  : "Enter your dispute response"
              }
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (commentSubmitting) return;
                  setPendingCommentAction(null);
                  setPendingComment("");
                }}
                disabled={commentSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={submitPendingCommentAction}
                disabled={commentSubmitting}
              >
                {commentSubmitting ? "Submitting..." : "Submit"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <section className="order-2 md:order-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900 text-sm">Quotes</h2>
          {role === "BUSINESS" && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setComposerOpen((prev) => !prev)}
            >
              {composerOpen ? "Close Builder" : "Send Quote"}
            </Button>
          )}
        </div>

        {role === "BUSINESS" && composerOpen && (
          <div className="border border-slate-200 rounded-xl p-3 space-y-3 bg-slate-50">
            <h3 className="font-medium text-sm">Quote Builder</h3>

            <div className="space-y-3">
              <p className="text-xs font-medium text-slate-600">Line Items</p>
              {lineItems.map((item, index) => (
                <div
                  key={`line-${index}`}
                  className="grid grid-cols-1 md:grid-cols-4 gap-2"
                >
                  <Input
                    value={item.description}
                    onChange={(event) =>
                      setLineItems((prev) =>
                        prev.map((line, i) =>
                          i === index
                            ? { ...line, description: event.target.value }
                            : line,
                        ),
                      )
                    }
                    placeholder="Description"
                  />
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.quantity}
                    onChange={(event) =>
                      setLineItems((prev) =>
                        prev.map((line, i) =>
                          i === index
                            ? { ...line, quantity: event.target.value }
                            : line,
                        ),
                      )
                    }
                    placeholder="Qty"
                  />
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(event) =>
                      setLineItems((prev) =>
                        prev.map((line, i) =>
                          i === index
                            ? { ...line, unitPrice: event.target.value }
                            : line,
                        ),
                      )
                    }
                    placeholder="Unit Price"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">
                      R
                      {(
                        (Number(item.quantity || 0) || 0) *
                        (Number(item.unitPrice || 0) || 0)
                      ).toFixed(2)}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLineItem(index)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addLineItem}
              >
                Add Line
              </Button>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-medium text-slate-600">Milestones</p>
              {milestones.map((item, index) => (
                <div
                  key={`mile-${index}`}
                  className="grid grid-cols-1 md:grid-cols-4 gap-2"
                >
                  <Input
                    value={item.title}
                    onChange={(event) =>
                      setMilestones((prev) =>
                        prev.map((mile, i) =>
                          i === index
                            ? { ...mile, title: event.target.value }
                            : mile,
                        ),
                      )
                    }
                    placeholder="Milestone label"
                  />
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.amount}
                    onChange={(event) =>
                      setMilestones((prev) =>
                        prev.map((mile, i) =>
                          i === index
                            ? { ...mile, amount: event.target.value }
                            : mile,
                        ),
                      )
                    }
                    placeholder="Amount"
                  />
                  <Input
                    type="date"
                    value={item.expectedDate}
                    onChange={(event) =>
                      setMilestones((prev) =>
                        prev.map((mile, i) =>
                          i === index
                            ? { ...mile, expectedDate: event.target.value }
                            : mile,
                        ),
                      )
                    }
                  />
                  <div className="flex items-center justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeMilestone(index)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addMilestone}
              >
                Add Milestone
              </Button>
            </div>

            <Textarea
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Notes"
            />
            <Textarea
              rows={2}
              value={terms}
              onChange={(event) => setTerms(event.target.value)}
              placeholder="Terms"
            />

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Proposed date &amp; time (optional)
              </p>
              <div className="flex flex-wrap gap-2">
                <Input
                  type="date"
                  className="w-auto"
                  value={scheduledDate}
                  onChange={(event) => setScheduledDate(event.target.value)}
                />
                <Select value={scheduledTime} onValueChange={setScheduledTime}>
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="Time" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIME_SLOTS.map((slot) => (
                      <SelectItem key={slot} value={slot}>{slot}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {(scheduledDate || scheduledTime) && (
                  <Button type="button" variant="ghost" size="sm"
                    onClick={() => { setScheduledDate(""); setScheduledTime(""); }}>
                    Clear
                  </Button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Leave blank for ongoing work with no fixed booking time.
              </p>
            </div>

            <div className="text-sm space-y-1">
              <p>
                Quote Total: R{(quoteTotals.lineTotalCents / 100).toFixed(2)}
              </p>
              <p>
                Milestone Total: R
                {(quoteTotals.milestoneTotalCents / 100).toFixed(2)}
              </p>
            </div>

            {quoteError && <p className="text-xs text-red-600">{quoteError}</p>}

            <div className="flex justify-end">
              <Button
                type="button"
                onClick={submitQuote}
                disabled={quoteSubmitting}
              >
                {quoteSubmitting ? "Sending..." : "Send Quote"}
              </Button>
            </div>
          </div>
        )}

        <div className="p-4 space-y-4">
        {quotes.length === 0 && (
          <p className="text-sm text-slate-500">
            No quotes shared in this conversation yet.
          </p>
        )}

        {quotes.map((quote) => {
          const isInactiveForReview = isQuoteInactiveForReview({
            status: quote.status,
            allocations: quote.allocations,
          });
          const quoteReview = quote.review;
          const defaultRating = quoteReview?.rating ?? 5;
          const defaultComment = quoteReview?.comment ?? "";
          const draft = reviewDrafts[quote.id] ?? {
            rating: defaultRating,
            comment: defaultComment,
          };

          const statusBadge = (() => {
            switch (quote.status) {
              case "pending": return "bg-amber-100 text-amber-700";
              case "accepted": return "bg-emerald-100 text-emerald-700";
              case "active": return "bg-blue-100 text-blue-700";
              case "completed": return "bg-teal-100 text-teal-700";
              case "declined": return "bg-red-100 text-red-700";
              case "cancelled": return "bg-slate-100 text-slate-600";
              default: return "bg-slate-100 text-slate-600";
            }
          })();

          return (
            <div key={quote.id} className="rounded-xl border border-slate-200 overflow-hidden">
              {/* Quote header */}
              <div className="flex items-center justify-between gap-2 px-4 py-3 bg-violet-50 border-b border-violet-100">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sm text-violet-900">Quote</p>
                  <p className="text-xs text-violet-500 font-mono">#{quote.id.slice(0, 8)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-sm font-bold text-violet-900">R{Number(quote.total || 0).toFixed(2)}</p>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize ${statusBadge}`}>
                    {quote.status}
                  </span>
                </div>
              </div>

              <div className="p-4 space-y-4">
              {quote.scheduled_start && (
                <div className="rounded-lg bg-violet-50 border border-violet-100 px-3 py-2">
                  <p className="text-xs font-semibold text-violet-500 uppercase tracking-wide mb-0.5">
                    Proposed date &amp; time
                  </p>
                  <p className="text-sm font-medium text-violet-900">
                    {formatScheduledSlot(quote.scheduled_start, quote.scheduled_end)}
                  </p>
                </div>
              )}

              {/* Prefilled Google Calendar template link — the user still clicks Save.
                  Two-way sync via the Google Calendar API + OAuth is a future enhancement. */}
              {quote.status === "accepted" && quote.scheduled_start && pageUrl && (() => {
                const calendarUrl = buildGoogleCalendarUrl({
                  title: listingTitle,
                  scheduledStart: quote.scheduled_start,
                  scheduledEnd: quote.scheduled_end,
                  businessName: business?.name ?? null,
                  notes: quote.notes,
                  conversationUrl: pageUrl,
                  location: [business?.suburb, business?.city].filter(Boolean).join(", "),
                });
                if (!calendarUrl) return null;
                return (
                  <Button asChild variant="outline" size="sm">
                    <a href={calendarUrl} target="_blank" rel="noopener noreferrer">
                      <CalendarPlus className="w-4 h-4 mr-1" />
                      Add to Google Calendar
                    </a>
                  </Button>
                );
              })()}

              {/* Line items */}
              {quote.lineItems.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Line Items</p>
                  <div className="rounded-lg overflow-hidden border border-slate-100">
                    {quote.lineItems.map((item, idx) => (
                      <div key={item.id} className={`flex items-center justify-between px-3 py-2 text-sm ${idx % 2 === 0 ? "bg-white" : "bg-slate-50"}`}>
                        <span className="text-slate-700 flex-1 mr-4">{item.description}</span>
                        <span className="text-slate-500 text-xs mr-3 whitespace-nowrap">
                          {item.quantity && item.unit_price
                            ? `${Number(item.quantity).toFixed(0)} × R${Number(item.unit_price).toFixed(2)}`
                            : ""}
                        </span>
                        <span className="font-semibold text-slate-900 whitespace-nowrap">
                          R{Number(item.line_total || item.amount || 0).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Milestones */}
              {quote.milestones.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Milestones</p>
                  <div className="space-y-2">
                    {quote.milestones.map((milestone) => {
                      const milestoneColor = milestone.status === "completed" ? "bg-emerald-500" : milestone.status === "active" ? "bg-blue-500" : "bg-slate-300";
                      return (
                        <div key={milestone.id} className="flex items-center gap-3 bg-slate-50 rounded-lg px-3 py-2">
                          <div className={`w-2 h-2 rounded-full shrink-0 ${milestoneColor}`} />
                          <span className="text-sm text-slate-700 flex-1">{milestone.title}</span>
                          <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">R{Number(milestone.amount || 0).toFixed(2)}</span>
                          {milestone.expected_date && (
                            <span className="text-xs text-slate-400 whitespace-nowrap">{formatDate(milestone.expected_date)}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {quote.allocations?.length > 0 && (
                <div className="pt-2">
                  <TransactionProgress
                    quoteId={quote.id}
                    quoteStatus={quote.status}
                    total={quote.total}
                    allocations={quote.allocations}
                    role={role}
                    busyAllocationId={allocationBusyId}
                    onAction={handleAllocationAction}
                  />
                </div>
              )}

              {role === "CUSTOMER" && isInactiveForReview && (
                <form
                  className="border-t pt-3 space-y-3"
                  onSubmit={(event) => submitQuoteReviewForm(event, quote.id)}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium">Your review</p>
                      <p className="text-xs text-muted-foreground">
                        5 stars means perfect treatment. Reduce it if needed.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StarRating
                        value={draft.rating}
                        onChange={(v) => updateReviewDraft(quote.id, { rating: v })}
                        size="lg"
                      />
                      <span className="text-sm text-muted-foreground">
                        {draft.rating} / 5
                      </span>
                    </div>
                  </div>

                  <Textarea
                    rows={3}
                    name="comment"
                    value={draft.comment}
                    onChange={(event) =>
                      updateReviewDraft(quote.id, {
                        comment: event.target.value,
                      })
                    }
                    placeholder="Add a comment if you want to explain your rating"
                  />

                  {reviewErrors[quote.id] && (
                    <p className="text-xs text-red-600">
                      {reviewErrors[quote.id]}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      disabled={reviewSubmittingQuoteId === quote.id}
                    >
                      {reviewSubmittingQuoteId === quote.id
                        ? "Saving..."
                        : quoteReview
                          ? "Update Review"
                          : "Submit Review"}
                    </Button>
                  </div>
                </form>
              )}

              {role === "CUSTOMER" && quote.status === "pending" && (
                <div className="border-t pt-3 space-y-2">
                  <Textarea
                    rows={2}
                    value={requestChangesMap[quote.id] || ""}
                    onChange={(event) =>
                      setRequestChangesMap((prev) => ({
                        ...prev,
                        [quote.id]: event.target.value,
                      }))
                    }
                    placeholder="Optional: request changes message"
                  />
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        onClick={() => respondToQuote(quote.id, "ACCEPT")}
                        disabled={actionBusyQuoteId === quote.id}
                      >
                        Accept
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => respondToQuote(quote.id, "DECLINE")}
                        disabled={actionBusyQuoteId === quote.id}
                      >
                        Reject
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        respondToQuote(quote.id, "REQUEST_CHANGES")
                      }
                      disabled={actionBusyQuoteId === quote.id}
                    >
                      Request Changes
                    </Button>
                  </div>
                </div>
              )}
              </div>
            </div>
          );
        })}
        </div>

        {actionError && <p className="text-xs text-red-600 px-4 pb-4">{actionError}</p>}
      </section>

      <section className="order-1 md:order-3 rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="bg-slate-50 px-4 py-3 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900 text-sm">Messages</h2>
        </div>
        <div className="p-4 space-y-4">

        <div className="space-y-3 max-h-105 overflow-y-auto pr-1">
          {messages.length === 0 && (
            <p className="text-sm text-slate-500">No messages yet.</p>
          )}

          {messages.map((message) => {
            const ownMessage = message.sender_profile_id === currentUserId;
            const senderLabel = getSenderLabel(message.sender_role, ownMessage);
            const legacyImageUrls = message.image_urls || [];
            const attachments = message.attachments || [];
            const imageAttachments = [
              ...legacyImageUrls.map((url) => ({ url, name: "Image", kind: "image" as const })),
              ...attachments.filter((attachment) => attachment.kind === "image"),
            ];
            const documentAttachments = attachments.filter(
              (attachment) => attachment.kind === "document",
            );
            const hasImages = imageAttachments.length > 0;
            const hasDocuments = documentAttachments.length > 0;

            return (
              <div
                key={message.id}
                className={`flex ${ownMessage ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`flex max-w-[85%] items-end gap-2 ${
                    ownMessage ? "flex-row-reverse" : "flex-row"
                  }`}
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                    {getSenderInitials(senderLabel)}
                  </div>
                  <div
                    className={`space-y-1 ${ownMessage ? "text-right" : "text-left"}`}
                  >
                    <p className="text-xs text-slate-500">{senderLabel}</p>
                    <div
                      className={`rounded-2xl border px-3 py-2 ${
                        ownMessage
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-slate-100 text-slate-900"
                      }`}
                    >
                      {hasImages && (
                        <div
                          className={`grid gap-2 ${imageAttachments.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
                        >
                          {imageAttachments.map((image, index) => (
                            <button
                              key={`${message.id}-image-${index}`}
                              type="button"
                              onClick={() => setLightboxImage(image.url)}
                              className="overflow-hidden rounded-lg"
                            >
                              <img
                                src={image.url}
                                alt={`Attachment ${index + 1}`}
                                className="h-28 w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                      {hasDocuments && (
                        <div className={`space-y-1.5 ${hasImages ? "mt-2" : ""}`}>
                          {documentAttachments.map((doc, index) => (
                            <a
                              key={`${message.id}-doc-${index}`}
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${
                                ownMessage
                                  ? "border-blue-400 bg-blue-500 text-white"
                                  : "border-slate-300 bg-white text-slate-700"
                              }`}
                            >
                              <FileText className="h-4 w-4 shrink-0" />
                              <span className="truncate">{doc.name}</span>
                            </a>
                          ))}
                        </div>
                      )}
                      {message.body && (
                        <p
                          className={`text-sm whitespace-pre-wrap ${hasImages || hasDocuments ? "mt-2" : ""}`}
                        >
                          {message.body}
                        </p>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {formatDate(message.created_at)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-2">
          {draftAttachments.length > 0 && (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
              {draftAttachments.map((attachment, index) => (
                <div
                  key={`${attachment.name}-${index}`}
                  className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                >
                  {attachment.kind === "image" ? (
                    <img
                      src={attachment.dataUrl}
                      alt={`Draft ${index + 1}`}
                      className="h-24 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-24 flex-col items-center justify-center gap-1 px-2 text-center">
                      <FileText className="h-6 w-6 text-slate-500" />
                      <span className="w-full truncate text-xs text-slate-600">
                        {attachment.name}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeDraftAttachment(index)}
                    className="absolute right-1 top-1 rounded-full bg-white/95 p-1 shadow"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <Input
              value={draftMessage}
              onChange={(event) => setDraftMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !sending) {
                  event.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Type a message"
              disabled={sending}
              className="flex-1 min-w-0"
            />
            <input
              ref={attachmentInputRef}
              type="file"
              accept={ACCEPTED_ATTACHMENT_TYPES}
              multiple
              className="hidden"
              onChange={(event) => {
                void addDraftAttachments(event.target.files);
                event.currentTarget.value = "";
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => attachmentInputRef.current?.click()}
              disabled={sending || draftAttachments.length >= 5}
              className="shrink-0"
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              onClick={sendMessage}
              disabled={sending}
              className="shrink-0"
            >
              {sending ? "..." : "Send"}
            </Button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
        </div>
      </section>

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-lg bg-black"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-2 text-black"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxImage}
              alt="Expanded attachment"
              className="max-h-[90vh] w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
