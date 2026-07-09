"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, Play, ShieldAlert, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import ServiceArbitrationPanel from "@/components/common/ServiceArbitrationPanel";
import { calculateTransactionFees } from "@/src/lib/fee-calculator";
import { canCancelAllocation } from "@/src/lib/milestone-state";

export type AllocationState =
  | "PENDING_CONFIRMATION"
  | "CREATED"
  | "INVITATION_SENT"
  | "NEGOTIATION"
  | "ACCEPTED"
  | "PAYMENT_PENDING"
  | "FUNDS_DEPOSITED"
  | "PAYMENT_FAILED"
  | "PAYMENT_ERROR"
  | "FUNDS_RECEIVED"
  | "INITIATED"
  | "DELIVERED"
  | "FUNDS_RELEASED"
  | "CANCELED"
  | "REFUNDED"
  | "DECLINED"
  | "DISPUTED"
  | "ABANDONED"
  | "LEGAL"
  | "ADMIN_SUSPENDED"
  | "ADMIN_CANCELED"
  | "ADMIN_REFUNDED"
  | "DISPUTED_EXTENDED"
  | "DISPUTED_RENEGOTIATE";

export type AllocationCardModel = {
  id: string;
  quote_id: string;
  milestone_id: string;
  sequence_number: number;
  tradesafe_transaction_id: string;
  tradesafe_allocation_id: string;
  amount: string;
  description: string;
  metadata?: Record<string, unknown> | null;
  milestone_amount?: string | null;
  tradesafe_fixed_fee?: string | null;
  payment_processing_fee?: string | null;
  vat_on_fees?: string | null;
  platform_fee?: string | null;
  total_payable?: string | null;
  dispute_count?: number | null;
  dispute_attempt_number?: number | null;
  state: AllocationState | string;
  started_at?: string | null;
  completed_at?: string | null;
  released_at?: string | null;
  cancelled_at?: string | null;
  last_synced_at?: string | null;
  deadline?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type TransactionProgressProps = {
  quoteId: string;
  quoteStatus: string;
  total: string;
  allocations: AllocationCardModel[];
  role: "BUSINESS" | "CUSTOMER";
  busyAllocationId?: string;
  onAction: (input: {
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
  }) => Promise<void> | void;
};

const WARNING_WINDOW_MS = 2 * 60 * 60 * 1000;
const COUNTDOWN_WINDOW_MS = 24 * 60 * 60 * 1000;

type CountdownKind = "confirmation" | "dispute";

type TimelineEntry = {
  label: string;
  value: string;
  detail?: string;
};

type CountdownWindow = {
  kind: CountdownKind;
  startedAt: string;
  endsAt: string;
  title: string;
  description: string;
  actionLabel: string;
  completionLabel: string;
};

function toNumber(value?: string | null) {
  const parsed = Number(value ?? 0);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function formatCurrency(value: string) {
  const amount = Number(value || 0);
  return `R${Number.isNaN(amount) ? "0.00" : amount.toFixed(2)}`;
}

function formatDate(value?: string | null) {
  if (!value) return "-";

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "-";

  return parsed.toLocaleString();
}

function formatCountdown(target: string | null | undefined, now: number) {
  if (!target) return null;

  const targetTime = new Date(target).getTime();
  if (Number.isNaN(targetTime)) return null;

  const remaining = Math.max(0, targetTime - now);
  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    expired: remaining <= 0,
    warning: remaining > 0 && remaining <= WARNING_WINDOW_MS,
    remaining,
    total: Math.max(1, targetTime - (now - remaining)),
    label: `${hours}h ${minutes}m ${seconds}s`,
  };
}

function isDisputeState(state: string) {
  return ["DISPUTED", "DISPUTED_EXTENDED", "DISPUTED_RENEGOTIATE"].includes(
    state,
  );
}

function isEscalatedToArbitration(allocation: AllocationCardModel) {
  const metadata = allocation.metadata || {};
  return metadata.arbitrationRequired === true;
}

function getCountdownWindow(
  allocation: AllocationCardModel,
): CountdownWindow | null {
  if (allocation.state === "PENDING_CONFIRMATION" && allocation.started_at) {
    const startTime = new Date(allocation.started_at).getTime();
    if (Number.isNaN(startTime)) return null;

    return {
      kind: "confirmation",
      startedAt: allocation.started_at,
      endsAt: new Date(startTime + COUNTDOWN_WINDOW_MS).toISOString(),
      title: "24-hour delivery confirmation window",
      description:
        "The buyer can accept delivery or dispute it. If the timer expires, delivery is auto-accepted.",
      actionLabel: "Auto-accepts in",
      completionLabel: "Delivery will auto-accept when the timer expires.",
    };
  }

  if (isDisputeState(allocation.state)) {
    if (isEscalatedToArbitration(allocation)) {
      // Already escalated to Survex arbitration — funds are frozen and the
      // TradeSafe 24h auto-cancel no longer applies (see escalateToArbitration
      // in src/lib/escrow-transactions.ts). Showing a "seller response
      // window" countdown here would be misleading.
      return null;
    }

    const metadata = allocation.metadata || {};
    const startedAt =
      typeof metadata.disputeWindowStartedAt === "string"
        ? metadata.disputeWindowStartedAt
        : allocation.updated_at || allocation.completed_at || null;

    if (!startedAt) return null;

    const startTime = new Date(startedAt).getTime();
    if (Number.isNaN(startTime)) return null;

    return {
      kind: "dispute",
      startedAt,
      endsAt: new Date(startTime + COUNTDOWN_WINDOW_MS).toISOString(),
      title: "24-hour seller response window",
      description:
        "The seller can respond to the dispute. If the timer expires, TradeSafe auto-cancels and refunds the transaction.",
      actionLabel: "Auto-refunds in",
      completionLabel:
        "If the seller does not respond, the transaction will auto-cancel and refund.",
    };
  }

  return null;
}

function getDeadlineCountdown(allocation: AllocationCardModel, now: number) {
  const window = getCountdownWindow(allocation);

  if (!window) return null;

  const countdown = formatCountdown(window.endsAt, now);
  const startTime = new Date(window.startedAt).getTime();
  const endTime = new Date(window.endsAt).getTime();
  const duration = Math.max(1, endTime - startTime);
  const elapsed = Math.max(0, now - startTime);
  const progress = Math.min(100, (elapsed / duration) * 100);

  return {
    ...window,
    countdown,
    progress,
  };
}

function buildFeeSummary(allocation: AllocationCardModel) {
  const baseAmount =
    toNumber(allocation.milestone_amount) || toNumber(allocation.amount);
  const fallback = calculateTransactionFees(baseAmount);

  return {
    baseAmount,
    tradeSafeFixedFee:
      toNumber(allocation.tradesafe_fixed_fee) || fallback.tradeSafeFixedFee,
    paymentProcessingFee:
      toNumber(allocation.payment_processing_fee) ||
      fallback.paymentProcessingFee,
    vatOnFees: toNumber(allocation.vat_on_fees) || fallback.vatOnFees,
    platformFee: toNumber(allocation.platform_fee) || fallback.platformFee,
    totalPayable: toNumber(allocation.total_payable) || fallback.totalPayable,
  };
}

function buildTimelineEntries(
  allocation: AllocationCardModel,
): TimelineEntry[] {
  const metadata = allocation.metadata || {};
  const disputeWindowStartedAt =
    typeof metadata.disputeWindowStartedAt === "string"
      ? metadata.disputeWindowStartedAt
      : null;
  const lastSellerDisputeResponseAt =
    typeof metadata.lastSellerDisputeResponseAt === "string"
      ? metadata.lastSellerDisputeResponseAt
      : null;
  const disputeCount =
    typeof allocation.dispute_count === "number"
      ? allocation.dispute_count
      : typeof allocation.dispute_attempt_number === "number"
        ? allocation.dispute_attempt_number
        : typeof metadata.disputeCount === "number"
          ? metadata.disputeCount
          : typeof metadata.disputeAttemptNumber === "number"
            ? metadata.disputeAttemptNumber
            : 0;

  return [
    {
      label: "Delivery confirmed by seller",
      value: formatDate(allocation.started_at),
      detail: allocation.started_at
        ? "The seller confirmed the delivery and the review window opened."
        : "Not yet recorded.",
    },
    {
      label: "Buyer accepted delivery",
      value: formatDate(allocation.released_at),
      detail: allocation.released_at
        ? "Funds were released after buyer confirmation."
        : "Not yet recorded.",
    },
    {
      label: "Buyer disputed delivery",
      value: formatDate(disputeWindowStartedAt),
      detail:
        allocation.state === "DISPUTED" || isDisputeState(allocation.state)
          ? `Dispute attempt ${Math.max(1, disputeCount)}${disputeCount ? "" : ""} of 3.`
          : "Not yet recorded.",
    },
    {
      label: "Seller responded to dispute",
      value: formatDate(lastSellerDisputeResponseAt),
      detail: lastSellerDisputeResponseAt
        ? "The seller acknowledged the dispute and the process resumed or escalated."
        : "Not yet recorded.",
    },
    {
      label: "Cancellation initiated",
      value: formatDate(allocation.cancelled_at),
      detail: allocation.cancelled_at
        ? "The allocation or quote was cancelled locally or through TradeSafe."
        : "Not yet recorded.",
    },
    {
      label: "Funds released",
      value: formatDate(allocation.released_at),
      detail: allocation.released_at
        ? "The milestone completed successfully and funds were released."
        : "Not yet recorded.",
    },
    {
      label: "Refund issued",
      value:
        allocation.state === "REFUNDED"
          ? formatDate(allocation.updated_at || allocation.cancelled_at)
          : allocation.state === "CANCELED"
            ? formatDate(allocation.cancelled_at)
            : "-",
      detail:
        allocation.state === "REFUNDED"
          ? "TradeSafe refunded the buyer after a terminal refund outcome."
          : allocation.state === "CANCELED"
            ? "The transaction was cancelled before release completed."
            : "Not yet recorded.",
    },
    {
      label: "Arbitration / escalation triggered",
      value:
        allocation.state === "LEGAL" || allocation.state === "ADMIN_SUSPENDED"
          ? formatDate(allocation.updated_at)
          : typeof metadata.arbitrationRequired === "boolean" &&
              metadata.arbitrationRequired
            ? formatDate(allocation.updated_at)
            : "-",
      detail:
        allocation.state === "LEGAL" || allocation.state === "ADMIN_SUSPENDED"
          ? "Escalation is active and the allocation is locked."
          : typeof metadata.arbitrationRequired === "boolean" &&
              metadata.arbitrationRequired
            ? "The dispute reached the arbitration threshold."
            : "Not yet recorded.",
    },
    {
      label: "Last synced",
      value: formatDate(allocation.updated_at),
      detail: allocation.updated_at
        ? "Local state was last reconciled with TradeSafe."
        : "Not yet recorded.",
    },
  ];
}

function getStatusMeta(state: AllocationState | string) {
  switch (state) {
    case "PENDING_CONFIRMATION":
      return { label: "AWAITING BUYER APPROVAL", variant: "default" as const };
    case "CREATED":
      return { label: "CREATED", variant: "outline" as const };
    case "INVITATION_SENT":
    case "NEGOTIATION":
    case "ACCEPTED":
    case "PAYMENT_PENDING":
    case "FUNDS_DEPOSITED":
    case "PAYMENT_FAILED":
    case "PAYMENT_ERROR":
    case "FUNDS_RECEIVED":
      return { label: state, variant: "secondary" as const };
    case "INITIATED":
      return { label: "INITIATED", variant: "outline" as const };
    case "FUNDS_RELEASED":
      return { label: "FUNDS_RELEASED", variant: "default" as const };
    case "DISPUTED":
    case "DISPUTED_EXTENDED":
    case "DISPUTED_RENEGOTIATE":
      return { label: "Disputed", variant: "destructive" as const };
    case "CANCELED":
    case "REFUNDED":
    case "DECLINED":
    case "ABANDONED":
    case "LEGAL":
    case "ADMIN_SUSPENDED":
    case "ADMIN_CANCELED":
    case "ADMIN_REFUNDED":
      return { label: state, variant: "ghost" as const };
    default:
      return { label: state || "Unknown", variant: "outline" as const };
  }
}

function getStatusMessage(
  allocation: AllocationCardModel,
  countdown: ReturnType<typeof formatCountdown>,
  canStartFromSequence: boolean,
  allocationIndex: number,
  role: "BUSINESS" | "CUSTOMER",
) {
  switch (allocation.state) {
    case "CREATED":
      if (!canStartFromSequence) {
        return "This allocation is locked until the previous allocation is funds released.";
      }

      if (allocationIndex === 0) {
        return role === "BUSINESS"
          ? "Waiting for the business to start this allocation."
          : "Transaction failed or was cancelled. Please retry by starting the transaction again.";
      }

      return role === "CUSTOMER"
        ? "Ready for you to start the next transaction."
        : "Waiting for the buyer to start the next transaction.";
    case "INVITATION_SENT":
    case "NEGOTIATION":
    case "ACCEPTED":
    case "PAYMENT_PENDING":
    case "FUNDS_DEPOSITED":
    case "PAYMENT_FAILED":
    case "PAYMENT_ERROR":
    case "FUNDS_RECEIVED":
      return "TradeSafe is preparing this allocation.";
    case "INITIATED":
      return "Delivery in progress / awaiting buyer confirmation.";
    case "PENDING_CONFIRMATION":
      return "Pending your confirmation - please review the delivery.";
    case "FUNDS_RELEASED":
      return "Funds released.";
    case "DECLINED":
      return "Milestone declined.";
    case "DISPUTED":
    case "DISPUTED_EXTENDED":
    case "DISPUTED_RENEGOTIATE":
      return "Dispute in progress.";
    case "CANCELED":
    case "REFUNDED":
    case "ABANDONED":
    case "LEGAL":
    case "ADMIN_SUSPENDED":
    case "ADMIN_CANCELED":
    case "ADMIN_REFUNDED":
      return `TradeSafe state: ${allocation.state}.`;
    default:
      return "Allocation state unavailable.";
  }
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  return now;
}

function AllocationCard({
  allocation,
  role,
  isBusy,
  now,
  allocationIndex,
  canStartFromSequence,
  onAction,
  quoteStatus,
}: {
  allocation: AllocationCardModel;
  role: "BUSINESS" | "CUSTOMER";
  isBusy: boolean;
  now: number;
  allocationIndex: number;
  onAction: TransactionProgressProps["onAction"];
  canStartFromSequence: boolean;
  quoteStatus?: string;
}) {
  const countdownWindow = useMemo(
    () => getDeadlineCountdown(allocation, now),
    [allocation, now],
  );
  const countdown = countdownWindow?.countdown ?? null;
  const statusMeta = getStatusMeta(allocation.state);
  const statusMessage = getStatusMessage(
    allocation,
    countdown,
    canStartFromSequence,
    allocationIndex,
    role,
  );
  const deadlineLabel = countdown ? countdown.label : null;
  const metadata = allocation.metadata || {};
  const feeSummary = useMemo(() => buildFeeSummary(allocation), [allocation]);
  const timelineEntries = useMemo(
    () => buildTimelineEntries(allocation),
    [allocation],
  );
  const disputeAttemptNumber =
    typeof allocation.dispute_attempt_number === "number"
      ? allocation.dispute_attempt_number
      : typeof allocation.dispute_count === "number"
        ? allocation.dispute_count
        : typeof metadata.disputeAttemptNumber === "number"
          ? metadata.disputeAttemptNumber
          : typeof metadata.disputeCount === "number"
            ? metadata.disputeCount
            : 0;
  const milestoneTitle =
    typeof metadata.milestoneTitle === "string" ? metadata.milestoneTitle : "";

  const isInitiated = allocation.state === "INITIATED";
  const isReviewPending = allocation.state === "PENDING_CONFIRMATION";
  const isCreated = allocation.state === "CREATED";
  const isDisputed = isDisputeState(allocation.state);
  const isEscalated = isEscalatedToArbitration(allocation);
  const deadlinePassed = Boolean(countdown?.expired);
  const showBuyerReviewActions = role === "CUSTOMER" && isReviewPending;
  const showBuyerStartTransaction =
    role === "CUSTOMER" && isCreated && canStartFromSequence;
  const showBuyerCancel =
    role === "CUSTOMER" &&
    isInitiated &&
    canCancelAllocation({ state: allocation.state, role: "CUSTOMER" });
  const showSellerDisputeResponse =
    role === "BUSINESS" && isDisputed && !deadlinePassed && !isEscalated;
  // Either party can escalate an active dispute straight to Survex arbitration
  // — but only once; ServiceArbitrationPanel takes over after that.
  const showEscalateArbitration = isDisputed && !deadlinePassed && !isEscalated;
  const showBusinessStart =
    role === "BUSINESS" &&
    ((allocationIndex === 0 && isCreated) ||
      allocation.state === "ACCEPTED" ||
      allocation.state === "FUNDS_DEPOSITED" ||
      allocation.state === "FUNDS_RECEIVED");
  const showBusinessComplete = role === "BUSINESS" && isInitiated;
  const showBusinessCancel =
    role === "BUSINESS" &&
    canCancelAllocation({ state: allocation.state, role: "BUSINESS" });
  const showQuoteStop = isCreated && canStartFromSequence;
  const activeLifecycleValue =
    countdownWindow && countdown
      ? `${countdownWindow.actionLabel} ${deadlineLabel}`
      : allocation.state === "FUNDS_RELEASED"
        ? formatDate(allocation.released_at)
        : allocation.state === "CANCELED" || allocation.state === "REFUNDED"
          ? formatDate(allocation.cancelled_at)
          : isEscalated
            ? "Escalated to Survex arbitration"
            : allocation.state === "DISPUTED" || isDisputed
              ? "Waiting for seller response"
              : allocation.state === "PENDING_CONFIRMATION"
                ? "Waiting for buyer confirmation"
                : allocation.state;

  return (
    <Card className="border-border/70 bg-background shadow-sm" size="sm">
      <CardHeader className="border-b">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
              <span>
                Allocation {allocation.sequence_number + 1}
                {milestoneTitle ? ` · ${milestoneTitle}` : ""}
              </span>
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            </CardTitle>
            <CardDescription>{allocation.description}</CardDescription>
          </div>
          <div className="text-right">
            <p className="text-base font-semibold">
              {formatCurrency(feeSummary.baseAmount.toFixed(2))}
            </p>
            <p className="text-xs text-muted-foreground">
              Total payable {formatCurrency(feeSummary.totalPayable.toFixed(2))}
            </p>
            <p className="text-xs text-muted-foreground">
              TradeSafe allocation{" "}
              {allocation.tradesafe_allocation_id || allocation.id}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>{statusMessage}</p>
          {disputeAttemptNumber > 0 && (
            <p className="text-amber-600">
              Dispute attempt {Math.min(disputeAttemptNumber, 3)} of 3
            </p>
          )}
          {showBuyerCancel && (
            <p className="text-amber-600">
              This milestone can still be cancelled by the buyer or seller.
            </p>
          )}
        </div>

        {isDisputed && <ServiceArbitrationPanel allocationId={allocation.id} />}

        {countdownWindow && countdown && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-amber-950">
                  {countdownWindow.title}
                </p>
                <p className="text-xs text-amber-900/80">
                  {countdownWindow.description}
                </p>
              </div>
              <Badge variant={countdown.expired ? "destructive" : "default"}>
                {countdown.expired ? "Expired" : `${countdown.label} left`}
              </Badge>
            </div>

            <div className="mt-4 space-y-2">
              <div className="h-2 overflow-hidden rounded-full bg-amber-100">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${countdown.expired ? "bg-red-600" : "bg-amber-600"}`}
                  style={{ width: `${Math.max(4, countdownWindow.progress)}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-amber-900/70">
                  {countdownWindow.kind === "confirmation"
                    ? "Buyer response window"
                    : "Seller response window"}
                </span>
                <span className="font-medium text-amber-950">
                  {countdown.expired
                    ? countdownWindow.completionLabel
                    : `${countdownWindow.actionLabel} ${countdown.label}`}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-3 rounded-xl border border-border/70 bg-background p-4 text-xs sm:grid-cols-3">
          <div className="space-y-1">
            <p className="font-medium text-foreground/80">Started Date</p>
            <p className="text-muted-foreground">
              {formatDate(allocation.started_at)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-medium text-foreground/80">
              {allocation.state === "CANCELED" ||
              allocation.state === "REFUNDED"
                ? "Closed Date"
                : "Released Date"}
            </p>
            <p className="text-muted-foreground">
              {allocation.state === "CANCELED" ||
              allocation.state === "REFUNDED"
                ? formatDate(allocation.cancelled_at)
                : formatDate(allocation.released_at)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-medium text-foreground/80">Current Status</p>
            <p className="text-muted-foreground">{activeLifecycleValue}</p>
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Financial Breakdown
              </p>
              <p className="text-xs text-muted-foreground">
                Base milestone amount and the loaded escrow fees.
              </p>
            </div>
            <Badge variant="outline">Concise summary</Badge>
          </div>

          <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-lg bg-background px-3 py-2">
              <span className="text-muted-foreground">
                Base milestone amount
              </span>
              <span className="font-medium text-foreground">
                {formatCurrency(feeSummary.baseAmount.toFixed(2))}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-background px-3 py-2">
              <span className="text-muted-foreground">TradeSafe fixed fee</span>
              <span className="font-medium text-foreground">
                {formatCurrency(feeSummary.tradeSafeFixedFee.toFixed(2))}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-background px-3 py-2">
              <span className="text-muted-foreground">
                TradeSafe percentage fee (2.5%)
              </span>
              <span className="font-medium text-foreground">
                {formatCurrency(feeSummary.paymentProcessingFee.toFixed(2))}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-background px-3 py-2">
              <span className="text-muted-foreground">VAT on fees (15%)</span>
              <span className="font-medium text-foreground">
                {formatCurrency(feeSummary.vatOnFees.toFixed(2))}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-background px-3 py-2">
              <span className="text-muted-foreground">
                Platform / service fee (7.5%)
              </span>
              <span className="font-medium text-foreground">
                {formatCurrency(feeSummary.platformFee.toFixed(2))}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-background px-3 py-2">
              <span className="text-muted-foreground">Total payable</span>
              <span className="font-semibold text-foreground">
                {formatCurrency(feeSummary.totalPayable.toFixed(2))}
              </span>
            </div>
          </div>
        </div>

        <details className="group rounded-xl border border-border/70 bg-background p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-foreground">
            <span>View Timeline</span>
            <span className="text-xs font-normal text-muted-foreground group-open:hidden">
              Expand lifecycle details
            </span>
            <span className="text-xs font-normal text-muted-foreground hidden group-open:inline">
              Collapse lifecycle details
            </span>
          </summary>

          <div className="mt-4 space-y-3">
            {timelineEntries.map((entry) => (
              <div
                key={entry.label}
                className="flex gap-3 rounded-lg bg-muted/30 p-3"
              >
                <div className="mt-1 flex flex-col items-center">
                  <span className="h-3 w-3 rounded-full bg-foreground/40" />
                  <span className="h-full min-h-6 w-px bg-border" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {entry.label}
                    </p>
                    <span className="text-xs text-muted-foreground">
                      {entry.value}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {entry.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </details>

        <Separator />

        {quoteStatus !== "TERMINATED" &&
          (showBuyerStartTransaction ||
            showBuyerReviewActions ||
            showSellerDisputeResponse ||
            showEscalateArbitration ||
            showBuyerCancel ||
            showBusinessStart ||
            showBusinessComplete ||
            showBusinessCancel) && (
            <div className="flex flex-wrap gap-2">
              {showBuyerStartTransaction && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    onAction({
                      allocationId: allocation.id,
                      action: "start_transaction",
                    })
                  }
                  disabled={isBusy}
                >
                  <Play className="mr-1.5 h-3.5 w-3.5" />
                  Start Transaction
                </Button>
              )}
              {showBusinessStart && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    onAction({ allocationId: allocation.id, action: "start" })
                  }
                  disabled={isBusy}
                >
                  <Play className="mr-1.5 h-3.5 w-3.5" />
                  Start Delivery
                </Button>
              )}
              {showBusinessComplete && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    onAction({
                      allocationId: allocation.id,
                      action: "complete",
                    })
                  }
                  disabled={isBusy}
                >
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                  Complete Delivery
                </Button>
              )}
              {showQuoteStop && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onAction({ allocationId: allocation.id, action: "cancel" })
                  }
                  disabled={isBusy}
                >
                  <XCircle className="mr-1.5 h-3.5 w-3.5" />
                  Stop Quote
                </Button>
              )}
              {showBusinessCancel && !showQuoteStop && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onAction({ allocationId: allocation.id, action: "cancel" })
                  }
                  disabled={isBusy}
                >
                  <XCircle className="mr-1.5 h-3.5 w-3.5" />
                  Cancel Delivery
                </Button>
              )}
              {showBuyerCancel && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onAction({ allocationId: allocation.id, action: "cancel" })
                  }
                  disabled={isBusy}
                >
                  <XCircle className="mr-1.5 h-3.5 w-3.5" />
                  Cancel Delivery
                </Button>
              )}
              {showBuyerReviewActions && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    onAction({ allocationId: allocation.id, action: "accept" })
                  }
                  disabled={isBusy}
                >
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                  Accept Delivery
                </Button>
              )}
              {showBuyerReviewActions && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onAction({ allocationId: allocation.id, action: "dispute" })
                  }
                  disabled={isBusy}
                >
                  <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
                  Dispute
                </Button>
              )}
              {showSellerDisputeResponse && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onAction({
                      allocationId: allocation.id,
                      action: "acknowledge_dispute",
                    })
                  }
                  disabled={isBusy}
                >
                  <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
                  Acknowledge Dispute / Resume Delivery
                </Button>
              )}
              {showEscalateArbitration && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    onAction({
                      allocationId: allocation.id,
                      action: "escalate_arbitration",
                    })
                  }
                  disabled={isBusy}
                >
                  <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
                  Escalate to Survex Arbitration
                </Button>
              )}
            </div>
          )}
      </CardContent>
    </Card>
  );
}

