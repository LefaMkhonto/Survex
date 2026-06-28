"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  isQuoteAcceptanceAllowed,
  getAcceptanceEnforcementMessage,
} from "@/src/lib/tradesafe-policy";

type ConversationMessage = {
  id: string;
  sender_role: string;
  body: string;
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

type QuoteCard = {
  id: string;
  status: string;
  total: string;
  notes: string | null;
  terms: string | null;
  lineItems: QuoteLineItem[];
  milestones: QuoteMilestone[];
};

interface ServiceConversationDetailProps {
  conversationId: string;
  listingTitle: string;
  role: "BUSINESS" | "CUSTOMER";
  messages: ConversationMessage[];
  submissions: FormSubmission[];
  quotes: QuoteCard[];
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

export default function ServiceConversationDetail({
  conversationId,
  listingTitle,
  role,
  messages,
  submissions,
  quotes,
}: ServiceConversationDetailProps) {
  const [draftMessage, setDraftMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("");
  const [lineItems, setLineItems] = useState<DraftLineItem[]>([
    { description: "", quantity: "1", unitPrice: "0" },
  ]);
  const [milestones, setMilestones] = useState<DraftMilestone[]>([
    { title: "", amount: "0", expectedDate: "" },
  ]);

  const [actionBusyQuoteId, setActionBusyQuoteId] = useState("");
  const [actionError, setActionError] = useState("");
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
    if (!draftMessage.trim()) {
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
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "Failed to send message.");
        return;
      }

      setDraftMessage("");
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{listingTitle}</h1>
        <p className="text-sm text-slate-500">
          Conversation ID: {conversationId}
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <h2 className="font-semibold text-slate-900">Form Submission Summary</h2>
        {!latestSubmission && (
          <p className="text-sm text-slate-500">No form submission yet.</p>
        )}
        {latestSubmission && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              Submitted: {formatDate(latestSubmission.submitted_at)}
            </p>
            {latestSubmission.form_snapshot?.fields?.map((field, index) => {
              const fieldKey = field.fieldKey || "";
              const response = responseLookup.get(fieldKey);
              const singleValue = response?.response_value || "";
              const multiValue = response?.response_values || [];
              const value = multiValue.length
                ? multiValue.join(", ")
                : singleValue || "-";

              return (
                <div key={`${fieldKey}-${index}`} className="text-sm">
                  <p className="font-medium">{field.label || fieldKey}</p>
                  <p className="text-slate-700">{value}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Quotes</h2>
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
          <div className="rounded-xl border border-slate-200 p-3 space-y-3 bg-slate-50">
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

        {quotes.length === 0 && (
          <p className="text-sm text-slate-500">
            No quotes shared in this conversation yet.
          </p>
        )}

        {quotes.map((quote) => (
          <div key={quote.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-medium text-sm">Quote {quote.id}</p>
              <p className="text-xs uppercase tracking-wide text-slate-600">
                {quote.status}
              </p>
            </div>
            <p className="text-sm">
              Total: R{Number(quote.total || 0).toFixed(2)}
            </p>
            <div className="space-y-1">
              {quote.lineItems.map((item) => (
                <p key={item.id} className="text-xs text-slate-700">
                  {item.description}:{" "}
                  {item.quantity && item.unit_price
                    ? `${Number(item.quantity).toFixed(2)} x R${Number(item.unit_price).toFixed(2)} = `
                    : ""}
                  R{Number(item.line_total || item.amount || 0).toFixed(2)}
                </p>
              ))}
            </div>
            {quote.milestones.length > 0 && (
              <div className="space-y-1">
                {quote.milestones.map((milestone) => (
                  <p key={milestone.id} className="text-xs text-slate-700">
                    {milestone.title}: R
                    {Number(milestone.amount || 0).toFixed(2)} (
                    {milestone.status}) · {formatDate(milestone.expected_date)}
                  </p>
                ))}
              </div>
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
                  {isQuoteAcceptanceAllowed() ? (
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
                        variant="outline"
                        onClick={() =>
                          respondToQuote(quote.id, "REQUEST_CHANGES")
                        }
                        disabled={actionBusyQuoteId === quote.id}
                      >
                        Request Changes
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
                  ) : (
                    <div className="flex flex-col gap-2">
                      <p className="text-sm text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
                        {getAcceptanceEnforcementMessage()}
                      </p>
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
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => respondToQuote(quote.id, "DECLINE")}
                        disabled={actionBusyQuoteId === quote.id}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        {actionError && <p className="text-xs text-red-600">{actionError}</p>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <h2 className="font-semibold text-slate-900">Messages</h2>

        <div className="space-y-3 max-h-105 overflow-y-auto pr-1">
          {messages.length === 0 && (
            <p className="text-sm text-slate-500">No messages yet.</p>
          )}

          {messages.map((message) => {
            const ownMessage = message.sender_role === role;

            return (
              <div
                key={message.id}
                className={`rounded-md px-3 py-2 ${
                  ownMessage
                    ? "bg-blue-50 border border-blue-100"
                    : "bg-slate-50 border border-slate-100"
                }`}
              >
                <p className="text-xs text-slate-500 mb-1">
                  {message.sender_role} • {formatDate(message.created_at)}
                </p>
                <p className="text-sm whitespace-pre-wrap">{message.body}</p>
              </div>
            );
          })}
        </div>

        <div className="space-y-2">
          <Input
            value={draftMessage}
            onChange={(event) => setDraftMessage(event.target.value)}
            placeholder="Type a message"
            disabled={sending}
          />
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="flex justify-end">
            <Button type="button" onClick={sendMessage} disabled={sending}>
              {sending ? "Sending..." : "Send Message"}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
