"use client";

import { useState } from "react";
import { Banknote, FileCheck2, Clock, Receipt, AlertTriangle, FileCheck, Sparkles, X, Loader2, AlertCircle, Trash2, RotateCcw } from "lucide-react";
import { PageHeader, Badge, DataTable, StatTile, FeatureNote, GradientButton, Card, type Column } from "@/components/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TableSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuth } from "@/components/auth-context";
import { useAuthStore } from "@/stores/auth.store";
import { useEvents } from "@/hooks/use-events";
import { useSettlements, useGenerateSettlements, useUpdateSettlementStatus, useDeleteSettlement } from "@/hooks/use-settlements";
import { usePlatformSettlements } from "@/hooks/use-platform";
import type { BackendSettlement } from "@/lib/api/settlements.service";
import type { PlatformSettlement } from "@/lib/api/platform.service";
import { AlertCircle as AlertCircleIcon } from "lucide-react";
import { friendlyMessage } from "@/lib/api";
import { inr } from "@/lib/mock";
import type { SettlementStatus } from "@/lib/types";

const tone: Record<SettlementStatus, "amber" | "blue" | "green" | "red"> = {
  pending: "amber",
  "cheque-issued": "blue",
  cleared: "green",
  "on-hold": "red",
};
const label: Record<SettlementStatus, string> = {
  pending: "Pending",
  "cheque-issued": "Cheque issued",
  cleared: "Cleared",
  "on-hold": "On hold",
};

// Backend money is paise; the table formats rupees.
const rupees = (paise: number) => (paise ?? 0) / 100;

type ConfirmAction = "issue" | "clear" | "hold" | "release";

export default function SettlementsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "superadmin";
  const slug = useAuthStore((s) => s.workspace?.slug ?? null);
  const { data: rows, isLoading, isError, error } = useSettlements({ enabled: !isAdmin });
  const showSkeleton = useDelayedLoading(isLoading);
  const statusM = useUpdateSettlementStatus();
  const delM = useDeleteSettlement();

  const [confirm, setConfirm] = useState<{ s: BackendSettlement; action: ConfirmAction } | null>(null);
  const [genOpen, setGenOpen] = useState(false);

  // Superadmin → cross-tenant, read-only settlements across every organizer.
  if (isAdmin) return <AdminSettlements />;

  // Organizer without a workspace (shouldn't normally happen).
  if (!slug) {
    return (
      <div>
        <PageHeader title="Settlements" icon={<Banknote size={20} />} subtitle="Net proceeds settled to organizers by cheque." />
        <Card className="text-sm text-text-secondary">Settlements are scoped to an organizer workspace. Sign in as an organizer to view them.</Card>
      </div>
    );
  }

  const list = rows ?? [];
  const totalPayable = list.filter((s) => s.status !== "cleared").reduce((sum, x) => sum + rupees(x.netPayable), 0);
  const cleared = list.filter((s) => s.status === "cleared").reduce((sum, x) => sum + rupees(x.netPayable), 0);
  const chequesIssued = list.filter((s) => s.status === "cheque-issued").length;
  const onHold = list.filter((s) => s.status === "on-hold").length;

  const applyConfirm = () => {
    if (!confirm) return;
    const { s, action } = confirm;
    const next: Record<ConfirmAction, SettlementStatus> = { issue: "cheque-issued", clear: "cleared", hold: "on-hold", release: "pending" };
    statusM.mutate({ id: s.id, status: next[action] });
    setConfirm(null);
  };

  const cols: Column<BackendSettlement>[] = [
    { key: "event", header: "Event", render: (s) => <span className="font-medium text-text-primary">{s.eventTitle ?? "—"}</span> },
    { key: "type", header: "Type", render: (s) => <Badge tone={s.type === "advance" ? "purple" : "blue"}>{s.type === "advance" ? "Advance · pre-event" : "Final · post-event"}</Badge> },
    { key: "gross", header: "Gross sales", render: (s) => inr(rupees(s.grossSales)) },
    { key: "fee", header: "Fee (6%)", render: (s) => <span className="text-text-muted">−{inr(rupees(s.platformFee))}</span> },
    { key: "refunds", header: "Refunds", render: (s) => <span className="text-text-muted">−{inr(rupees(s.refunds))}</span> },
    { key: "net", header: "Net payable", render: (s) => <span className="font-medium text-text-primary">{inr(rupees(s.netPayable))}</span> },
    { key: "cheque", header: "Cheque", render: (s) => (s.chequeNo ? <span className="font-mono text-xs text-text-secondary">{s.chequeNo}</span> : <span className="text-text-muted">—</span>) },
    { key: "date", header: "Date", render: (s) => <span className="text-xs">{s.scheduledDate ?? "—"}</span> },
    { key: "status", header: "Status", render: (s) => <Badge tone={tone[s.status]}>{label[s.status]}</Badge> },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (s) => (
        <div className="flex justify-end gap-2">
          {s.status === "pending" && (
            <>
              <button onClick={() => setConfirm({ s, action: "issue" })} className="shimmer rounded-lg px-3 py-1.5 text-xs font-semibold text-text-primary">Issue cheque</button>
              <button onClick={() => setConfirm({ s, action: "hold" })} className="rounded-lg border border-danger/40 px-2 py-1.5 text-xs text-danger hover:bg-danger/10">Hold</button>
            </>
          )}
          {s.status === "cheque-issued" && (
            <button onClick={() => setConfirm({ s, action: "clear" })} className="shimmer rounded-lg px-3 py-1.5 text-xs font-semibold text-text-primary">Mark cleared</button>
          )}
          {s.status === "on-hold" && (
            <button onClick={() => setConfirm({ s, action: "release" })} className="rounded-lg border border-bright-stroke px-2.5 py-1.5 text-xs text-text-secondary hover:text-text-primary"><RotateCcw size={12} className="inline" /> Release</button>
          )}
          <button onClick={() => delM.mutate(s.id)} className="rounded-lg border border-stroke px-2 py-1.5 text-xs text-text-muted hover:text-danger" title="Delete"><Trash2 size={12} /></button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Settlements"
        icon={<Banknote size={20} />}
        subtitle="Revelis collects your ticket sales and handles all payments & refunds. Net proceeds are paid out by cheque — an advance before the event, and the balance once it finishes."
        action={<GradientButton onClick={() => setGenOpen(true)}><Sparkles size={15} /> Generate settlements</GradientButton>}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Total payable" value={inr(totalPayable)} icon={<Receipt size={18} />} accent="pink" />
        <StatTile label="Cheques issued" value={String(chequesIssued)} icon={<FileCheck2 size={18} />} accent="blue" />
        <StatTile label="Cleared" value={inr(cleared)} accent="green" />
        <StatTile label="On hold" value={String(onHold)} icon={<Clock size={18} />} accent="red" />
      </div>

      {isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>
      ) : showSkeleton ? (
        <TableSkeleton cols={9} rows={6} />
      ) : isLoading ? null : (
        <DataTable columns={cols} rows={list} empty="No settlements yet — use “Generate settlements” to create them from an event’s sales." />
      )}

      <FeatureNote>
        Net payable = ticket sales − 6% platform fee − refunds. Generate creates an advance (before the event) and a final (after it ends); cheques are handed over in person and marked cleared once they settle.
      </FeatureNote>

      {confirm && (
        <ConfirmDialog
          settlement={confirm.s}
          action={confirm.action}
          busy={statusM.isPending}
          onCancel={() => setConfirm(null)}
          onConfirm={applyConfirm}
        />
      )}

      {genOpen && <GenerateModal onClose={() => setGenOpen(false)} />}
    </div>
  );
}

