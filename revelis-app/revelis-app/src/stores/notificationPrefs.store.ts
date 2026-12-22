// Reactive wrapper around the notification manager so UI (the profile toggle)
// can read/flip the "trending alerts" preference and reflect the OS permission.
//
// The digest itself is scheduled from real trending data: enabling fetches the
// current top trending event and schedules the daily local notification for it;
// `syncDigest` refreshes that whenever trending data is (re)loaded.

import { create } from 'zustand';
import * as nm from '@/lib/notifications/manager';
import { eventService } from '@/services';

async function topTrending(city?: string): Promise<nm.DigestEvent | null> {
  try {
    const events = await eventService.getTrendingEvents(city ?? '');
    const top = events[0];
    if (!top) return null;
    return {
      id: top.id,
      title: top.title,
      city: top.city || undefined,
      trendingScore: (top as { trendingScore?: number }).trendingScore,
    };
  } catch {
    return null;
  }
}

interface State {
  enabled: boolean;
  permission: nm.PermissionState;
  hydrated: boolean;
  busy: boolean;
}

interface Actions {
  hydrate: () => Promise<void>;
  enable: (city?: string) => Promise<boolean>;
  disable: () => Promise<void>;
  syncDigest: (city?: string) => Promise<void>;
}

export const useNotificationPrefs = create<State & Actions>()((set, get) => ({
  enabled: false,
  permission: 'undetermined',
  hydrated: false,
  busy: false,

  hydrate: async () => {
    const [enabled, permission] = await Promise.all([nm.isEnabled(), nm.getPermissionState()]);
    // If the user revoked permission in OS settings, reflect that as disabled.
    set({ enabled: enabled && permission === 'granted', permission, hydrated: true });
  },

  enable: async (city) => {
    if (get().busy) return get().enabled;
    set({ busy: true });
    try {
      const top = await topTrending(city);
      const granted = await nm.enableNotifications(top);
      set({ enabled: granted, permission: granted ? 'granted' : 'denied' });
      return granted;
    } finally {
      set({ busy: false });
    }
  },

  disable: async () => {
    if (get().busy) return;
    set({ busy: true });
    try {
      await nm.disableNotifications();
      set({ enabled: false });
    } finally {
      set({ busy: false });
    }
  },

  // Refresh the scheduled digest with the latest top trending event. No-op when
  // disabled or permission is missing (the manager guards both).
  syncDigest: async (city) => {
    if (!get().enabled) return;
    const top = await topTrending(city);
    await nm.syncDailyDigest(top);
  },
}));
