import CountdownTimer from "@/components/common/CountdownTimer";

type TimelineStep = {
  key: string;
  label: string;
  desc: string;
};

const STEPS: TimelineStep[] = [
  { key: "payment_pending", label: "Payment Pending", desc: "Buyer completes payment through TradeSafe." },
  { key: "funds_received", label: "Funds Secured", desc: "Payment captured and held in escrow." },
  { key: "in_transit", label: "In Transit", desc: "Seller has dispatched the order with tracking." },
  { key: "pending_confirmation", label: "Awaiting Confirmation", desc: "Seller confirmed delivery — buyer has 24 h to accept or dispute." },
  { key: "funds_released", label: "Funds Released", desc: "Order complete. Funds released to seller." },
];

const DISPUTE_STEPS: TimelineStep[] = [
  { key: "disputed", label: "Disputed", desc: "Buyer raised a dispute. Seller has 24 h to respond." },
  { key: "funds_frozen", label: "Funds Frozen", desc: "Third dispute — funds frozen for platform arbitration." },
  { key: "arbitration", label: "Arbitration", desc: "Platform admin is reviewing the dispute." },
];

const STEP_ORDER = [
  "payment_pending",
  "funds_received",
  "in_transit",
  "pending_confirmation",
  "funds_released",
];

function stepIndex(status: string) {
  return STEP_ORDER.indexOf(status);
}

type Props = {
  orderStatus: string;
  escrowStatus: string;
  deliveryConfirmedAt?: string | null;
  inTransitAt?: string | null;
};

export default function ProductOrderTimeline({
  orderStatus,
  escrowStatus,
  deliveryConfirmedAt,
}: Props) {
  const isDisputed =
    escrowStatus === "DISPUTED" ||
    escrowStatus === "FUNDS_FROZEN_FOR_DISPUTE" ||
    escrowStatus === "ARBITRATION" ||
    escrowStatus === "ARBITRATION_PENDING" ||
    escrowStatus === "ARBITRATION_ESCALATED";

  const isCancelled =
    orderStatus === "cancelled" || escrowStatus === "CANCELLED";

  const isAwaitingCancel = escrowStatus === "AWAITING_SELLER_CANCEL";

  const currentIdx = stepIndex(orderStatus);

  const deadline24h =
    deliveryConfirmedAt
      ? new Date(new Date(deliveryConfirmedAt).getTime() + 24 * 60 * 60 * 1000).toISOString()
      : null;

  return (
    <div className="space-y-2 text-sm">
      {isCancelled ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="font-medium text-red-900">Order Cancelled</p>
          <p className="text-red-700">This order has been cancelled and any held funds refunded.</p>
        </div>
      ) : isDisputed ? (
        <>
          {DISPUTE_STEPS.map((step) => {
            const active =
              (step.key === "disputed" && (escrowStatus === "DISPUTED" || orderStatus === "disputed")) ||
              (step.key === "funds_frozen" && escrowStatus === "FUNDS_FROZEN_FOR_DISPUTE") ||
              (step.key === "arbitration" &&
                (escrowStatus === "ARBITRATION" ||
                  escrowStatus === "ARBITRATION_PENDING" ||
                  escrowStatus === "ARBITRATION_ESCALATED"));

            return (
              <div
                key={step.key}
                className={`rounded-xl border p-3 ${active ? "border-rose-300 bg-rose-50" : "border-slate-200"}`}
              >
                <p className={`font-medium ${active ? "text-rose-900" : "text-slate-500"}`}>
                  {active ? "→ " : ""}
                  {step.label}
                </p>
                <p className={active ? "text-rose-700" : "text-slate-400"}>{step.desc}</p>
              </div>
            );
          })}
        </>
      ) : isAwaitingCancel ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="font-medium text-amber-900">→ Cancellation Requested</p>
          <p className="text-amber-700">A cancellation has been requested and is awaiting the seller's response.</p>
        </div>
      ) : (
        <>
          {STEPS.map((step) => {
            const idx = STEP_ORDER.indexOf(step.key);
            const isActive = step.key === orderStatus;
            const isDone = currentIdx > idx;

            return (
              <div
                key={step.key}
                className={`rounded-xl border p-3 ${
                  isActive
                    ? "border-blue-300 bg-blue-50"
                    : isDone
                      ? "border-emerald-200 bg-emerald-50 opacity-70"
                      : "border-slate-200"
                }`}
              >
                <p
                  className={`font-medium ${
                    isActive ? "text-blue-900" : isDone ? "text-emerald-800" : "text-slate-400"
                  }`}
                >
                  {isDone ? "✓ " : isActive ? "→ " : ""}
                  {step.label}
                </p>
                <p className={isActive ? "text-blue-700" : isDone ? "text-emerald-700" : "text-slate-400"}>
                  {step.desc}
                </p>

                {isActive && step.key === "pending_confirmation" && deadline24h ? (
                  <div className="mt-2">
                    <CountdownTimer
                      deadlineIso={deadline24h}
                      label="Auto-accept in"
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
