import Link from "next/link";
import { db } from "@/src/db";
import { escrow_transactions, profiles } from "@/src/db/schema";
import { inArray } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
} from "@/components/ui/card";

const ACTIVE_STATUSES = [
  "FUNDS_FROZEN_FOR_DISPUTE",
  "ARBITRATION",
  "ARBITRATION_PENDING",
  "ARBITRATION_ESCALATED",
];
const RESOLVED_STATUSES = ["COMPLETED", "CANCELLED"];

function statusBadgeTone(status: string) {
  if (status === "FUNDS_FROZEN_FOR_DISPUTE")
    return "bg-rose-100 text-rose-800 border-rose-300";
  if (status === "COMPLETED")
    return "bg-emerald-100 text-emerald-800 border-emerald-300";
  if (status === "CANCELLED")
    return "bg-slate-100 text-slate-700 border-slate-300";
  if (status.startsWith("ARBITRATION"))
    return "bg-orange-100 text-orange-800 border-orange-300";
  return "bg-slate-100 text-slate-700 border-slate-300";
}

function DisputeCard({
  dispute,
  profileMap,
  fmt,
}: {
  dispute: Awaited<ReturnType<typeof db.query.escrow_transactions.findMany>>[0];
  profileMap: Map<string, { id: string; email: string | null; name: string | null; surname: string | null }>;
  fmt: (v: string | number | null | undefined) => string;
}) {
  const buyer = profileMap.get(dispute.buyer_id);
  const seller = profileMap.get(dispute.seller_id);
  return (
    <Link href={`/admin/disputes/${dispute.id}`} className="block">
      <Card className="hover:border-violet-300 hover:shadow-sm transition-all">
        <CardContent className="pt-4 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm text-slate-700">
                  {dispute.id.slice(0, 12)}…
                </span>
                <Badge className={`text-xs ${statusBadgeTone(dispute.status)}`}>
                  {dispute.status.replace(/_/g, " ")}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {dispute.transaction_kind}
                </Badge>
                <span className="text-xs text-rose-600 font-medium">
                  Dispute #{dispute.dispute_count}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Buyer:{" "}
                <span className="font-medium text-slate-700">
                  {buyer?.name || buyer?.email || dispute.buyer_id.slice(0, 8)}
                </span>{" "}
                · Seller:{" "}
                <span className="font-medium text-slate-700">
                  {seller?.name || seller?.email || dispute.seller_id.slice(0, 8)}
                </span>
              </p>
              {dispute.arbitration_at && (
                <p className="text-xs text-slate-400">
                  Escalated {new Date(dispute.arbitration_at).toLocaleString("en-ZA")}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-900">
                R{fmt(dispute.milestone_amount)}
              </p>
              <p className="text-xs text-slate-400">milestone</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export default async function AdminDisputesPage() {
  const [activeDisputes, resolvedDisputes] = await Promise.all([
    db.query.escrow_transactions.findMany({
      where: (t, { inArray }) => inArray(t.status, ACTIVE_STATUSES),
      orderBy: (t, { desc }) => [desc(t.arbitration_at)],
    }),
    db.query.escrow_transactions.findMany({
      where: (t, { inArray, and, gt }) =>
        and(inArray(t.status, RESOLVED_STATUSES), gt(t.dispute_count, 0)),
      orderBy: (t, { desc }) => [desc(t.updated_at)],
    }),
  ]);

  const allRows = [...activeDisputes, ...resolvedDisputes];
  const profileIds = [
    ...new Set([...allRows.map((d) => d.buyer_id), ...allRows.map((d) => d.seller_id)]),
  ];

  const profileRows = profileIds.length
    ? await db.query.profiles.findMany({
        where: inArray(profiles.id, profileIds),
        columns: { id: true, email: true, name: true, surname: true },
      })
    : [];

  const profileMap = new Map(profileRows.map((p) => [p.id, p]));

  const fmt = (val: string | number | null | undefined) => {
    const n = Number(val ?? 0);
    return isNaN(n) ? "0.00" : n.toFixed(2);
  };

  return (
    <div className="space-y-8">
      {/* Active disputes */}
      <div className="space-y-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">Active Disputes</h2>
          <p className="mt-1 text-sm text-slate-500">
            {activeDisputes.length} dispute{activeDisputes.length !== 1 ? "s" : ""} awaiting review
          </p>
        </div>

        {activeDisputes.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-slate-500">
              No active disputes. All clear.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {activeDisputes.map((dispute) => (
              <DisputeCard key={dispute.id} dispute={dispute} profileMap={profileMap} fmt={fmt} />
            ))}
          </div>
        )}
      </div>

      {/* Resolved arbitrations */}
      {resolvedDisputes.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-600">Resolved Arbitrations</h2>
            <p className="mt-1 text-sm text-slate-400">
              Past disputes that went through arbitration and have been closed.
            </p>
          </div>
          <div className="space-y-3 opacity-75">
            {resolvedDisputes.map((dispute) => (
              <DisputeCard key={dispute.id} dispute={dispute} profileMap={profileMap} fmt={fmt} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
