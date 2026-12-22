"use client";

import { useState } from "react";
import {
  UserCheck,
  Check,
  X,
  Building2,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Card, PageHeader, Badge, FeatureNote, GradientButton } from "@/components/ui";
import {
  useOrganizerApplications,
  useApproveApplication,
  useRejectApplication,
} from "@/hooks/use-platform";
import { ListCardsSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { friendlyMessage, type ApiError, type OrganizerApplication, type ApplicationStatus } from "@/lib/api";

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
};

const TABS: { key: ApplicationStatus; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const statusTone = { pending: "amber", approved: "green", rejected: "red" } as const;
const statusLabel = { pending: "Pending", approved: "Approved", rejected: "Rejected" } as const;

export default function OrganizerApplicationsPage() {
  const [filter, setFilter] = useState<ApplicationStatus>("pending");
  const { data, isLoading, isError, error } = useOrganizerApplications(filter);
  const showSkeleton = useDelayedLoading(isLoading);
  const approveM = useApproveApplication();
  const rejectM = useRejectApplication();
  const [rejecting, setRejecting] = useState<OrganizerApplication | null>(null);

  const forbidden = isError && (error as ApiError)?.status === 403;
  const list = data ?? [];

  const onApprove = (a: OrganizerApplication) => approveM.mutate(a.id);
  const onReject = (a: OrganizerApplication, reason: string) =>
    rejectM.mutate({ id: a.id, reason }, { onSuccess: () => setRejecting(null) });

  return (
    <div>
      <PageHeader
        title="Organizer Applications"
        icon={<UserCheck size={20} />}
        subtitle="Review and approve organizers who applied to host on Revelis. Approving unlocks their dashboard immediately."
      />

      {/* Filter tabs */}
      <div className="mb-6 inline-flex rounded-full border border-stroke bg-app-elevated p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === t.key ? "bg-neon-pink/15 text-neon-pink" : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {forbidden ? (
        <Card className="flex items-center gap-2 text-sm text-text-secondary">
          <AlertCircle size={16} /> Organizer applications are available to platform admins only.
        </Card>
      ) : isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger">
          <AlertCircle size={16} /> {friendlyMessage(error)}
        </Card>
      ) : showSkeleton ? (
        <ListCardsSkeleton count={3} />
      ) : isLoading ? null : (
        <div className="space-y-3">
          {list.map((a) => (
            <ApplicationCard
              key={a.id}
              a={a}
              busy={approveM.isPending || rejectM.isPending}
              onApprove={() => onApprove(a)}
              onReject={() => setRejecting(a)}
            />
          ))}
          {list.length === 0 && (
            <Card className="text-center text-sm text-text-muted">
              No {statusLabel[filter].toLowerCase()} applications.
            </Card>
          )}
        </div>
      )}

      <FeatureNote>
        Approving an organizer unlocks their dashboard right away and lets them set up their profile. Rejecting stores your
        reason and shows it on their account.
      </FeatureNote>

      {rejecting && (
        <RejectModal
          application={rejecting}
          busy={rejectM.isPending}
          error={rejectM.isError ? friendlyMessage(rejectM.error) : ""}
          onClose={() => setRejecting(null)}
          onConfirm={(reason) => onReject(rejecting, reason)}
        />
      )}
    </div>
  );
}

function ApplicationCard({
  a,
  busy,
  onApprove,
  onReject,
}: {
  a: OrganizerApplication;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-app-elevated text-neon-pink">
            <Building2 size={22} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-text-primary">{a.organizationName}</span>
              <Badge tone={statusTone[a.status]}>{statusLabel[a.status]}</Badge>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
              <span className="flex items-center gap-1"><UserCheck size={11} /> {a.ownerName}</span>
              {a.email && <span className="flex items-center gap-1"><Mail size={11} /> {a.email}</span>}
              {a.phone && <span className="flex items-center gap-1"><Phone size={11} /> {a.phone}</span>}
              {a.city && <span className="flex items-center gap-1"><MapPin size={11} /> {a.city}</span>}
              <span className="flex items-center gap-1"><CalendarDays size={11} /> Applied {fmtDate(a.createdAt)}</span>
            </div>
            {a.status === "rejected" && a.rejectionReason && (
              <div className="mt-2.5 rounded-lg border border-danger/25 bg-danger/[0.06] px-3 py-1.5 text-xs text-text-secondary">
                <span className="font-medium text-danger">Reason:</span> {a.rejectionReason}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {a.status !== "rejected" && (
            <button
              onClick={onReject}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-danger/40 px-3 py-2 text-xs font-semibold text-danger transition hover:bg-danger/10 disabled:opacity-50"
            >
              <X size={14} /> Reject
            </button>
          )}
          {a.status !== "approved" && (
            <GradientButton onClick={onApprove} disabled={busy} className="px-3 py-2 text-xs">
              <Check size={14} /> Approve
            </GradientButton>
          )}
        </div>
      </div>
    </Card>
  );
}

function RejectModal({
  application,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  application: OrganizerApplication;
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const presets = [
    "Incomplete organization details",
    "Unable to verify identity / KYC",
    "Does not meet platform guidelines",
    "Duplicate or suspicious account",
  ];

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(ev) => ev.stopPropagation()}>
        <Card>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Reject application</h2>
              <p className="mt-0.5 text-xs text-text-muted">
                <span className="font-medium text-text-secondary">{application.organizationName}</span> — the reason is
                shown to the organizer.
              </p>
            </div>
            <button onClick={onClose} aria-label="Close" className="text-text-muted hover:text-text-primary">
              <X size={18} />
            </button>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p}
                onClick={() => setReason(p)}
                className="rounded-full border border-stroke bg-app-elevated px-2.5 py-1 text-[11px] text-text-secondary transition hover:border-neon-pink/40 hover:text-text-primary"
              >
                {p}
              </button>
            ))}
          </div>

          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Reason for rejection</label>
          <textarea
            className="h-24 w-full resize-none rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Let the organizer know why, and what they can do next…"
          />

          {error && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
              <AlertCircle size={14} /> {error}
            </div>
          )}

          <div className="mt-5 flex justify-end gap-3">
            <GradientButton outline onClick={onClose}>
              Cancel
            </GradientButton>
            <button
              onClick={() => reason.trim() && onConfirm(reason.trim())}
              disabled={busy || !reason.trim()}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
                reason.trim() && !busy ? "bg-danger/90 text-white hover:bg-danger" : "pointer-events-none bg-danger/30 text-white/60"
              }`}
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <X size={15} />} Reject application
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
