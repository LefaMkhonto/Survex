"use client";

import { useEffect, useState } from "react";
import EvidenceSubmissionDialog from "@/components/common/EvidenceSubmissionDialog";
import ConsentBanner from "@/components/common/ConsentBanner";

type ArbitrationInfo = {
  escrowTransactionId: string;
  status: string;
  role: "buyer" | "seller";
};

/**
 * Per-allocation arbitration UI for the service conversation view. Mirrors the
 * product order page: once a milestone is in Survex (internal) arbitration it
 * lets either party submit evidence, and surfaces the two-party consent prompt
 * when the admin has proposed a resolution. Renders nothing until it resolves a
 * participant escrow row, so it is safe to mount for any disputed allocation.
 */
export default function ServiceArbitrationPanel({
  allocationId,
}: {
  allocationId: string;
}) {
  const [info, setInfo] = useState<ArbitrationInfo | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/service/allocations/${allocationId}/arbitration`)
      .then((r) => (r.ok ? r.json() : { arbitration: null }))
      .then((data) => {
        if (active) setInfo(data.arbitration ?? null);
      })
      .catch(() => {
        if (active) setInfo(null);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [allocationId]);

  if (!loaded || !info) return null;

  const isInternalArbitration = info.status === "FUNDS_FROZEN_FOR_DISPUTE";
  const isEscalatedToTradeSafe =
    info.status === "ARBITRATION_ESCALATED" ||
    info.status === "ARBITRATION" ||
    info.status === "ARBITRATION_PENDING";

  return (
    <div className="space-y-3">
      {isInternalArbitration && (
        <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
          <div>
            <p className="text-sm font-medium text-rose-900">
              Escalated to Survex arbitration
            </p>
            <p className="mt-1 text-xs text-rose-800">
              Funds are frozen. The Survex team will review evidence from both
              parties and propose a resolution. Submitting evidence helps us
              reach a fair outcome.
            </p>
          </div>
          <EvidenceSubmissionDialog
            escrowTransactionId={info.escrowTransactionId}
            submitterRole={info.role}
          />
        </div>
      )}

      {isEscalatedToTradeSafe && (
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">
          <p className="font-medium text-orange-900">Escalated to TradeSafe</p>
          <p className="mt-1">
            This dispute has been handed to TradeSafe&apos;s arbitration team.
            They will review it independently and contact both parties with the
            final decision. No further action is required from you here.
          </p>
        </div>
      )}

      {/* Self-hides when there is no pending consent request. */}
      <ConsentBanner
        escrowTransactionId={info.escrowTransactionId}
        role={info.role}
      />
    </div>
  );
}
