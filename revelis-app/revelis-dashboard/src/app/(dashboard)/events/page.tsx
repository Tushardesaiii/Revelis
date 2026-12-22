"use client";

import { useMemo, useState } from "react";
import { resolveMediaUrl } from "@/lib/media";
import Link from "next/link";
import { CalendarDays, Sparkles, MapPin, Check, Clock, AlertCircle, ImageOff, Building2, Pencil } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { Card, PageHeader, Badge, GradientButton } from "@/components/ui";
import { EventCardsSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useEvents, usePublishEvent } from "@/hooks/use-events";
import { usePlatformEvents, useApprovePlatformEvent } from "@/hooks/use-platform";
import { friendlyMessage, type BackendEventStatus } from "@/lib/api";
import { num } from "@/lib/mock";

/** The subset of event fields the card needs — satisfied by both the tenant
 *  (BackendEvent) and platform (PlatformEvent) shapes. */
interface EventCardData {
  id: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  status: BackendEventStatus;
  startDateTime: string;
  endDateTime: string;
  maxCapacity: number | null;
  venueCity: string | null;
  bannerUrl: string | null;
  thumbnailUrl: string | null;
  tags: Array<{ id: string; name: string; slug: string }>;
  updatedAt: string;
  tenantName?: string | null;
}

const tone: Record<BackendEventStatus, "green" | "red" | "amber" | "neutral" | "blue"> = {
  draft: "amber",
  published: "green",
  cancelled: "red",
  completed: "blue",
  archived: "neutral",
};

const statusLabel = (s: BackendEventStatus) =>
  s === "draft" ? "pending review" : s === "published" ? "live" : s;

const filters: (BackendEventStatus | "all")[] = ["all", "published", "draft", "completed", "cancelled"];

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
};

export default function EventsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "superadmin";
  const [filter, setFilter] = useState<BackendEventStatus | "all">("all");

  // Organizer → their own events (tenant-scoped). Admin → every event across the
  // platform. Only the relevant query runs (the other is disabled by role).
  const orgQ = useEvents(undefined, { enabled: !isAdmin });
  const adminQ = usePlatformEvents(undefined, { enabled: isAdmin });
  const active = isAdmin ? adminQ : orgQ;
  const { isLoading, isError, error } = active;

  const showSkeleton = useDelayedLoading(isLoading);
  const publish = usePublishEvent();
  const approveAdmin = useApprovePlatformEvent();

  const rows = useMemo(
    () => ((active.data ?? []) as EventCardData[]).filter((e) => filter === "all" || e.status === filter),
    [active.data, filter],
  );

  const onApprove = (e: EventCardData) => {
    if (isAdmin) approveAdmin.mutate(e.id);
    else publish.mutate({ slug: e.slug, lastKnownUpdatedAt: e.updatedAt });
  };
  const approving = approveAdmin.isPending || publish.isPending;

  return (
    <div>
      <PageHeader
        title="All Events"
        icon={<CalendarDays size={20} />}
        subtitle={
          isAdmin
            ? "Every event across the platform. Review and approve onboarded events to take them live."
            : "Your events. Onboarded events stay in review until the Revelis team approves them."
        }
        action={
          isAdmin ? undefined : (
            <Link href="/events/onboarding">
              <GradientButton><Sparkles size={15} /> Onboard Event</GradientButton>
            </Link>
          )
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium capitalize transition ${
              filter === f ? "shimmer border-transparent text-text-primary" : "border-stroke text-text-secondary hover:text-text-primary"
            }`}
          >
            {f === "draft" ? "pending review" : f === "published" ? "live" : f}
          </button>
        ))}
      </div>

      {showSkeleton && <EventCardsSkeleton count={6} />}

      {isError && (
        <Card className="flex items-center gap-2 text-sm text-danger">
          <AlertCircle size={16} /> {friendlyMessage(error)}
        </Card>
      )}

      {!isLoading && !isError && rows.length === 0 && (
        <Card className="py-16 text-center">
          <p className="text-sm text-text-secondary">{isAdmin ? "No events on the platform yet." : "No events yet."}</p>
          {!isAdmin && (
            <Link href="/events/onboarding" className="mt-3 inline-block">
              <GradientButton><Sparkles size={15} /> Onboard your first event</GradientButton>
            </Link>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((e) => (
          <EventCard key={e.id} event={e} isAdmin={isAdmin} onApprove={() => onApprove(e)} approving={approving} />
        ))}
      </div>
    </div>
  );
}

function EventCard({
  event: e,
  isAdmin,
  onApprove,
  approving,
}: {
  event: EventCardData;
  isAdmin: boolean;
  onApprove: () => void;
  approving: boolean;
}) {
  const pending = e.status === "draft";
  return (
    <Card className="flex flex-col overflow-hidden p-0">
      <Link href={`/events/${e.slug}`} className="group block">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-app-elevated">
          {e.bannerUrl || e.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveMediaUrl(e.bannerUrl ?? e.thumbnailUrl) ?? ""} alt={e.title} className="h-full w-full object-cover transition group-hover:scale-105" />
          ) : (
            <div className="grid h-full w-full place-items-center text-text-muted"><ImageOff size={28} /></div>
          )}
          <div className="absolute right-2 top-2">
            <Badge tone={tone[e.status]}>{statusLabel(e.status)}</Badge>
          </div>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/events/${e.slug}`} className="group min-w-0">
            <div className="truncate font-semibold text-text-primary transition group-hover:text-neon-pink">{e.title}</div>
            {e.shortDescription && <div className="truncate text-xs text-text-muted">{e.shortDescription}</div>}
          </Link>
          {!isAdmin && (
            <Link
              href={`/events/${e.slug}/edit`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-stroke px-2.5 py-1 text-xs font-medium text-text-secondary transition hover:border-neon-pink/50 hover:text-neon-pink"
              title="Edit event"
            >
              <Pencil size={12} /> Edit
            </Link>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-text-muted">
          {isAdmin && e.tenantName && <span className="flex items-center gap-1"><Building2 size={12} /> {e.tenantName}</span>}
          {e.venueCity && <span className="flex items-center gap-1"><MapPin size={12} /> {e.venueCity}</span>}
        </div>
        <div className="mt-1 text-xs text-text-secondary">{fmtDate(e.startDateTime)} → {fmtDate(e.endDateTime)}</div>

        {e.maxCapacity ? (
          <div className="mt-3 text-xs text-text-muted">Capacity: <span className="text-text-secondary">{num(e.maxCapacity)}</span></div>
        ) : null}

        <div className="mt-auto pt-3">
          {pending ? (
            isAdmin ? (
              <button
                onClick={onApprove}
                disabled={approving}
                className="shimmer flex w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-text-primary disabled:opacity-60"
              >
                <Check size={14} /> Approve &amp; take live
              </button>
            ) : (
              <div className="flex items-center justify-center gap-1.5 rounded-full border border-warning/30 bg-warning/[0.06] px-4 py-2 text-xs font-medium text-warning">
                <Clock size={13} /> Awaiting Revelis approval
              </div>
            )
          ) : (
            e.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {e.tags.slice(0, 3).map((t) => (
                  <span key={t.id} className="rounded-full bg-app-elevated px-2 py-0.5 text-[10px] text-text-secondary">{t.name}</span>
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </Card>
  );
}
