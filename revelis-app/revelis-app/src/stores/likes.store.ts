import { create } from 'zustand';
import { likesApi } from '@/services/api/likes.api';

// Cross-screen like state so the heart + count stay in sync everywhere (detail
// screen and every card). Optimistic: the UI flips instantly, then reconciles
// with the server's authoritative count, reverting on failure.
interface LikesState {
  /** Per-event liked flag for the current user. */
  liked: Record<string, boolean>;
  /** Optimistic count overrides keyed by eventId (fall back to the event's own likeCount). */
  counts: Record<string, number>;
  hydrated: boolean;

  /** Load the user's liked events once (no-op if already loaded unless forced). */
  hydrate: (force?: boolean) => Promise<void>;
  /** Toggle a like with an optimistic update; `baseCount` is the event's current likeCount. */
  toggle: (eventId: string, baseCount: number) => Promise<void>;
  reset: () => void;
}

export const useLikesStore = create<LikesState>((set, get) => ({
  liked: {},
  counts: {},
  hydrated: false,

  hydrate: async (force) => {
    if (get().hydrated && !force) return;
    try {
      const ids = await likesApi.likedIds();
      const liked: Record<string, boolean> = {};
      for (const id of ids) liked[id] = true;
      set({ liked, hydrated: true });
    } catch {
      // Not logged in / offline — mark hydrated so we don't spin; state stays empty.
      set({ hydrated: true });
    }
  },

  toggle: async (eventId, baseCount) => {
    const { liked, counts } = get();
    const wasLiked = !!liked[eventId];
    const current = counts[eventId] ?? baseCount;
    const nextLiked = !wasLiked;
    const nextCount = Math.max(0, current + (nextLiked ? 1 : -1));

    // Optimistic flip.
    set({
      liked: { ...liked, [eventId]: nextLiked },
      counts: { ...counts, [eventId]: nextCount },
    });

    try {
      const res = nextLiked ? await likesApi.like(eventId) : await likesApi.unlike(eventId);
      // Reconcile with the server's authoritative values.
      set((s) => ({
        liked: { ...s.liked, [eventId]: res.liked },
        counts: { ...s.counts, [eventId]: res.likeCount },
      }));
    } catch {
      // Revert on failure.
      set((s) => ({
        liked: { ...s.liked, [eventId]: wasLiked },
        counts: { ...s.counts, [eventId]: current },
      }));
    }
  },

  reset: () => set({ liked: {}, counts: {}, hydrated: false }),
}));
