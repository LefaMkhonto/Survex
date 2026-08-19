import React from "react";
import { calculateTransactionFees, getConsolidatedFeeDisplay } from "@/src/lib/fee-calculator";
import { formatCurrency } from "@/src/lib/money";

interface FeeBreakdownProps {
  milestoneAmount: number;
}

export function FeeBreakdown({ milestoneAmount }: FeeBreakdownProps) {
  const fees = calculateTransactionFees(milestoneAmount);
  const consolidated = getConsolidatedFeeDisplay(fees);

  return (
    <div className="space-y-2 p-4 bg-slate-50 rounded-xl border border-slate-200">
      <div className="flex justify-between font-medium">
        <span>Milestone Amount:</span>
        <span>{formatCurrency(fees.milestoneAmount)}</span>
      </div>

      <div className="flex justify-between text-sm text-slate-600">
        <span className="flex items-center gap-1">
          {consolidated.label}
          <div className="group relative">
            <span className="cursor-help text-slate-400">ⓘ</span>
            <div className="absolute left-0 bottom-full mb-2 hidden group-hover:block w-64 p-2 bg-black text-white text-xs rounded shadow-lg z-10">
              {consolidated.breakdown}
            </div>
          </div>
        </span>
        <span>{formatCurrency(consolidated.amount)}</span>
      </div>

      <details className="text-xs text-slate-500 cursor-pointer">
        <summary className="hover:text-slate-700">View fee breakdown</summary>
        <div className="mt-2 space-y-1 pl-2 border-l-2 border-slate-200">
          <div className="flex justify-between">
            <span>TradeSafe Fixed Fee:</span>
            <span>{formatCurrency(fees.tradeSafeFixedFee)}</span>
          </div>
          <div className="flex justify-between">
            <span>Payment Processing (2.5%):</span>
            <span>{formatCurrency(fees.paymentProcessingFee)}</span>
          </div>
          <div className="flex justify-between">
            <span>VAT on fees (15%):</span>
            <span>{formatCurrency(fees.vatOnFees)}</span>
          </div>
          <div className="flex justify-between">
            <span>Platform Fee (2.5%):</span>
            <span>{formatCurrency(fees.platformFee)}</span>
          </div>
        </div>
      </details>

      <div className="flex justify-between font-bold pt-2 border-t border-slate-200 text-lg">
        <span>Total Payable:</span>
        <span>{formatCurrency(fees.totalPayable)}</span>
      </div>
      
      <p className="text-[10px] text-slate-400 mt-2 italic">
        * TradeSafe holds funds securely in escrow until delivery is confirmed.
      </p>
    </div>
  );
}
