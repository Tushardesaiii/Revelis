import { create } from 'zustand';
import type {
  EventVibeSelection,
  PartnerMatch,
  SwipeDecision,
  VibeAttendance,
  VibeGroup,
  VibeMode,
  VibeProfile,
} from '@/types';
import { vibesService } from '@/services';

const MAX_GROUP_CHANGES = 3;
const MAX_PARTNER_CHANGES = 3;

interface VibesState {
  /** Per-event vibe choice + display meta, keyed by eventId. */
  selections: Record<string, EventVibeSelection>;
  /** Confirmed 1:1 partner matches across all events. */
  matches: PartnerMatch[];
  /** Joined group per event, keyed by eventId. */
  groups: Record<string, VibeGroup>;
  /** Cached partner candidate decks, keyed by eventId. */
  candidates: Record<string, VibeProfile[]>;
}

interface VibesActions {
  getSelection: (eventId: string) => EventVibeSelection | undefined;
  ensureSelection: (eventId: string, meta?: { eventTitle?: string; eventPoster?: string }) => EventVibeSelection;
  /** Record the mode the user picked for an event (persists to backend). */
  setMode: (args: { eventId: string; eventTitle: string; eventPoster: string; mode: VibeMode }) => Promise<void>;
  /** Load (and cache) the partner candidate deck for an event. */
  loadCandidates: (eventId: string) => Promise<VibeProfile[]>;
  /** Resolve a partner swipe; stores & returns a match on a mutual right-swipe. */
  swipe: (eventId: string, profile: VibeProfile, decision: SwipeDecision) => Promise<PartnerMatch | null>;
  matchesForEvent: (eventId: string) => PartnerMatch[];
  /** Pull all of the user's matches from the backend. */
  loadMatches: () => Promise<void>;
  /** Pull all of the user's joined groups from the backend. */
  loadGroups: () => Promise<void>;
  /** Join (or fetch) the user's group for an event. */
  joinGroup: (eventId: string) => Promise<VibeGroup | null>;
  /** Re-roll into a different group (respects the 3-change cap). */
  changeGroup: (eventId: string) => Promise<{ group: VibeGroup | null; changesLeft: number }>;
  groupChangesLeft: (eventId: string) => number;
  /** Re-roll the partner candidate deck (respects the 3-change cap). */
  changePartner: (eventId: string) => Promise<{ changesLeft: number }>;
  partnerChangesLeft: (eventId: string) => number;
  /** Confirm whether the user is attending the event. */
  setAttendance: (eventId: string, attendance: VibeAttendance) => Promise<void>;
  getAttendance: (eventId: string) => VibeAttendance | undefined;
  /** Wipe a single event's vibe state (e.g. when switching to Solo). */
  resetEvent: (eventId: string) => Promise<void>;
  /** Wipe ALL vibe state. Called on logout/session-expiry so the next account
   *  on this device never inherits the previous user's matches or groups. */
  reset: () => void;
}

const initialState: VibesState = {
  selections: {},
  matches: [],
  groups: {},
  candidates: {},
};

function blankSelection(eventId: string, meta?: { eventTitle?: string; eventPoster?: string }): EventVibeSelection {
  return {
    eventId,
    eventTitle: meta?.eventTitle ?? '',
    eventPoster: meta?.eventPoster ?? '',
    mode: 'solo',
    groupChangesUsed: 0,
    partnerChangesUsed: 0,
  };
}