/** Superadmin view — every settlement across the platform (read-only). */
function AdminSettlements() {
  const { data, isLoading, isError, error } = usePlatformSettlements();
  const showSkeleton = useDelayedLoading(isLoading);
  const list = data ?? [];

  const totalPayable = list.filter((s) => s.status !== "cleared").reduce((sum, x) => sum + rupees(x.netPayable), 0);
  const cleared = list.filter((s) => s.status === "cleared").reduce((sum, x) => sum + rupees(x.netPayable), 0);
  const chequesIssued = list.filter((s) => s.status === "cheque-issued").length;
  const onHold = list.filter((s) => s.status === "on-hold").length;

  const cols: Column<PlatformSettlement>[] = [
    { key: "organizer", header: "Organizer", render: (s) => <span className="font-medium text-text-primary">{s.organizerName ?? "—"}</span> },
    { key: "event", header: "Event", render: (s) => <span className="text-text-secondary">{s.eventTitle ?? "—"}</span> },
    { key: "type", header: "Type", render: (s) => <Badge tone={s.type === "advance" ? "purple" : "blue"}>{s.type === "advance" ? "Advance" : "Final"}</Badge> },
    { key: "gross", header: "Gross", render: (s) => inr(rupees(s.grossSales)) },
    { key: "fee", header: "Fee", render: (s) => <span className="text-text-muted">−{inr(rupees(s.platformFee))}</span> },
    { key: "net", header: "Net payable", render: (s) => <span className="font-medium text-text-primary">{inr(rupees(s.netPayable))}</span> },
    { key: "cheque", header: "Cheque", render: (s) => (s.chequeNo ? <span className="font-mono text-xs text-text-secondary">{s.chequeNo}</span> : <span className="text-text-muted">—</span>) },
    { key: "date", header: "Date", render: (s) => <span className="text-xs">{s.scheduledDate ?? "—"}</span> },
    { key: "status", header: "Status", render: (s) => <Badge tone={tone[s.status]}>{label[s.status]}</Badge> },
  ];

  return (
    <div>
      <PageHeader
        title="Settlements"
        icon={<Banknote size={20} />}
        subtitle="Every cheque payout across all organizers on the platform. Organizers issue and clear their own cheques from their workspace."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Total payable" value={inr(totalPayable)} icon={<Receipt size={18} />} accent="pink" />
        <StatTile label="Cheques issued" value={String(chequesIssued)} icon={<FileCheck2 size={18} />} accent="blue" />
        <StatTile label="Cleared" value={inr(cleared)} accent="green" />
        <StatTile label="On hold" value={String(onHold)} icon={<Clock size={18} />} accent="red" />
      </div>

      {isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger"><AlertCircleIcon size={16} /> {friendlyMessage(error)}</Card>
      ) : showSkeleton ? (
        <TableSkeleton cols={9} rows={6} />
      ) : isLoading ? null : (
        <DataTable columns={cols} rows={list} empty="No settlements have been generated on the platform yet." />
      )}

      <FeatureNote>
        This is a read-only, cross-tenant view. Net payable = ticket sales − 6% platform fee − refunds. Each organizer manages issuing and clearing their own cheques from their workspace.
      </FeatureNote>
    </div>
  );
}

