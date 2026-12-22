"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { resolveMediaUrl } from "@/lib/media";
import { Images, Plus, Trash2, ImagePlus, Loader2, AlertCircle, ImageOff } from "lucide-react";
import { Card, PageHeader, StatTile, FeatureNote, GradientButton, Badge } from "@/components/ui";
import { Skeleton, GalleryGridSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuth } from "@/components/auth-context";
import { useEvents } from "@/hooks/use-events";
import { useEventGallery, useUploadGalleryPhoto, useRemoveGalleryPhoto } from "@/hooks/use-gallery";
import { usePlatformGallery } from "@/hooks/use-platform";
import { fileToDataUri, friendlyMessage, type BackendEvent } from "@/lib/api";
import type { PlatformGalleryPhoto } from "@/lib/api/platform.service";
import { num } from "@/lib/mock";

export default function GalleryPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "superadmin";
  const { data: events, isLoading, isError, error } = useEvents(undefined, { enabled: !isAdmin });
  const showSkeleton = useDelayedLoading(isLoading);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const reportCount = useCallback((id: string, n: number) => {
    setCounts((c) => (c[id] === n ? c : { ...c, [id]: n }));
  }, []);

  const totalPhotos = Object.values(counts).reduce((a, b) => a + b, 0);
  const eventsWithPhotos = Object.values(counts).filter((c) => c > 0).length;

  // Superadmin → cross-tenant, read-only view of every event's photos.
  if (isAdmin) return <AdminGallery />;

  return (
    <div>
      <PageHeader
        title="Post-Event Photo Gallery"
        icon={<Images size={20} />}
        subtitle="Official event photos. Upload shots per event — they're optimized and served from the Revelis CDN."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile label="Events" value={String(events?.length ?? 0)} accent="pink" />
        <StatTile label="Total photos" value={num(totalPhotos)} accent="purple" />
        <StatTile label="Events with photos" value={String(eventsWithPhotos)} accent="green" />
      </div>

      {isError && (
        <Card className="mb-4 flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>
      )}

      {showSkeleton ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="mt-2 h-3 w-28" />
            </div>
          </div>
          <GalleryGridSkeleton count={6} />
        </div>
      ) : isLoading ? null : (events ?? []).length === 0 ? (
        <Card className="py-12 text-center text-sm text-text-secondary">Create an event first to add photos.</Card>
      ) : (
        <div className="space-y-8">
          {(events ?? []).map((ev) => (
            <EventGallerySection key={ev.id} event={ev} onCount={(n) => reportCount(ev.id, n)} />
          ))}
        </div>
      )}

      <FeatureNote>Photos are optimized to WebP and stored on Revelis&apos; CDN, then synced to the event&apos;s gallery in the app.</FeatureNote>
    </div>
  );
}

