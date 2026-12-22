"use client";

import {
  CreditCard,
  ShieldCheck,
  IndianRupee,
  Undo2,
  Receipt,
  AlertTriangle,
  Scale,
  Radio,
  AlertCircle,
  Webhook,
} from "lucide-react";
import { Card, PageHeader, Badge, StatTile, DataTable, FeatureNote, type Column } from "@/components/ui";
import { StatTilesSkeleton, TableSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuth } from "@/components/auth-context";
import { usePlatformPayments } from "@/hooks/use-platform";
import { friendlyMessage, type PlatformPaymentTransaction, type PlatformPaymentRefund } from "@/lib/api";
import { inr, compactInr } from "@/lib/mock";

const fmtDateTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
};

// Razorpay-ish status → badge tone.
const statusTone = (s: string): "green" | "amber" | "red" | "blue" | "purple" | "neutral" => {
  const v = s.toLowerCase();
  if (["captured", "processed", "cleared", "paid", "completed"].includes(v)) return "green";
  if (["pending", "created", "authorized", "queued", "initiated"].includes(v)) return "amber";
  if (["failed", "cancelled", "expired"].includes(v)) return "red";
  if (["refunded", "partially_refunded"].includes(v)) return "purple";
  return "neutral";
};

export default function PaymentsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "superadmin";
  const { data, isLoading, isError, error } = usePlatformPayments({ enabled: isAdmin });
  const showSkeleton = useDelayedLoading(isLoading);

  if (!isAdmin) {
    return (
      <div>
        <PageHeader title="Payments" icon={<CreditCard size={20} />} subtitle="Platform-wide payments." />
        <Card className="text-sm text-text-secondary">
          The platform payments overview is available to platform admins. Organizers manage their own refunds, wallet and
          reconciliation from their workspace.
        </Card>
      </div>
    );
  }

  const g = data?.gateway;
  const s = data?.summary;

  const txCols: Column<PlatformPaymentTransaction>[] = [
    { key: "razorpayPaymentId", header: "Razorpay Payment", render: (t) => <span className="font-mono text-xs text-text-secondary">{t.razorpayPaymentId}</span> },
    { key: "organizer", header: "Organizer", render: (t) => <span className="text-text-primary">{t.organizerName ?? "—"}</span> },
    { key: "event", header: "Event", render: (t) => <span className="text-text-secondary">{t.eventTitle ?? "—"}</span> },
    { key: "amount", header: "Amount", render: (t) => <span className="font-medium text-text-primary">{inr(t.amount)}</span> },
    { key: "status", header: "Status", render: (t) => <Badge tone={statusTone(t.status)}>{t.status}</Badge> },
    { key: "date", header: "Date", render: (t) => <span className="text-xs">{fmtDateTime(t.createdAt)}</span> },
  ];

  const refundCols: Column<PlatformPaymentRefund>[] = [
    { key: "razorpayRefundId", header: "Razorpay Refund", render: (r) => <span className="font-mono text-xs text-text-secondary">{r.razorpayRefundId}</span> },
    { key: "organizer", header: "Organizer", render: (r) => <span className="text-text-primary">{r.organizerName ?? "—"}</span> },
    { key: "amount", header: "Amount", render: (r) => <span className="font-medium text-text-primary">{inr(r.amount)}</span> },
    { key: "reason", header: "Reason", render: (r) => <span className="text-text-secondary">{r.reason ?? "—"}</span> },
    { key: "status", header: "Status", render: (r) => <Badge tone={statusTone(r.approvalStatus === "pending" ? "pending" : r.status)}>{r.approvalStatus === "pending" ? "Pending approval" : r.status}</Badge> },
    { key: "date", header: "Date", render: (r) => <span className="text-xs">{fmtDateTime(r.createdAt)}</span> },
  ];

  return (
    <div>
      <PageHeader
        title="Payments"
        icon={<CreditCard size={20} />}
        subtitle="All money across the platform — collected, refunded and settled — powered by Razorpay."
        action={<Badge tone="green"><Radio size={12} className="animate-pulse" /> Live</Badge>}
      />

      {isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>
      ) : showSkeleton ? (
        <>
          <div className="mb-6 h-24 rounded-[20px] border border-stroke bg-app-card/60" />
          <StatTilesSkeleton className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <TableSkeleton cols={6} rows={6} />
        </>
      ) : isLoading || !data ? null : (
        <>
          {/* Razorpay connection status */}
          <Card className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className={`grid h-11 w-11 place-items-center rounded-2xl ${g?.connected ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                  <ShieldCheck size={22} />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-text-primary">Razorpay</span>
                    <Badge tone={g?.connected ? "green" : "red"}>{g?.connected ? "Connected" : "Not connected"}</Badge>
                    <Badge tone={g?.mode === "production" ? "purple" : "amber"}>{g?.mode === "production" ? "Live mode" : "Test mode"}</Badge>
                  </div>
                  <div className="mt-1 font-mono text-xs text-text-muted">{g?.keyId ?? "—"}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <Webhook size={14} />
                <span>
                  {g?.webhooks.total ?? 0} webhooks
                  {g?.webhooks.failed ? <span className="text-danger"> · {g.webhooks.failed} failed</span> : null}
                  {g?.webhooks.lastReceivedAt ? <span> · last {fmtDateTime(g.webhooks.lastReceivedAt)}</span> : null}
                </span>
              </div>
            </div>
          </Card>

          {/* Money KPIs */}
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Collected (captured)" value={compactInr(s!.collected)} icon={<IndianRupee size={18} />} accent="green" />
            <StatTile label="Net revenue" value={compactInr(s!.net)} accent="pink" />
            <StatTile label="Refunded" value={compactInr(s!.refunded)} icon={<Undo2 size={18} />} accent="purple" />
            <StatTile label="Gross order value" value={compactInr(s!.gross)} icon={<Receipt size={18} />} accent="blue" />
          </div>

          {/* Operational KPIs */}
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Payment orders" value={String(s!.orderCount)} accent="blue" />
            <StatTile label="Transactions" value={String(s!.transactionCount)} accent="cyan" />
            <StatTile label="Refunds (pending)" value={`${s!.refundCount} (${s!.refundsPending})`} accent={s!.refundsPending ? "amber" : "green"} />
            <StatTile label="Disputes (open)" value={`${s!.disputesTotal} (${s!.disputesOpen})`} icon={<AlertTriangle size={18} />} accent={s!.disputesOpen ? "red" : "green"} />
          </div>

          {/* Order status breakdown */}
          {data.statusBreakdown.length > 0 && (
            <Card className="mb-6">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-text-muted"><Scale size={15} /> Payment orders by status</h2>
              <div className="flex flex-wrap gap-2">
                {data.statusBreakdown.map((b) => (
                  <div key={b.status} className="flex items-center gap-2 rounded-full border border-stroke bg-app-elevated px-3 py-1.5 text-xs">
                    <Badge tone={statusTone(b.status)}>{b.status}</Badge>
                    <span className="text-text-primary">{b.count}</span>
                    <span className="text-text-muted">· {inr(b.amount)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Recent transactions */}
          <div className="mb-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Recent transactions</h2>
            <DataTable columns={txCols} rows={data.recentTransactions} empty="No payment transactions yet." />
          </div>

          {/* Recent refunds */}
          <div>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Recent refunds</h2>
            <DataTable columns={refundCols} rows={data.recentRefunds} empty="No refunds yet." />
          </div>

          <FeatureNote>
            Figures are aggregated across every organizer from the Razorpay-backed payment ledger (orders, transactions and
            refunds). Amounts are in ₹. Organizers action their own refunds; this is the platform-wide view.
          </FeatureNote>
        </>
      )}
    </div>
  );
}
