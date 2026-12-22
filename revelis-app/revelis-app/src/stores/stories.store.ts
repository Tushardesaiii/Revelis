import { create } from 'zustand';
import type { EventStory, Booking, Event } from '@/types';

interface StoriesState {
  approvedStories: EventStory[];
  seenStoryIds: string[];
}

interface StoriesActions {
  markStoryAsSeen: (storyId: string) => void;
  markEventStoriesAsSeen: (eventId: string) => void;
  hasUnseenStories: (eventId: string) => boolean;
  getPurchasedEvents: (bookings: Booking[], allEvents: Event[]) => Event[];
  hydrateEventStories: (stories: EventStory[]) => void;
  /** Wipe all story state. Called on logout/session-expiry so the next account
   *  on this device never inherits the previous user's seen/approved stories. */
  reset: () => void;
}

const initialState: StoriesState = {
  approvedStories: [],
  seenStoryIds: [],
};

// Stories are NOT auto-generated. Events start with no story; a story only exists
// once it is genuinely uploaded. This store just holds stories that exist — it
// never seeds example/placeholder ones onto events.
//
// It holds APPROVED stories only, mirroring the public feed. Pending submissions
// and approval live entirely on the server: the organizer approves from the
// dashboard, and an author reads their own state from /consumer/stories/mine.
// There is no local approve/reject — that was a fake that let the app pretend a
// story had gone live when no organizer had ever seen it.
export const useStoriesStore = create<StoriesState & StoriesActions>()((set, get) => ({
  ...initialState,

  reset: () => set({ ...initialState }),

  markStoryAsSeen: (storyId) => {
    const { seenStoryIds } = get();
    if (!seenStoryIds.includes(storyId)) {
      set({ seenStoryIds: [...seenStoryIds, storyId] });
    }
  },

  markEventStoriesAsSeen: (eventId) => {
    const { approvedStories, seenStoryIds } = get();
    const eventStories = approvedStories.filter((s) => s.eventId === eventId);
    const eventStoryIds = eventStories.map((s) => s.id);
    const newSeenIds = [...seenStoryIds];
    
    eventStoryIds.forEach((id) => {
      if (!newSeenIds.includes(id)) {
        newSeenIds.push(id);
      }
    });
    set({ seenStoryIds: newSeenIds });
  },

  hasUnseenStories: (eventId) => {
    const { approvedStories, seenStoryIds } = get();
    const eventStories = approvedStories.filter((s) => s.eventId === eventId);
    if (eventStories.length === 0) return false;
    return eventStories.some((s) => !seenStoryIds.includes(s.id));
  },

  getPurchasedEvents: (bookings, allEvents) => {
    // Filter bookings that are completed
    const purchasedEventIds = bookings
      .filter((b) => b.paymentStatus === 'completed')
      .map((b) => b.eventId);

    // De-duplicate and find corresponding Event objects
    const uniqueIds = Array.from(new Set(purchasedEventIds));
    return allEvents.filter((e) => uniqueIds.includes(e.id));
  },

  // Mirror the public feed, which is already server-filtered to organizer-
  // approved stories. Nothing local is merged in: a submission is not approved,
  // and showing the author their own pending story on the rail would misreport
  // it as live. Its real state comes from /consumer/stories/mine instead.
  hydrateEventStories: (stories) => {
    const { approvedStories } = get();
    const next = stories;
    // Idempotency guard: bail when nothing actually changed, so an effect that
    // re-invokes this (keyed on a fresh-reference query result) can't loop.
    const unchanged =
      next.length === approvedStories.length &&
      next.every((s, i) => {
        const cur = approvedStories[i];
        return !!cur && cur.id === s.id && cur.mediaUrl === s.mediaUrl;
      });
    if (unchanged) return;
    set({ approvedStories: next });
  },
}));
