"use client";

import { useState } from "react";
import { resolveMediaUrl } from "@/lib/media";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  CalendarDays,
  Ticket,
  IndianRupee,
  Users,
  Clapperboard,
  ImageOff,
  AlertCircle,
  Check,
  Clock,
  Inbox,
  Plus,
  Pencil,
} from "lucide-react";
import { Card, PageHeader, Badge, StatTile, Progress, ShimmerButton } from "@/components/ui";
import { useAuth } from "@/components/auth-context";
import { useEvent, useEventTickets, usePublishEvent } from "@/hooks/use-events";
import { EventDetailSkeleton, StoryGridSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useStories, useDeleteStory, usePromoteStory } from "@/hooks/use-stories";
import {
  AddStoryModal,
  AddStoryTile,
  PendingStoryCard,
  StoryTile,
  StoryViewer,
} from "@/components/stories";
import { friendlyMessage, type BackendEventStatus, type BackendStory } from "@/lib/api";
import { compactInr, num } from "@/lib/mock";

const statusTone: Record<BackendEventStatus, "green" | "red" | "amber" | "neutral" | "blue"> = {
  draft: "amber",
  published: "green",
  cancelled: "red",
  completed: "blue",
  archived: "neutral",
};
const statusLabel = (s: BackendEventStatus) => (s === "draft" ? "pending review" : s === "published" ? "live" : s);

const tabs = ["Overview", "Tickets & Tiers", "Content"] as const;
type Tab = (typeof tabs)[number];

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
};