export const useVibesStore = create<VibesState & VibesActions>()((set, get) => ({
  ...initialState,

  reset: () => set({ ...initialState }),

  getSelection: (eventId) => get().selections[eventId],

  ensureSelection: (eventId, meta) => {
    const existing = get().selections[eventId];
    if (existing) {
      if (meta?.eventTitle && !existing.eventTitle) {
        const updated = { ...existing, eventTitle: meta.eventTitle, eventPoster: meta.eventPoster ?? existing.eventPoster };
        set((s) => ({ selections: { ...s.selections, [eventId]: updated } }));
        return updated;
      }
      return existing;
    }
    const created = blankSelection(eventId, meta);
    set((s) => ({ selections: { ...s.selections, [eventId]: created } }));
    return created;
  },

  setMode: async ({ eventId, eventTitle, eventPoster, mode }) => {
    const prev = get().selections[eventId] ?? blankSelection(eventId, { eventTitle, eventPoster });
    // Optimistic local update so the UI responds instantly.
    set((s) => ({
      selections: {
        ...s.selections,
        [eventId]: { ...prev, eventTitle: eventTitle || prev.eventTitle, eventPoster: eventPoster || prev.eventPoster, mode, attendance: undefined },
      },
    }));
    const part = await vibesService.setMode(eventId, mode);
    set((s) => ({
      selections: {
        ...s.selections,
        [eventId]: {
          ...(s.selections[eventId] as EventVibeSelection),
          mode: part.mode,
          groupId: part.groupId ?? undefined,
          partnerChangesUsed: part.partnerChangesUsed,
          groupChangesUsed: part.groupChangesUsed,
        },
      },
    }));
  },

  loadCandidates: async (eventId) => {
    const list = await vibesService.getCandidates(eventId);
    set((s) => ({ candidates: { ...s.candidates, [eventId]: list } }));
    return list;
  },

  swipe: async (eventId, profile, decision) => {
    const match = await vibesService.swipe(eventId, profile.userId, decision);
    if (match) {
      set((s) => (s.matches.some((m) => m.id === match.id) ? s : { matches: [...s.matches, match] }));
    }
    return match;
  },

  matchesForEvent: (eventId) => get().matches.filter((m) => m.eventId === eventId),

  loadMatches: async () => {
    const matches = await vibesService.getMatches();
    set({ matches });
    // Backfill display titles for the tab.
    set((s) => {
      const selections = { ...s.selections };
      for (const m of matches) {
        if (m.eventTitle) selections[m.eventId] = { ...(selections[m.eventId] ?? blankSelection(m.eventId)), eventTitle: m.eventTitle };
      }
      return { selections };
    });
  },

  loadGroups: async () => {
    const list = await vibesService.getGroups();
    set((s) => {
      const groups = { ...s.groups };
      const selections = { ...s.selections };
      for (const g of list) {
        groups[g.eventId] = g;
        const base = selections[g.eventId] ?? blankSelection(g.eventId);
        selections[g.eventId] = { ...base, mode: 'group', groupId: g.id, eventTitle: g.eventTitle || base.eventTitle };
      }
      return { groups, selections };
    });
  },

  joinGroup: async (eventId) => {
    const group = await vibesService.joinGroup(eventId);
    set((s) => ({
      groups: { ...s.groups, [eventId]: group },
      selections: {
        ...s.selections,
        [eventId]: {
          ...(s.selections[eventId] ?? blankSelection(eventId, { eventTitle: group.eventTitle })),
          mode: 'group',
          groupId: group.id,
          eventTitle: group.eventTitle || s.selections[eventId]?.eventTitle || '',
        },
      },
    }));
    return group;
  },

  changeGroup: async (eventId) => {
    const res = await vibesService.changeGroup(eventId);
    if (res.group) {
      const group = res.group;
      set((s) => ({
        groups: { ...s.groups, [eventId]: group },
        selections: {
          ...s.selections,
          [eventId]: {
            ...(s.selections[eventId] ?? blankSelection(eventId)),
            groupId: group.id,
            groupChangesUsed: MAX_GROUP_CHANGES - res.changesLeft,
          },
        },
      }));
    }
    return res;
  },

  groupChangesLeft: (eventId) => MAX_GROUP_CHANGES - (get().selections[eventId]?.groupChangesUsed ?? 0),

  changePartner: async (eventId) => {
    const res = await vibesService.changePartner(eventId);
    set((s) => ({
      matches: s.matches.filter((m) => m.eventId !== eventId),
      selections: {
        ...s.selections,
        [eventId]: {
          ...(s.selections[eventId] ?? blankSelection(eventId)),
          partnerChangesUsed: MAX_PARTNER_CHANGES - res.changesLeft,
        },
      },
    }));
    // Refresh the deck after the re-roll.
    await get().loadCandidates(eventId);
    return res;
  },

  partnerChangesLeft: (eventId) => MAX_PARTNER_CHANGES - (get().selections[eventId]?.partnerChangesUsed ?? 0),

  setAttendance: async (eventId, attendance) => {
    set((s) => ({
      selections: {
        ...s.selections,
        [eventId]: { ...(s.selections[eventId] ?? blankSelection(eventId)), attendance },
      },
    }));
    await vibesService.setAttendance(eventId, attendance);
  },

  getAttendance: (eventId) => get().selections[eventId]?.attendance,

  resetEvent: async (eventId) => {
    set((s) => {
      const selections = { ...s.selections };
      const groups = { ...s.groups };
      delete groups[eventId];
      if (selections[eventId]) selections[eventId] = { ...selections[eventId], mode: 'solo', groupId: undefined };
      return { selections, groups, matches: s.matches.filter((m) => m.eventId !== eventId) };
    });
    await vibesService.setMode(eventId, 'solo');
  },
}));

export { MAX_GROUP_CHANGES, MAX_PARTNER_CHANGES };
