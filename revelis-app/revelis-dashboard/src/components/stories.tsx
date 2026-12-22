"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Heart,
  ImagePlus,
  Loader2,
  MessageCircle,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Card, ShimmerButton, Badge, Avatar } from "@/components/ui";
import { resolveMediaUrl } from "@/lib/media";
import { useCreateStory } from "@/hooks/use-stories";
import { fileToDataUri, friendlyMessage, type BackendStory } from "@/lib/api";
import { num } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Shared story surfaces — used by both the Stories page and the event detail
// Content tab so the two stay visually and behaviourally identical.
//
// A story reaches the app's rail only when ownerType='event'; anything else is
// a submission that an organizer has not placed on an event yet. That single
// rule drives the "pending" vs "live" split throughout this file.
// ---------------------------------------------------------------------------

export const isLive = (s: BackendStory) => s.ownerType === "event";

/**
 * Renders a story's media, whichever kind it is.
 *
 * Attendees can submit video from the app, so an <img> alone would show the
 * reviewer a broken frame for exactly the stories they need to judge. Video
 * previews are muted and loop, matching how the story plays in the app.
 */
export function StoryMedia({
  story,
  className,
  controls = false,
  autoPlay = false,
}: {
  story: Pick<BackendStory, "mediaUrl" | "mediaType" | "caption">;
  className?: string;
  controls?: boolean;
  autoPlay?: boolean;
}) {
  const src = resolveMediaUrl(story.mediaUrl);

  if (story.mediaType === "video") {
    return (
      <video
        src={src}
        className={className}
        controls={controls}
        autoPlay={autoPlay}
        muted
        loop
        playsInline
      />
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={story.caption ?? "Story"} className={className} />;
}

export function timeAgo(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "just now";
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

/** Stories run on a 24h clock — organizers need to see what's about to drop off. */
export function expiryLabel(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "expired";
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins}m left`;
  return `${Math.floor(mins / 60)}h left`;
}

const authorOf = (s: BackendStory) => s.creator?.fullName || s.creator?.username || "Unknown";

// --- Full-screen viewer ----------------------------------------------------

/**
 * Instagram-style viewer: segment bar, keyboard/arrow navigation, and the
 * story's real metadata. This is the "seeing" half of the feature — before it,
 * the dashboard only ever showed 48px thumbnails.
 */
export function StoryViewer({
  stories,
  startIndex = 0,
  onClose,
  onDelete,
  canDelete,
}: {
  stories: BackendStory[];
  startIndex?: number;
  onClose: () => void;
  onDelete?: (id: string) => void;
  canDelete?: boolean;
}) {
  const [i, setI] = useState(startIndex);

  // A delete (or refetch) can shrink the list under us — clamp rather than
  // render a hole.
  const index = Math.min(i, Math.max(0, stories.length - 1));
  const story = stories[index];

  const prev = useCallback(() => setI((v) => Math.max(0, v - 1)), []);
  const next = useCallback(
    () => setI((v) => Math.min(stories.length - 1, v + 1)),
    [stories.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, prev, next]);

  if (!story) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Story viewer"
    >
      <div
        className="flex w-full max-w-sm flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Segment bar — which story of N */}
        {stories.length > 1 && (
          <div className="flex gap-1">
            {stories.map((s, n) => (
              <span
                key={s.id}
                className={`h-0.5 flex-1 rounded-full transition ${n <= index ? "bg-white" : "bg-white/25"}`}
              />
            ))}
          </div>
        )}

        <div className="flex items-center gap-2.5">
          <Avatar name={authorOf(story)} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-white">{authorOf(story)}</div>
            <div className="truncate text-[11px] text-white/60">
              {timeAgo(story.createdAt)} · {expiryLabel(story.expiresAt)}
            </div>
          </div>
          {!isLive(story) && <Badge tone="amber">Not live</Badge>}
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X size={16} />
          </button>
        </div>

        <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-stroke bg-app-elevated">
          <StoryMedia
            story={story}
            controls
            autoPlay
            className="absolute inset-0 h-full w-full object-contain"
          />

          {index > 0 && (
            <button
              onClick={prev}
              aria-label="Previous story"
              className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white transition hover:bg-black/70"
            >
              <ChevronLeft size={18} />
            </button>
          )}
          {index < stories.length - 1 && (
            <button
              onClick={next}
              aria-label="Next story"
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white transition hover:bg-black/70"
            >
              <ChevronRight size={18} />
            </button>
          )}

          {story.caption && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 pt-10">
              <p className="text-sm text-white">{story.caption}</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs text-white/70">
          <span className="flex items-center gap-1.5">
            <Eye size={13} /> {num(story.viewsCount)}
          </span>
          <span className="flex items-center gap-1.5">
            <Heart size={13} /> {num(story.reactions?.length ?? 0)}
          </span>
          <span className="flex items-center gap-1.5">
            <MessageCircle size={13} /> {num(story.replies?.length ?? 0)}
          </span>
          {canDelete && onDelete && (
            <button
              onClick={() => {
                onDelete(story.id);
                onClose();
              }}
              className="ml-auto flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger/15 px-3 py-1 font-medium text-danger transition hover:bg-danger/25"
            >
              <Trash2 size={12} /> Remove
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Tiles -----------------------------------------------------------------

/** A live story on the rail. Click opens the viewer. */
export function StoryTile({
  story,
  onOpen,
  onDelete,
  deleting,
}: {
  story: BackendStory;
  onOpen: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}) {
  return (
    <div className="group relative aspect-[3/4] overflow-hidden rounded-2xl border border-stroke">
      <button onClick={onOpen} className="absolute inset-0" aria-label="Open story">
        <StoryMedia
          story={story}
          className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
        <span className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/85" />
      </button>

      <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm">
        {expiryLabel(story.expiresAt)}
      </span>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-2.5">
        <div className="min-w-0">
          {story.caption && (
            <div className="truncate text-sm font-medium text-white">{story.caption}</div>
          )}
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-white/80">
            <span className="flex items-center gap-1">
              <Eye size={11} /> {num(story.viewsCount)}
            </span>
            <span className="flex items-center gap-1">
              <Heart size={11} /> {num(story.reactions?.length ?? 0)}
            </span>
          </div>
        </div>
        {onDelete && (
          <button
            onClick={onDelete}
            disabled={deleting}
            aria-label="Delete story"
            className="pointer-events-auto grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-black/45 text-danger backdrop-blur-sm transition hover:bg-danger/25 disabled:opacity-50"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>
    </div>
  );
}

export function AddStoryTile({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-bright-stroke text-text-muted transition hover:border-neon-pink/50 hover:text-text-secondary"
    >
      <span className="grid h-11 w-11 place-items-center rounded-full border border-bright-stroke">
        <Plus size={18} />
      </span>
      <span className="text-xs font-medium">Add story</span>
    </button>
  );
}

/**
 * A submission awaiting a decision. Deliberately louder than a live tile: a
 * bigger preview, the author, and the two actions side by side — this is the
 * screen an organizer is meant to triage from.
 */
export function PendingStoryCard({
  story,
  onOpen,
  onApprove,
  onReject,
  busy,
  approveLabel = "Add to app",
  eventPicker,
}: {
  story: BackendStory;
  onOpen: () => void;
  onApprove: () => void;
  onReject: () => void;
  busy?: boolean;
  approveLabel?: string;
  /** Where the story should land. Omitted when the surface already implies an event. */
  eventPicker?: ReactNode;
}) {
  return (
    <div className="flex gap-3 rounded-2xl border border-warning/25 bg-warning/[0.04] p-3">
      <button
        onClick={onOpen}
        aria-label="Preview story"
        className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl border border-stroke"
      >
        <StoryMedia story={story} className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute inset-0 grid place-items-center bg-black/0 text-white opacity-0 transition hover:bg-black/40 hover:opacity-100">
          <Eye size={16} />
        </span>
      </button>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-text-primary">
              {authorOf(story)}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-muted">
              <Clock size={11} /> {timeAgo(story.createdAt)} · {expiryLabel(story.expiresAt)}
            </div>
          </div>
          <Badge tone="amber">Pending</Badge>
        </div>

        <p className="mt-1.5 line-clamp-2 text-xs text-text-secondary">
          {story.caption || <span className="text-text-muted">No caption</span>}
        </p>

        {eventPicker && <div className="mt-2">{eventPicker}</div>}

        <div className="mt-auto flex items-center gap-2 pt-2.5">
          <ShimmerButton onClick={onApprove} disabled={busy} className="px-3 py-1.5 text-xs">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
            {approveLabel}
          </ShimmerButton>
          <button
            onClick={onReject}
            disabled={busy}
            className="rounded-full border border-stroke px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:border-danger/40 hover:text-danger disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Upload ----------------------------------------------------------------

/** Organizer's own story upload. Always posts as ownerType='event' — i.e. live immediately. */
export function AddStoryModal({
  eventId,
  eventTitle,
  onClose,
}: {
  eventId: string;
  eventTitle: string;
  onClose: () => void;
}) {
  const create = useCreateStory();
  const [caption, setCaption] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState("");

  const onFile = async (files: FileList | null) => {
    if (files?.[0]) setImage(await fileToDataUri(files[0]));
  };

  const submit = () => {
    if (!image) return;
    setError("");
    create.mutate(
      { ownerType: "event", ownerId: eventId, image, caption: caption.trim() || undefined },
      { onSuccess: onClose, onError: (e) => setError(friendlyMessage(e)) },
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Add a story</h2>
              <p className="mt-0.5 text-xs text-text-muted">
                Goes live on <span className="font-medium text-text-secondary">{eventTitle}</span> for 24 hours
              </p>
            </div>
            <button onClick={onClose} aria-label="Close" className="text-text-muted hover:text-text-primary">
              <X size={18} />
            </button>
          </div>

          <label className="relative grid aspect-[3/4] max-h-64 cursor-pointer place-items-center overflow-hidden rounded-2xl border border-dashed border-bright-stroke text-text-muted transition hover:border-neon-pink/50">
            {image ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] text-white">
                  Change
                </span>
              </>
            ) : (
              <span className="flex flex-col items-center gap-1.5">
                <ImagePlus size={22} />
                <span className="text-xs">Upload image</span>
              </span>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files)} />
          </label>

          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-medium text-text-secondary">Caption (optional)</label>
            <input
              className="w-full rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Say something…"
            />
          </div>

          {error && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
              <AlertCircle size={14} /> {error}
            </div>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <ShimmerButton outline onClick={onClose}>
              Cancel
            </ShimmerButton>
            <ShimmerButton onClick={submit} disabled={!image || create.isPending}>
              {create.isPending ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Posting…
                </>
              ) : (
                <>
                  <Plus size={15} /> Add story
                </>
              )}
            </ShimmerButton>
          </div>
        </Card>
      </div>
    </div>
  );
}
