"use client";

import { useMemo, useState } from "react";
import { Undo2, AlertCircle, CheckCircle2, XCircle, Clock } from "lucide-react";
import { PageHeader, Badge, DataTable, StatTile, FeatureNote, Card, type Column } from "@/components/ui";
import { TableSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuthStore } from "@/stores/auth.store";
import { useRefunds, useApproveRefund, useRejectRefund } from "@/hooks/use-refunds";
import type { BackendRefund } from "@/lib/api/refunds.service";
import { friendlyMessage } from "@/lib/api";
import { inr } from "@/lib/mock";

const rupees = (s: string | null | undefined) => Number(s ?? 0);

const approvalTone: Record<string, "amber" | "green" | "red"> = {
  pending: "amber",
  approved: "green",
  rejected: "red",
};
const approvalLabel: Record<string, string> = {
  pending: "Awaiting approval",
  approved: "Approved",
  rejected: "Rejected",
};

// Gateway processing state (Razorpay refund lifecycle).
const gatewayTone = (status: string): "blue" | "green" | "red" | "amber" => {
  if (status === "processed") return "green";
  if (status === "failed") return "red";
  if (status === "created" || status === "pending") return "amber";
  return "blue";
};

export default function RefundsPage() {
  const slug = useAuthStore((s) => s.workspace?.slug ?? null);
  const { data, isLoading, isError, error } = useRefunds();
  const showSkeleton = useDelayedLoading(isLoading);
  const approveM = useApproveRefund();
  const rejectM = useRejectRefund();

  const [reject, setReject] = useState<BackendRefund | null>(null);
  const [approve, setApprove] = useState<BackendRefund | null>(null);
  const [actionError, setActionError] = useState("");

  const rows = useMemo(() => data ?? [], [data]);

  // Organizer-scoped — superadmin has no workspace.
  if (!slug) {
    return (
      <div>
        <PageHeader title="Refunds" icon={<Undo2 size={20} />} subtitle="Approve or reject customer refund requests for your events." />
        <Card className="text-sm text-text-secondary">Refunds are scoped to an organizer workspace. Sign in as an organizer to manage them.</Card>
      </div>
    );
  }

  const pending = rows.filter((r) => r.approvalStatus === "pending");
  const approved = rows.filter((r) => r.approvalStatus === "approved");
  const rejected = rows.filter((r) => r.approvalStatus === "rejected");
  const approvedTotal = approved.reduce((sum, r) => sum + rupees(r.amount), 0);

  const runApprove = (r: BackendRefund) => {
    setActionError("");
    approveM.mutate(r.id, { onSuccess: () => setApprove(null), onError: (e) => setActionError(friendlyMessage(e)) });
  };
  const runReject = (r: BackendRefund, reason: string) => {
    setActionError("");
    rejectM.mutate(
      { id: r.id, rejectionReason: reason.trim() || undefined },
      { onSuccess: () => setReject(null), onError: (e) => setActionError(friendlyMessage(e)) },
    );
  };

  const cols: Column<BackendRefund>[] = [
    {
      key: "req",
      header: "Request",
      render: (r) => (
        <div>
          <div className="font-medium text-text-primary">{r.purchaserName ?? "—"}</div>
          <div className="text-xs text-text-muted">{r.eventTitle ?? "—"} · {r.orderNumber}</div>
        </div>
      ),
    },
    { key: "amount", header: "Amount", render: (r) => <span className="text-text-primary">{inr(rupees(r.amount))}</span> },
    { key: "reason", header: "Reason", render: (r) => <span className="text-xs text-text-secondary">{r.reason || "—"}</span> },
    { key: "gateway", header: "Gateway", render: (r) => <Badge tone={gatewayTone(r.status)}>{r.status}</Badge> },
    { key: "approval", header: "Approval", render: (r) => <Badge tone={approvalTone[r.approvalStatus] ?? "blue"}>{approvalLabel[r.approvalStatus] ?? r.approvalStatus}</Badge> },
    {
      key: "action",
      header: "",
      className: "text-right",
      render: (r) =>
        r.approvalStatus === "pending" ? (
          <div className="flex justify-end gap-2">
            <button onClick={() => setApprove(r)} className="shimmer rounded-lg px-3 py-1.5 text-xs font-semibold text-text-primary">Approve</button>
            <button onClick={() => setReject(r)} className="rounded-lg border border-danger/40 px-2.5 py-1.5 text-xs text-danger hover:bg-danger/10">Reject</button>
          </div>
        ) : r.approvalStatus === "rejected" && r.rejectionReason ? (
          <span className="text-xs text-text-muted" title={r.rejectionReason}>{r.rejectionReason}</span>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader title="Refunds" icon={<Undo2 size={20} />} subtitle="Approve or reject customer refund requests. Approved refunds are pushed to the payment gateway automatically." />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Awaiting approval" value={String(pending.length)} icon={<Clock size={18} />} accent="amber" />
        <StatTile label="Approved" value={String(approved.length)} icon={<CheckCircle2 size={18} />} accent="green" />
        <StatTile label="Rejected" value={String(rejected.length)} icon={<XCircle size={18} />} accent="red" />
        <StatTile label="Refunded (approved)" value={inr(approvedTotal)} accent="pink" />
      </div>

      {isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>
      ) : showSkeleton ? (
        <TableSkeleton cols={6} rows={6} />
      ) : isLoading ? null : (
        <DataTable columns={cols} rows={rows} empty="No refund requests yet." />
      )}

      <FeatureNote>Approving a refund triggers the gateway refund and credits the customer. Rejected requests are recorded with a reason and routed to chargeback review if disputed.</FeatureNote>

      {approve && (
        <ConfirmDialog
          tone="approve"
          title="Approve refund?"
          body={`Approve a refund of ${inr(rupees(approve.amount))} to ${approve.purchaserName ?? "the customer"} for "${approve.eventTitle ?? approve.orderNumber}". This sends the refund to the gateway immediately.`}
          refund={approve}
          busy={approveM.isPending}
          error={actionError}
          onCancel={() => { setApprove(null); setActionError(""); }}
          onConfirm={() => runApprove(approve)}
        />
      )}

      {reject && (
        <ConfirmDialog
          tone="reject"
          title="Reject refund?"
          body={`Reject the refund request of ${inr(rupees(reject.amount))} from ${reject.purchaserName ?? "the customer"}. Add an optional reason for the record.`}
          refund={reject}
          busy={rejectM.isPending}
          error={actionError}
          withReason
          onCancel={() => { setReject(null); setActionError(""); }}
          onConfirm={(reason) => runReject(reject, reason)}
        />
      )}
    </div>
  );
}

function ConfirmDialog({
  tone,
  title,
  body,
  refund,
  busy,
  error,
  withReason,
  onCancel,
  onConfirm,
}: {
  tone: "approve" | "reject";
  title: string;
  body: string;
  refund: BackendRefund;
  busy: boolean;
  error?: string;
  withReason?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const isReject = tone === "reject";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-sm rounded-[24px] border border-stroke bg-app-card p-6 shadow-2xl shadow-black/50">
        <div className={`mb-4 grid h-11 w-11 place-items-center rounded-2xl ${isReject ? "bg-danger/10 text-danger" : "bg-success/10 text-success"}`}>
          {isReject ? <XCircle size={20} /> : <CheckCircle2 size={20} />}
        </div>
        <h3 className="text-base font-semibold text-text-primary">{title}</h3>
        <p className="mt-1.5 text-sm text-text-secondary">{body}</p>
        <div className="mt-3 rounded-xl border border-stroke bg-app-elevated px-3 py-2 text-xs text-text-secondary">
          <div className="flex justify-between"><span>Customer</span><span className="text-text-primary">{refund.purchaserName ?? "—"}</span></div>
          <div className="mt-1 flex justify-between"><span>Amount</span><span className="text-text-primary">{inr(Number(refund.amount))}</span></div>
          <div className="mt-1 flex justify-between"><span>Order</span><span className="text-text-primary">{refund.orderNumber}</span></div>
        </div>
        {withReason && (
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for rejection (optional)"
            className="mt-3 h-20 w-full resize-none rounded-xl border border-stroke bg-app-elevated px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none"
          />
        )}
        {error && <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger"><AlertCircle size={14} /> {error}</div>}
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onCancel} className="rounded-full border border-bright-stroke bg-app-elevated px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary">Cancel</button>
          {isReject ? (
            <button onClick={() => onConfirm(reason)} disabled={busy} className="rounded-full bg-danger px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">{busy ? "Rejecting…" : "Reject refund"}</button>
          ) : (
            <button onClick={() => onConfirm(reason)} disabled={busy} className="shimmer rounded-full px-4 py-2 text-sm font-semibold text-text-primary disabled:opacity-60">{busy ? "Approving…" : "Approve refund"}</button>
          )}
        </div>
      </div>
    </div>
  );
}
