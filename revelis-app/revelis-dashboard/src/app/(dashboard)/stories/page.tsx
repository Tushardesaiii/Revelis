"use client";

import { useMemo, useState } from "react";
import { resolveMediaUrl } from "@/lib/media";
import { Clapperboard, Eye, Inbox, Plus, AlertCircle } from "lucide-react";
import { Card, PageHeader, StatTile, FeatureNote, ShimmerButton, Badge } from "@/components/ui";
import { Skeleton, StoryGridSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuth } from "@/components/auth-context";
import { useEvents } from "@/hooks/use-events";
import { useStories, useDeleteStory, usePromoteStory } from "@/hooks/use-stories";
import { usePlatformStories } from "@/hooks/use-platform";
import {
  AddStoryModal,
  AddStoryTile,
  PendingStoryCard,
  StoryTile,
  StoryViewer,
} from "@/components/stories";
import { friendlyMessage, type BackendStory, type BackendEvent } from "@/lib/api";
import type { PlatformStory } from "@/lib/api/platform.service";
import { num } from "@/lib/utils";

export default function StoriesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "superadmin";
  const { data: events } = useEvents(undefined, { enabled: !isAdmin });
  const { data: stories, isLoading, isError, error } = useStories(undefined, { enabled: !isAdmin });
  const showSkeleton = useDelayedLoading(isLoading);
  const del = useDeleteStory();
  const [addFor, setAddFor] = useState<BackendEvent | null>(null);
  const [viewing, setViewing] = useState<{ list: BackendStory[]; index: number } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const live = useMemo(() => (stories ?? []).filter((s) => s.ownerType === "event"), [stories]);
  // Anything not yet placed on an event is a submission awaiting a decision.
  const pending = useMemo(() => (stories ?? []).filter((s) => s.ownerType === "user"), [stories]);

  const totalViews = live.reduce((s, x) => s + (x.viewsCount ?? 0), 0);
  const totalReactions = live.reduce((s, x) => s + (x.reactions?.length ?? 0), 0);

  // Group live stories under each event (ownerType 'event').
  const groups = useMemo(() => {
    const byOwner = new Map<string, BackendStory[]>();
    for (const s of live) {
      const arr = byOwner.get(s.ownerId) ?? [];
      arr.push(s);
      byOwner.set(s.ownerId, arr);
    }
    return (events ?? []).map((ev) => ({ ev, list: byOwner.get(ev.id) ?? [] }));
  }, [events, live]);

  const remove = (id: string) => {
    setDeleting(id);
    del.mutate(id, { onSettled: () => setDeleting(null) });
  };

  // Superadmin → cross-tenant, read-only view of every organizer's stories.
  if (isAdmin) return <AdminStories />;

  return (
    <div>
      <PageHeader
        title="Event Stories & Posts"
        icon={<Clapperboard size={20} />}
        subtitle="Live 24-hour stories per event. Post your own and manage the feed."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Live stories" value={String(live.length)} accent="pink" />
        <StatTile label="Pending review" value={String(pending.length)} accent="amber" />
        <StatTile label="Total views" value={num(totalViews)} accent="purple" />
        <StatTile label="Reactions" value={num(totalReactions)} accent="blue" />
      </div>

      {isError && (
        <Card className="mb-4 flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>
      )}

      {pending.length > 0 && (
        <SubmissionsInbox
          pending={pending}
          events={events ?? []}
          onPreview={(index) => setViewing({ list: pending, index })}
        />
      )}

      {showSkeleton ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="mt-2 h-3 w-28" />
            </div>
          </div>
          <StoryGridSkeleton count={5} />
        </div>
      ) : isLoading ? null : groups.length === 0 ? (
        <Card className="py-12 text-center text-sm text-text-secondary">Create an event first to post stories.</Card>
      ) : (
        <div className="space-y-8">
          {groups.map(({ ev, list }) => {
            const views = list.reduce((s, x) => s + (x.viewsCount ?? 0), 0);
            const ring = ev.bannerUrl ?? ev.thumbnailUrl;
            return (
              <section key={ev.id}>
                <div className="mb-3 flex items-center gap-3">
                  <span className="holo grid h-11 w-11 shrink-0 place-items-center rounded-full p-[3px]">
                    {ring ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={resolveMediaUrl(ring)} alt="" className="h-full w-full rounded-full object-cover" />
                    ) : (
                      <span className="grid h-full w-full place-items-center rounded-full bg-app-elevated text-[10px] text-text-muted">{ev.title.slice(0, 2)}</span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-text-primary">{ev.title}</div>
                    <div className="truncate text-[11px] text-text-muted">
                      {ev.venueCity ? `${ev.venueCity} · ` : ""}{list.length} {list.length === 1 ? "story" : "stories"}{views > 0 && <> · {num(views)} views</>}
                    </div>
                  </div>
                  <ShimmerButton onClick={() => setAddFor(ev)} className="shrink-0 px-3 py-1.5 text-xs"><Plus size={14} /> Add story</ShimmerButton>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {list.map((st) => (
                    <StoryTile
                      key={st.id}
                      story={st}
                      deleting={deleting === st.id}
                      onOpen={() => setViewing({ list, index: list.indexOf(st) })}
                      onDelete={() => remove(st.id)}
                    />
                  ))}
                  <AddStoryTile onClick={() => setAddFor(ev)} />
                </div>
              </section>
            );
          })}
        </div>
      )}

      <FeatureNote>Stories live for 24 hours, then expire automatically. Media is optimized and served from Revelis&apos; CDN.</FeatureNote>

      {addFor && (
        <AddStoryModal eventId={addFor.id} eventTitle={addFor.title} onClose={() => setAddFor(null)} />
      )}
      {viewing && (
        <StoryViewer
          stories={viewing.list}
          startIndex={viewing.index}
          canDelete
          onDelete={remove}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

/**
 * Tenant-wide triage for attendee submissions. Unlike the event page, there's no
 * implied event here — so each card carries its own destination picker.
 */
function SubmissionsInbox({
  pending,
  events,
  onPreview,
}: {
  pending: BackendStory[];
  events: BackendEvent[];
  onPreview: (index: number) => void;
}) {
  const promote = usePromoteStory();
  const del = useDeleteStory();
  const [target, setTarget] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Publish to the event the attendee actually submitted to. Falling back to
  // events[0] would silently republish someone's story onto the wrong event —
  // only legacy rows (submitted before stories recorded a target) need a pick.
  const destinationFor = (story: BackendStory) =>
    target[story.id] ?? story.eventId ?? events[0]?.id;

  const approve = (story: BackendStory) => {
    const storyId = story.id;
    const eventId = destinationFor(story);
    if (!eventId) return;
    setError("");
    setBusy(storyId);
    promote.mutate(
      { id: storyId, eventId },
      { onError: (e) => setError(friendlyMessage(e)), onSettled: () => setBusy(null) },
    );
  };

  const reject = (storyId: string) => {
    setError("");
    setBusy(storyId);
    del.mutate(storyId, {
      onError: (e) => setError(friendlyMessage(e)),
      onSettled: () => setBusy(null),
    });
  };

  return (
    <Card className="mb-6">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-text-primary">
            <Inbox size={17} /> Attendee submissions
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary">
            Uploaded from the app and not live yet. Pick the event to publish each one to.
          </p>
        </div>
        <Badge tone="amber">{pending.length} waiting</Badge>
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {events.length === 0 ? (
        <p className="text-sm text-text-muted">Create an event before publishing submissions.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {pending.map((s, i) => (
            <PendingStoryCard
              key={s.id}
              story={s}
              busy={busy === s.id}
              onOpen={() => onPreview(i)}
              onApprove={() => approve(s)}
              onReject={() => reject(s.id)}
              eventPicker={
                s.eventId ? (
                  // The attendee already told us where this belongs — state it
                  // rather than offering a choice that could send it elsewhere.
                  <div className="truncate rounded-lg border border-stroke bg-app-elevated px-2.5 py-1.5 text-xs text-text-secondary">
                    Submitted to{" "}
                    <span className="font-medium text-text-primary">
                      {s.eventTitle ?? events.find((ev) => ev.id === s.eventId)?.title ?? "this event"}
                    </span>
                  </div>
                ) : (
                  <select
                    value={destinationFor(s)}
                    onChange={(e) => setTarget((t) => ({ ...t, [s.id]: e.target.value }))}
                    className="w-full rounded-lg border border-stroke bg-app-elevated px-2.5 py-1.5 text-xs text-text-primary focus:border-neon-pink/50 focus:outline-none"
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                )
              }
            />
          ))}
        </div>
      )}
    </Card>
  );
}

/** Superadmin — read-only view of every organizer's live stories, grouped by event. */
function AdminStories() {
  const { data, isLoading, isError, error } = usePlatformStories();
  const showSkeleton = useDelayedLoading(isLoading);
  const list = useMemo(() => data ?? [], [data]);

  const groups = useMemo(() => {
    const byEvent = new Map<string, { eventTitle: string; organizerName: string; items: PlatformStory[] }>();
    for (const s of list) {
      const key = s.eventId;
      const g = byEvent.get(key) ?? { eventTitle: s.eventTitle ?? "Untitled event", organizerName: s.organizerName ?? "—", items: [] };
      g.items.push(s);
      byEvent.set(key, g);
    }
    return [...byEvent.values()];
  }, [list]);

  const totalViews = list.reduce((s, x) => s + (x.viewsCount ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="Stories & Posts"
        icon={<Clapperboard size={20} />}
        subtitle="Every live event story across the platform. Organizers post and manage their own; this is a read-only moderation view."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Live stories" value={String(list.length)} accent="pink" />
        <StatTile label="Total views" value={num(totalViews)} accent="purple" />
        <StatTile label="Events covered" value={String(groups.length)} accent="blue" />
        <StatTile label="Organizers" value={String(new Set(list.map((s) => s.organizerName)).size)} accent="green" />
      </div>

      {isError && <Card className="mb-4 flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>}

      {showSkeleton ? (
        <StoryGridSkeleton count={6} />
      ) : isLoading ? null : groups.length === 0 ? (
        <Card className="py-12 text-center text-sm text-text-secondary">No live stories on the platform right now.</Card>
      ) : (
        <div className="space-y-8">
          {groups.map((g, i) => (
            <section key={i}>
              <div className="mb-3 flex items-center gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-text-primary">{g.eventTitle}</div>
                  <div className="truncate text-[11px] text-text-muted">{g.items.length} {g.items.length === 1 ? "story" : "stories"}</div>
                </div>
                <Badge tone="neutral">{g.organizerName}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {g.items.map((st) => (
                  <div key={st.id} className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-stroke">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resolveMediaUrl(st.mediaUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/85" />
                    <div className="absolute inset-x-0 bottom-0 p-2.5">
                      {st.caption && <div className="truncate text-sm font-medium text-white">{st.caption}</div>}
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-white/80"><Eye size={11} /> {num(st.viewsCount)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <FeatureNote>Stories live for 24 hours, then expire automatically. This cross-tenant view is read-only.</FeatureNote>
    </div>
  );
}