export default function EventDetailPage() {
  const { id: slug } = useParams<{ id: string }>();
  const { user } = useAuth();
  const isAdmin = user?.role === "superadmin";

  const { data: event, isLoading, isError, error } = useEvent(slug);
  const { data: tickets } = useEventTickets(event?.id);
  const publish = usePublishEvent();
  const showSkeleton = useDelayedLoading(isLoading);

  const [tab, setTab] = useState<Tab>("Overview");

  if (isLoading) {
    return showSkeleton ? <EventDetailSkeleton /> : null;
  }

  if (isError || !event) {
    return (
      <div>
        <PageHeader title="Event not found" subtitle="This event doesn't exist or you don't have access." />
        {isError && <p className="mb-3 flex items-center gap-2 text-sm text-danger"><AlertCircle size={15} /> {friendlyMessage(error)}</p>}
        <Link href="/events" className="text-sm font-medium text-neon-pink hover:underline">← Back to all events</Link>
      </div>
    );
  }

  const sold = (tickets ?? []).reduce((s, t) => s + (t.soldQuantity ?? 0), 0);
  const revenue = (tickets ?? []).reduce((s, t) => s + (t.soldQuantity ?? 0) * Number(t.price ?? 0), 0);
  const capacity = event.maxCapacity ?? (tickets ?? []).reduce((s, t) => s + (t.totalQuantity ?? 0), 0);
  const pct = capacity ? Math.round((sold / capacity) * 100) : 0;
  const hero = event.bannerUrl ?? event.thumbnailUrl;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link href="/events" className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary">
          <ArrowLeft size={15} /> All events
        </Link>
        {!isAdmin && (
          <Link
            href={`/events/${event.slug}/edit`}
            className="inline-flex items-center gap-1.5 rounded-full border border-stroke px-4 py-2 text-sm font-semibold text-text-primary transition hover:border-neon-pink/50 hover:text-neon-pink"
          >
            <Pencil size={15} /> Edit event
          </Link>
        )}
      </div>

      {/* Hero */}
      <div className="relative overflow-hidden rounded-[24px] border border-stroke">
        {hero ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={resolveMediaUrl(hero)} alt={event.title} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-app-elevated text-text-muted"><ImageOff size={32} /></div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-app-black via-app-black/70 to-app-black/20" />
        <div className="relative flex flex-col justify-end gap-3 p-6 pt-28">
          <div className="flex items-center gap-2">
            <Badge tone={statusTone[event.status]}>{statusLabel(event.status)}</Badge>
            {event.tags.map((t) => (
              <span key={t.id} className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/80">{t.name}</span>
            ))}
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-white">{event.title}</h1>
            {event.shortDescription && <p className="text-sm text-white/70">{event.shortDescription}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-white/80">
            {event.venueCity && <span className="flex items-center gap-1"><MapPin size={13} /> {event.venueCity}</span>}
            <span className="flex items-center gap-1"><CalendarDays size={13} /> {fmtDate(event.startDateTime)} → {fmtDate(event.endDateTime)}</span>
          </div>
        </div>
      </div>

      {/* Admin approve */}
      {isAdmin && event.status === "draft" && (
        <div className="mt-4">
          <button
            onClick={() => publish.mutate({ slug: event.slug, lastKnownUpdatedAt: event.updatedAt })}
            disabled={publish.isPending}
            className="shimmer inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-text-primary disabled:opacity-60"
          >
            <Check size={15} /> Approve &amp; take live
          </button>
        </div>
      )}
      {!isAdmin && event.status === "draft" && (
        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning/[0.06] px-4 py-2 text-xs font-medium text-warning">
          <Clock size={13} /> Awaiting Revelis approval
        </div>
      )}

      {/* KPIs */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Tickets sold" value={`${num(sold)} / ${num(capacity)}`} icon={<Ticket size={18} />} accent="pink" />
        <StatTile label="Capacity filled" value={`${pct}%`} accent={pct >= 90 ? "red" : "green"} />
        <StatTile label="Revenue" value={compactInr(revenue)} icon={<IndianRupee size={18} />} accent="purple" />
        <StatTile label="Ticket tiers" value={String((tickets ?? []).length)} icon={<Users size={18} />} accent="blue" />
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-stroke">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition ${tab === t ? "border-neon-pink text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <Card className="mt-5">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-text-muted">About</h2>
          <p className="whitespace-pre-line text-sm text-text-secondary">{event.description || event.shortDescription || "No description."}</p>
        </Card>
      )}

      {tab === "Tickets & Tiers" && (
        <Card className="mt-5">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-text-muted">Ticket tiers</h2>
          {(tickets ?? []).length === 0 ? (
            <p className="text-sm text-text-muted">No ticket tiers yet.</p>
          ) : (
            <div className="space-y-4">
              {(tickets ?? []).map((t) => {
                const tpct = t.totalQuantity ? Math.round((t.soldQuantity / t.totalQuantity) * 100) : 0;
                return (
                  <div key={t.id}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="font-medium text-text-primary">{t.name} <span className="text-text-muted">· ₹{Number(t.price)}</span></span>
                      <span className="text-text-muted">{num(t.soldQuantity)} / {num(t.totalQuantity)} · <span className="brand-gradient-text font-semibold">{tpct}%</span></span>
                    </div>
                    <Progress value={tpct} tone={tpct >= 90 ? "red" : tpct >= 70 ? "amber" : "pink"} />
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {tab === "Content" && (
        <EventStories eventId={event.id} eventTitle={event.title} canModerate={!isAdmin} />
      )}
    </div>
  );
}

/**
 * The event's story desk: attendee submissions to triage on top, the live rail
 * below, and the organizer's own upload beside it.
 *
 * Submissions are tenant-wide, not per-event — a story only gains an event when
 * it's approved (that's literally what "Add to app" writes). So the queue here
 * is "submissions waiting to be placed", and approving one places it on *this*
 * event.
 */
function EventStories({
  eventId,
  eventTitle,
  canModerate,
}: {
  eventId: string;
  eventTitle: string;
  canModerate: boolean;
}) {
  const { data: live, isLoading } = useStories({ ownerType: "event", ownerId: eventId });
  const { data: submissions } = useStories({ ownerType: "user" });
  const promote = usePromoteStory();
  const del = useDeleteStory();

  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<{ list: BackendStory[]; index: number } | null>(null);
  const [actioned, setActioned] = useState<string | null>(null);
  const [error, setError] = useState("");

  const liveList = live ?? [];
  const pending = submissions ?? [];

  const approve = (id: string) => {
    setError("");
    setActioned(id);
    promote.mutate(
      { id, eventId },
      { onError: (e) => setError(friendlyMessage(e)), onSettled: () => setActioned(null) },
    );
  };

  const remove = (id: string) => {
    setError("");
    setActioned(id);
    del.mutate(id, {
      onError: (e) => setError(friendlyMessage(e)),
      onSettled: () => setActioned(null),
    });
  };

  const totalViews = liveList.reduce((s, x) => s + (x.viewsCount ?? 0), 0);

  return (
    <div className="mt-5 space-y-5">
      {error && (
        <Card className="flex items-center gap-2 text-sm text-danger">
          <AlertCircle size={16} /> {error}
        </Card>
      )}

      {/* Submissions to triage */}
      {pending.length > 0 && (
        <Card>
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-text-primary">
                <Inbox size={17} /> Attendee submissions
              </h2>
              <p className="mt-0.5 text-xs text-text-secondary">
                Uploaded from the app and not live yet. Adding one publishes it to this event&apos;s
                story rail for 24 hours.
              </p>
            </div>
            <Badge tone="amber">{pending.length} waiting</Badge>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            {pending.map((s) => (
              <PendingStoryCard
                key={s.id}
                story={s}
                busy={actioned === s.id}
                onOpen={() => setViewing({ list: pending, index: pending.indexOf(s) })}
                onApprove={() => approve(s.id)}
                onReject={() => remove(s.id)}
              />
            ))}
          </div>
        </Card>
      )}

      {/* The live rail */}
      <Card>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-text-primary">
              <Clapperboard size={17} /> Live stories
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              {liveList.length === 0
                ? "Showing on this event in the app right now."
                : `${liveList.length} on the app${totalViews > 0 ? ` · ${num(totalViews)} views` : ""}`}
            </p>
          </div>
          <ShimmerButton onClick={() => setAdding(true)} className="shrink-0 px-3 py-1.5 text-xs">
            <Plus size={14} /> Add story
          </ShimmerButton>
        </div>

        {isLoading ? (
          <StoryGridSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {liveList.map((s) => (
              <StoryTile
                key={s.id}
                story={s}
                deleting={actioned === s.id}
                onOpen={() => setViewing({ list: liveList, index: liveList.indexOf(s) })}
                onDelete={canModerate ? () => remove(s.id) : undefined}
              />
            ))}
            <AddStoryTile onClick={() => setAdding(true)} />
          </div>
        )}

        {!isLoading && liveList.length === 0 && pending.length === 0 && (
          <p className="mt-4 text-xs text-text-muted">
            Nothing here yet. Post your own story above, or approve an attendee submission when one
            lands.
          </p>
        )}
      </Card>

      {adding && (
        <AddStoryModal eventId={eventId} eventTitle={eventTitle} onClose={() => setAdding(false)} />
      )}
      {viewing && (
        <StoryViewer
          stories={viewing.list}
          startIndex={viewing.index}
          canDelete={canModerate}
          onDelete={remove}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}