/** Superadmin — read-only view of every event's gallery, grouped by event. */
function AdminGallery() {
  const { data, isLoading, isError, error } = usePlatformGallery();
  const showSkeleton = useDelayedLoading(isLoading);
  const list = useMemo(() => data ?? [], [data]);

  const groups = useMemo(() => {
    const byEvent = new Map<string, { eventTitle: string; organizerName: string; items: PlatformGalleryPhoto[] }>();
    for (const p of list) {
      const g = byEvent.get(p.eventId) ?? { eventTitle: p.eventTitle ?? "Untitled event", organizerName: p.organizerName ?? "—", items: [] };
      g.items.push(p);
      byEvent.set(p.eventId, g);
    }
    return [...byEvent.values()];
  }, [list]);

  return (
    <div>
      <PageHeader
        title="Photo Gallery"
        icon={<Images size={20} />}
        subtitle="Every event's official photos across the platform. Organizers upload and manage their own; this is a read-only view."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile label="Total photos" value={num(list.length)} accent="pink" />
        <StatTile label="Events with photos" value={String(groups.length)} accent="purple" />
        <StatTile label="Organizers" value={String(new Set(list.map((p) => p.organizerName)).size)} accent="green" />
      </div>

      {isError && <Card className="mb-4 flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>}

      {showSkeleton ? (
        <GalleryGridSkeleton count={6} />
      ) : isLoading ? null : groups.length === 0 ? (
        <Card className="py-12 text-center text-sm text-text-secondary">No event photos on the platform yet.</Card>
      ) : (
        <div className="space-y-8">
          {groups.map((g, i) => (
            <section key={i}>
              <div className="mb-3 flex items-center gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-text-primary">{g.eventTitle}</div>
                  <div className="truncate text-[11px] text-text-muted">{g.items.length} {g.items.length === 1 ? "photo" : "photos"}</div>
                </div>
                <Badge tone="neutral">{g.organizerName}</Badge>
              </div>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {g.items.map((p) => (
                  <div key={p.id} className="relative aspect-square overflow-hidden rounded-2xl border border-stroke bg-app-elevated">
                    {p.cdnUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={resolveMediaUrl(p.cdnUrl)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full w-full place-items-center text-text-muted"><ImageOff size={18} /></div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <FeatureNote>Photos are stored on Revelis&apos; CDN and synced to each event&apos;s gallery in the app. This cross-tenant view is read-only.</FeatureNote>
    </div>
  );
}

function EventGallerySection({ event, onCount }: { event: BackendEvent; onCount: (n: number) => void }) {
  const { data: photos } = useEventGallery(event.id);
  const upload = useUploadGalleryPhoto(event.id);
  const remove = useRemoveGalleryPhoto(event.id);

  useEffect(() => {
    onCount(photos?.length ?? 0);
  }, [photos, onCount]);

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      const uri = await fileToDataUri(f);
      try {
        await upload.mutateAsync({ image: uri, fileName: f.name });
      } catch {
        /* surfaced below */
      }
    }
  };

  const ring = event.bannerUrl ?? event.thumbnailUrl;
  const list = photos ?? [];

  return (
    <section>
      <div className="mb-3 flex items-center gap-3">
        <span className="holo grid h-11 w-11 shrink-0 place-items-center rounded-full p-[3px]">
          {ring ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveMediaUrl(ring)} alt="" className="h-full w-full rounded-full object-cover" />
          ) : (
            <span className="grid h-full w-full place-items-center rounded-full bg-app-elevated text-[10px] text-text-muted">{event.title.slice(0, 2)}</span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-text-primary">{event.title}</div>
          <div className="truncate text-[11px] text-text-muted">
            {event.venueCity ? `${event.venueCity} · ` : ""}{list.length} {list.length === 1 ? "photo" : "photos"}
          </div>
        </div>
        <label className="shrink-0">
          <GradientButton className="px-3 py-1.5 text-xs" disabled={upload.isPending}>
            {upload.isPending ? <><Loader2 size={14} className="animate-spin" /> Uploading…</> : <><Plus size={14} /> Add photos</>}
          </GradientButton>
          <input type="file" accept="image/*" multiple className="hidden" disabled={upload.isPending} onChange={(e) => onFiles(e.target.files)} />
        </label>
      </div>

      {upload.isError && (
        <div className="mb-2 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
          <AlertCircle size={14} /> {friendlyMessage(upload.error)}
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {list.map((p) => (
          <div key={p.id} className="group relative aspect-square overflow-hidden rounded-2xl border border-stroke">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={resolveMediaUrl(p.cdnUrl)} alt="" className="h-full w-full object-cover" />
            <button
              onClick={() => remove.mutate(p.id)}
              disabled={remove.isPending}
              aria-label="Delete photo"
              className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg bg-black/55 text-danger opacity-0 backdrop-blur-sm transition group-hover:opacity-100 disabled:opacity-50"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}

        <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-bright-stroke text-text-muted transition hover:border-neon-pink/50 hover:text-text-secondary">
          {upload.isPending ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
          <span className="text-[10px] font-medium">Upload</span>
          <input type="file" accept="image/*" multiple className="hidden" disabled={upload.isPending} onChange={(e) => onFiles(e.target.files)} />
        </label>
      </div>
    </section>
  );
}
