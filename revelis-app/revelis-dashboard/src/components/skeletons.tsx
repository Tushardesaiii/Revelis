import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Skeleton kit — production-quality loading placeholders for the dashboard.
// The `.skeleton` class (globals.css) provides the sweeping sheen. Each
// composite mirrors a real surface's footprint so the loading → loaded swap
// causes no layout shift. Pair with `useDelayedLoading` to avoid flicker.
// ---------------------------------------------------------------------------

/** The primitive. Size/shape via Tailwind className, e.g. `h-4 w-32 rounded-md`. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton rounded-md", className)} />;
}

/** Stacked text lines; the last line is shorter. */
export function SkeletonText({
  lines = 3,
  className,
  lineClassName,
}: {
  lines?: number;
  className?: string;
  lineClassName?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn("h-3", i === lines - 1 && lines > 1 ? "w-1/2" : "w-full", lineClassName)}
        />
      ))}
    </div>
  );
}

// ── Page header ────────────────────────────────────────────────────────────
export function PageHeaderSkeleton({ action = true }: { action?: boolean }) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <Skeleton className="h-6 w-44" />
        <Skeleton className="mt-2 h-3 w-64 max-w-full" />
      </div>
      {action && <Skeleton className="h-9 w-32 rounded-full" />}
    </div>
  );
}

// ── Stat tiles ───────────────────────────────────────────────────────────────
function StatTileSkeleton() {
  return (
    <div className="rounded-[20px] border border-stroke bg-app-card/80 p-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-4 w-4 rounded" />
      </div>
      <Skeleton className="mt-3 h-7 w-24" />
    </div>
  );
}

export function StatTilesSkeleton({
  count = 4,
  className = "grid grid-cols-2 gap-3 lg:grid-cols-4",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <StatTileSkeleton key={i} />
      ))}
    </div>
  );
}

// ── Event card (16:9 poster + body) ──────────────────────────────────────────
export function EventCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-[20px] border border-stroke bg-app-card/80">
      <Skeleton className="aspect-[16/9] w-full rounded-none" />
      <div className="flex flex-1 flex-col p-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="mt-2 h-3 w-1/2" />
        <Skeleton className="mt-3 h-3 w-2/3" />
        <Skeleton className="mt-4 h-8 w-full rounded-full" />
      </div>
    </div>
  );
}

export function EventCardsSkeleton({
  count = 6,
  className = "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <EventCardSkeleton key={i} />
      ))}
    </div>
  );
}

// ── Data table ───────────────────────────────────────────────────────────────
export function TableSkeleton({ cols = 5, rows = 6 }: { cols?: number; rows?: number }) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-stroke bg-app-card/60">
      {/* header */}
      <div
        className="grid gap-4 border-b border-stroke px-4 py-3"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-16" />
        ))}
      </div>
      {/* rows */}
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className="grid gap-4 border-b border-stroke/60 px-4 py-4 last:border-0"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className={cn("h-4", c === 0 ? "w-3/4" : "w-1/2")} />
          ))}
        </div>
      ))}
    </div>
  );
}

// ── Generic stacked list cards (approvals, accessibility requests, SOS) ──────
export function ListCardSkeleton() {
  return (
    <div className="rounded-[20px] border border-stroke bg-app-card/80 p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Skeleton className="h-20 w-20 shrink-0 rounded-xl" />
          <div className="min-w-0">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="mt-2 h-3 w-64 max-w-full" />
            <div className="mt-3 flex gap-1.5">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
          </div>
        </div>
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <Skeleton className="h-8 w-20 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function ListCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <ListCardSkeleton key={i} />
      ))}
    </div>
  );
}

// ── Story grid (3:4 cards) ──────────────────────────────────────────────────
export function StoryGridSkeleton({
  count = 5,
  className = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="aspect-[3/4] w-full rounded-2xl" />
      ))}
    </div>
  );
}

// ── Photo grid (square cells) ───────────────────────────────────────────────
export function GalleryGridSkeleton({
  count = 6,
  className = "grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="aspect-square w-full rounded-2xl" />
      ))}
    </div>
  );
}

// ── Chart card ──────────────────────────────────────────────────────────────
export function ChartCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-[20px] border border-stroke bg-app-card/80 p-5", className)}>
      <div className="mb-4 flex items-center justify-between">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}

// ── Whole-page composites ────────────────────────────────────────────────────

/** Event detail page: hero → stats → tabs → content card. */
export function EventDetailSkeleton() {
  return (
    <div>
      <Skeleton className="mb-4 h-4 w-28" />
      <Skeleton className="h-56 w-full rounded-[24px] sm:h-72" />
      <StatTilesSkeleton className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4" />
      <div className="mt-6 flex gap-6 border-b border-stroke pb-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-16" />
      </div>
      <div className="mt-4 rounded-[20px] border border-stroke bg-app-card/80 p-5">
        <SkeletonText lines={4} />
      </div>
    </div>
  );
}

/** Organizer profile page: hero card → stats → two-column body. */
export function ProfileSkeleton() {
  return (
    <div>
      <div className="mb-5 overflow-hidden rounded-[20px] border border-stroke bg-app-card/80">
        <Skeleton className="h-36 w-full rounded-none sm:h-44" />
        <div className="p-5">
          <Skeleton className="-mt-16 h-24 w-24 rounded-2xl" />
          <Skeleton className="mt-3 h-5 w-48" />
          <Skeleton className="mt-2 h-3 w-32" />
        </div>
      </div>
      <StatTilesSkeleton />
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-[20px] border border-stroke bg-app-card/80 p-5">
            <Skeleton className="h-4 w-24" />
            <SkeletonText className="mt-3" lines={3} />
          </div>
          <div className="rounded-[20px] border border-stroke bg-app-card/80 p-5">
            <Skeleton className="h-4 w-28" />
            <div className="mt-3 space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-12 w-12 rounded-lg" />
                  <div className="flex-1">
                    <Skeleton className="h-3 w-40 max-w-full" />
                    <Skeleton className="mt-2 h-3 w-24" />
                  </div>
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="rounded-[20px] border border-stroke bg-app-card/80 p-5">
          <Skeleton className="h-4 w-32" />
          <SkeletonText className="mt-3" lines={4} />
        </div>
      </div>
    </div>
  );
}