export function TransactionProgress({
  quoteId,
  quoteStatus,
  total,
  allocations,
  role,
  busyAllocationId,
  onAction,
}: TransactionProgressProps) {
  const now = useNow();
  const orderedAllocations = useMemo(
    () =>
      [...allocations].sort((a, b) => a.sequence_number - b.sequence_number),
    [allocations],
  );

  const releasedCount = orderedAllocations.filter(
    (allocation) => allocation.state === "FUNDS_RELEASED",
  ).length;
  const activeAllocation = orderedAllocations.find(
    (allocation) =>
      ["INITIATED"].includes(allocation.state) && quoteStatus !== "TERMINATED",
  );

  if (orderedAllocations.length === 0) {
    return null;
  }

  return (
    <Card className="border-foreground/10 bg-muted/20" size="sm">
      <CardHeader className="border-b">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-sm">Transaction Progress</CardTitle>
            <CardDescription>
              Quote {quoteId} · {orderedAllocations.length} allocations ·{" "}
              {formatCurrency(total)} total
            </CardDescription>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>{quoteStatus}</p>
            <p>
              {releasedCount}/{orderedAllocations.length} released
            </p>
            {activeAllocation && (
              <p className="inline-flex items-center gap-1 text-foreground">
                <Clock3 className="h-3.5 w-3.5" />
                Active: {activeAllocation.description}
              </p>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-4">
        {orderedAllocations.map((allocation, index) => (
          <div key={allocation.id} className="space-y-3">
            <AllocationCard
              allocation={allocation}
              role={role}
              isBusy={busyAllocationId === allocation.id}
              now={now}
              allocationIndex={index}
              canStartFromSequence={
                index === 0 ||
                orderedAllocations[index - 1]?.state === "FUNDS_RELEASED"
              }
              onAction={onAction}
              quoteStatus={quoteStatus}
            />
            {index < orderedAllocations.length - 1 && (
              <Separator className="opacity-50" />
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
