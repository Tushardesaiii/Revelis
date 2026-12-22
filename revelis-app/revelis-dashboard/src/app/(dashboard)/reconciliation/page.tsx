"use client";

import { useState } from "react";
import { Scale, RefreshCw, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { PageHeader, Badge, DataTable, StatTile, GradientButton, FeatureNote, Card, type Column } from "@/components/ui";
import { TableSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuthStore } from "@/stores/auth.store";
import { useReconciliationReports, useRunReconciliation } from "@/hooks/use-reconciliation";
import type { ReconciliationReport } from "@/lib/api/reconciliation.service";
import { friendlyMessage } from "@/lib/api";

const typeLabel: Record<string, string> = {
  missing_capture: "Missing capture",
  amount_mismatch: "Amount mismatch",
  currency_mismatch: "Currency mismatch",
  duplicate_capture: "Duplicate capture",
  orphaned_payment: "Orphaned payment",
  orphaned_refund: "Orphaned refund",
};

const typeTone = (t: string): "amber" | "red" | "blue" => {
  if (t === "amount_mismatch" || t === "currency_mismatch") return "amber";
  if (t === "missing_capture" || t === "orphaned_payment" || t === "orphaned_refund" || t === "duplicate_capture") return "red";
  return "blue";
};

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

function detailText(r: ReconciliationReport): string {
  const d = r.details ?? {};
  if (d.localAmount != null && d.rzpAmount != null) return `Local ₹${d.localAmount} vs gateway ₹${d.rzpAmount}`;
  if (d.localCurrency && d.rzpCurrency) return `Local ${d.localCurrency} vs gateway ${d.rzpCurrency}`;
  return d.message ?? "—";
}

export default function ReconciliationPage() {
  const slug = useAuthStore((s) => s.workspace?.slug ?? null);
  const { data, isLoading, isError, error } = useReconciliationReports();
  const showSkeleton = useDelayedLoading(isLoading);
  const runM = useRunReconciliation();
  const [runMsg, setRunMsg] = useState<string | null>(null);
  const [runErr, setRunErr] = useState("");

  if (!slug) {
    return (
      <div>
        <PageHeader title="Reconciliation" icon={<Scale size={20} />} subtitle="Match local payment records against the gateway and surface discrepancies." />
        <Card className="text-sm text-text-secondary">Reconciliation is scoped to an organizer workspace. Sign in as an organizer to view it.</Card>
      </div>
    );
  }

  const rows = data ?? [];
  const open = rows.filter((r) => r.status === "open").length;
  const mismatches = rows.filter((r) => r.discrepancyType === "amount_mismatch" || r.discrepancyType === "currency_mismatch").length;
  const missing = rows.filter((r) => r.discrepancyType === "missing_capture" || r.discrepancyType === "orphaned_payment" || r.discrepancyType === "orphaned_refund").length;

  const run = () => {
    setRunErr("");
    setRunMsg(null);
    runM.mutate(undefined, {
      onSuccess: (res) => setRunMsg(res.anomaliesCount === 0 ? "Reconciliation complete — no discrepancies found." : `Reconciliation complete — ${res.anomaliesCount} discrepancy${res.anomaliesCount === 1 ? "" : "ies"} recorded.`),
      onError: (e) => setRunErr(friendlyMessage(e)),
    });
  };

  const cols: Column<ReconciliationReport>[] = [
    { key: "ref", header: "Reference", render: (r) => <span className="font-mono text-xs text-text-primary">{r.razorpayPaymentId ?? r.paymentTransactionId ?? "—"}</span> },
    { key: "type", header: "Discrepancy", render: (r) => <Badge tone={typeTone(r.discrepancyType)}>{typeLabel[r.discrepancyType] ?? r.discrepancyType}</Badge> },
    { key: "detail", header: "Detail", render: (r) => <span className="text-xs text-text-secondary">{detailText(r)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge tone={r.status === "open" ? "amber" : "green"}>{r.status}</Badge> },
    { key: "date", header: "Detected", render: (r) => <span className="text-xs">{fmtDate(r.createdAt)}</span> },
  ];

  return (
    <div>
      <PageHeader
        title="Payment Reconciliation"
        icon={<Scale size={20} />}
        subtitle="Compares local payment & refund records against the gateway over the last 24 hours and flags any discrepancy."
        action={<GradientButton onClick={run} disabled={runM.isPending}>{runM.isPending ? <><Loader2 size={15} className="animate-spin" /> Running…</> : <><RefreshCw size={15} /> Run reconciliation</>}</GradientButton>}
      />

      {runMsg && <div className="mb-4 flex items-center gap-2 rounded-xl border border-success/30 bg-success/[0.07] px-3 py-2 text-sm text-success"><CheckCircle2 size={16} /> {runMsg}</div>}
      {runErr && <div className="mb-4 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-sm text-danger"><AlertCircle size={16} /> {runErr}</div>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Open discrepancies" value={String(open)} accent="amber" />
        <StatTile label="Amount/currency mismatches" value={String(mismatches)} accent="red" />
        <StatTile label="Missing / orphaned" value={String(missing)} accent="pink" />
        <StatTile label="Total reports" value={String(rows.length)} accent="blue" />
      </div>

      {isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>
      ) : showSkeleton ? (
        <TableSkeleton cols={5} rows={6} />
      ) : isLoading ? null : (
        <DataTable columns={cols} rows={rows} empty="No discrepancies — every payment reconciles against the gateway." />
      )}

      <FeatureNote>Run reconciliation pulls the latest gateway payments & refunds and compares them to local records. Discrepancies (missing captures, amount/currency mismatches, duplicates, orphans) are recorded here for review.</FeatureNote>
    </div>
  );
}