function ConfirmDialog({
  settlement: s,
  action,
  busy,
  onCancel,
  onConfirm,
}: {
  settlement: BackendSettlement;
  action: ConfirmAction;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const isHold = action === "hold";
  const title = isHold ? "Put settlement on hold?" : action === "issue" ? "Issue cheque?" : action === "clear" ? "Mark cheque cleared?" : "Release settlement?";
  const body =
    action === "hold"
      ? `This settlement for "${s.eventTitle}" won't be paid out until you release it.`
      : action === "issue"
        ? `Confirm issuing a cheque of ${inr(rupees(s.netPayable))} for "${s.eventTitle}".`
        : action === "clear"
          ? `Confirm that cheque ${s.chequeNo ?? ""} of ${inr(rupees(s.netPayable))} has cleared the bank.`
          : `Release this settlement back to pending so it can be paid out.`;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-sm rounded-[24px] border border-stroke bg-app-card p-6 shadow-2xl shadow-black/50">
        <div className={`mb-4 grid h-11 w-11 place-items-center rounded-2xl ${isHold ? "bg-danger/10 text-danger" : "bg-neon-pink/10 text-neon-pink"}`}>
          {isHold ? <AlertTriangle size={20} /> : <FileCheck size={20} />}
        </div>
        <h3 className="text-base font-semibold text-text-primary">{title}</h3>
        <p className="mt-1.5 text-sm text-text-secondary">{body}</p>
        <div className="mt-3 rounded-xl border border-stroke bg-app-elevated px-3 py-2 text-xs text-text-secondary">
          <div className="flex justify-between"><span>Event</span><span className="text-text-primary">{s.eventTitle}</span></div>
          <div className="mt-1 flex justify-between"><span>Amount</span><span className="text-text-primary">{inr(rupees(s.netPayable))}</span></div>
          <div className="mt-1 flex justify-between"><span>Type</span><span className="text-text-primary">{s.type === "advance" ? "Advance" : "Final"}</span></div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onCancel} className="rounded-full border border-bright-stroke bg-app-elevated px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary">Cancel</button>
          {isHold ? (
            <button onClick={onConfirm} disabled={busy} className="rounded-full bg-danger px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">Hold settlement</button>
          ) : (
            <button onClick={onConfirm} disabled={busy} className="shimmer rounded-full px-4 py-2 text-sm font-semibold text-text-primary disabled:opacity-60">{busy ? "Working…" : "Confirm"}</button>
          )}
        </div>
      </div>
    </div>
  );
}

function GenerateModal({ onClose }: { onClose: () => void }) {
  const { data: events } = useEvents();
  const gen = useGenerateSettlements();
  const [eventId, setEventId] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    if (!eventId) return setError("Pick an event.");
    setError("");
    gen.mutate(eventId, { onSuccess: onClose, onError: (e) => setError(friendlyMessage(e)) });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-text-primary">Generate settlements</h2>
            <button onClick={onClose} aria-label="Close" className="text-text-muted hover:text-text-primary"><X size={18} /></button>
          </div>
          <p className="mb-3 text-sm text-text-secondary">Creates an advance + final settlement for the event, computed from its ticket sales (gross − 6% fee − refunds).</p>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Event</label>
          <Select value={eventId} onValueChange={(v) => { setEventId(v); setError(""); }}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Select an event" /></SelectTrigger>
            <SelectContent>
              {(events ?? []).map((e) => <SelectItem key={e.id} value={e.id}>{e.title}</SelectItem>)}
            </SelectContent>
          </Select>
          {error && <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger"><AlertCircle size={14} /> {error}</div>}
          <div className="mt-6 flex justify-end gap-3">
            <GradientButton outline onClick={onClose}>Cancel</GradientButton>
            <GradientButton onClick={submit} disabled={gen.isPending}>{gen.isPending ? <><Loader2 size={15} className="animate-spin" /> Generating…</> : <><Sparkles size={15} /> Generate</>}</GradientButton>
          </div>
        </Card>
      </div>
    </div>
  );
}
