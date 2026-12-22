"use client";

import { useState } from "react";
import { resolveMediaUrl } from "@/lib/media";
import {
  ClipboardCheck,
  Check,
  X,
  CalendarDays,
  MapPin,
  Building2,
  Users,
  Ticket,
  ImageOff,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Card, PageHeader, Badge, StatTile, FeatureNote, GradientButton } from "@/components/ui";
import { useEventsForReview, useApproveEvent, useRejectEvent } from "@/hooks/use-approvals";
import { ListCardsSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { friendlyMessage, type ApiError } from "@/lib/api";
import type { ReviewEvent } from "@/lib/api/approvals.service";
import { inr, num } from "@/lib/mock";

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
};

export default function ApprovalsPage() {
  const { data: pending, isLoading, isError, error } = useEventsForReview();
  const showSkeleton = useDelayedLoading(isLoading);
  const approveM = useApproveEvent();
  const rejectM = useRejectEvent();
  const [rejecting, setRejecting] = useState<ReviewEvent | null>(null);
  const [session, setSession] = useState({ approved: 0, rejected: 0 });

  const forbidden = isError && (error as ApiError)?.status === 403;

  const onApprove = (e: ReviewEvent) =>
    approveM.mutate(e.id, { onSuccess: () => setSession((s) => ({ ...s, approved: s.approved + 1 })) });
  const onReject = (e: ReviewEvent, reason: string) =>
    rejectM.mutate({ id: e.id, reason }, { onSuccess: () => { setSession((s) => ({ ...s, rejected: s.rejected + 1 })); setRejecting(null); } });

  const list = pending ?? [];

  return (
    <div>
      <PageHeader
        title="Event Approvals"
        icon={<ClipboardCheck size={20} />}
        subtitle="Organizers across the platform submit events for review here. Approve to take them live, or reject with a reason."
      />

      <div className="mb-6 grid grid-cols-3 gap-3">
        <StatTile label="Pending review" value={String(list.length)} accent={list.length ? "amber" : "green"} />
        <StatTile label="Approved (session)" value={String(session.approved)} accent="green" />
        <StatTile label="Rejected (session)" value={String(session.rejected)} accent="red" />
      </div>

      {forbidden ? (
        <Card className="flex items-center gap-2 text-sm text-text-secondary"><AlertCircle size={16} /> Event approvals are available to platform admins only.</Card>
      ) : isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>
      ) : showSkeleton ? (
        <ListCardsSkeleton count={3} />
      ) : isLoading ? null : (
        <div className="space-y-3">
          {list.map((e) => (
            <EventReviewCard
              key={e.id}
              e={e}
              busy={approveM.isPending || rejectM.isPending}
              onApprove={() => onApprove(e)}
              onReject={() => setRejecting(e)}
            />
          ))}
          {list.length === 0 && (
            <Card className="text-center text-sm text-text-muted">No events waiting for review. 🎉</Card>
          )}
        </div>
      )}

      <FeatureNote>
        Approved events go live and start selling immediately. Rejections set the event to cancelled and store your reason for the organizer.
      </FeatureNote>

      {rejecting && (
        <RejectModal
          event={rejecting}
          busy={rejectM.isPending}
          error={rejectM.isError ? friendlyMessage(rejectM.error) : ""}
          onClose={() => setRejecting(null)}
          onConfirm={(reason) => onReject(rejecting, reason)}
        />
      )}
    </div>
  );
}

function EventReviewCard({
  e,
  busy,
  onApprove,
  onReject,
}: {
  e: ReviewEvent;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const img = e.bannerUrl ?? e.thumbnailUrl;
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-app-elevated">
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolveMediaUrl(img)} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImageOff size={22} className="text-text-muted" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-text-primary">{e.title}</span>
              <Badge tone="amber">Pending review</Badge>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
              <span className="flex items-center gap-1"><Building2 size={11} /> {e.tenantName ?? "Unknown organizer"}</span>
              {(e.venueName || e.venueCity) && (
                <span className="flex items-center gap-1"><MapPin size={11} /> {[e.venueName, e.venueCity].filter(Boolean).join(", ")}</span>
              )}
              <span className="flex items-center gap-1"><CalendarDays size={11} /> {fmtDate(e.startDateTime)} → {fmtDate(e.endDateTime)}</span>
              {e.maxCapacity ? <span className="flex items-center gap-1"><Users size={11} /> {num(e.maxCapacity)} cap</span> : null}
            </div>
            {e.tiers.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {e.tiers.map((t, i) => (
                  <span key={i} className="flex items-center gap-1 rounded-full border border-stroke bg-app-elevated px-2 py-0.5 text-[11px] text-text-secondary">
                    <Ticket size={10} className="text-neon-pink" />
                    {t.name} <span className="text-text-primary">{inr(t.price)}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={onReject}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-danger/40 px-3 py-2 text-xs font-semibold text-danger transition hover:bg-danger/10 disabled:opacity-50"
          >
            <X size={14} /> Reject
          </button>
          <GradientButton onClick={onApprove} disabled={busy} className="px-3 py-2 text-xs">
            <Check size={14} /> Approve
          </GradientButton>
        </div>
      </div>
    </Card>
  );
}

function RejectModal({
  event,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  event: ReviewEvent;
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const presets = [
    "Incomplete venue / safety details",
    "Pricing needs revision",
    "KYC verification pending",
    "Poster / media not provided",
  ];

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(ev) => ev.stopPropagation()}>
        <Card>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Reject event</h2>
              <p className="mt-0.5 text-xs text-text-muted">
                <span className="font-medium text-text-secondary">{event.title}</span> — the reason is stored for the organizer.
              </p>
            </div>
            <button onClick={onClose} aria-label="Close" className="text-text-muted hover:text-text-primary"><X size={18} /></button>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button key={p} onClick={() => setReason(p)} className="rounded-full border border-stroke bg-app-elevated px-2.5 py-1 text-[11px] text-text-secondary transition hover:border-neon-pink/40 hover:text-text-primary">{p}</button>
            ))}
          </div>

          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Reason for rejection</label>
          <textarea
            className="h-24 w-full resize-none rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Tell the organizer what to fix before resubmitting…"
          />

          {error && <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger"><AlertCircle size={14} /> {error}</div>}

          <div className="mt-5 flex justify-end gap-3">
            <GradientButton outline onClick={onClose}>Cancel</GradientButton>
            <button
              onClick={() => reason.trim() && onConfirm(reason.trim())}
              disabled={busy || !reason.trim()}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${reason.trim() && !busy ? "bg-danger/90 text-white hover:bg-danger" : "pointer-events-none bg-danger/30 text-white/60"}`}
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <X size={15} />} Reject event
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
