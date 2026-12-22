import { create } from 'zustand';
import type { Notification } from '@/types';
import { notificationService } from '@/services';

interface NotificationsState {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
}

interface NotificationsActions {
  loadNotifications: (userId: string) => Promise<void>;
  markRead: (notificationId: string) => Promise<void>;
  markAllRead: (userId: string) => Promise<void>;
  clearError: () => void;
  /** Wipe all notification state. Called on logout/session-expiry so the next
   *  account on this device never inherits the previous user's notifications. */
  reset: () => void;
}

const initialState: NotificationsState = {
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  error: null,
};

export const useNotificationsStore = create<
  NotificationsState & NotificationsActions
>()((set, get) => ({
  ...initialState,

  reset: () => set({ ...initialState }),

  clearError: () => set({ error: null }),

  loadNotifications: async (userId) => {
    set({ isLoading: true, error: null });
    try {
      const notifications =
        await notificationService.getNotifications(userId);
      set({
        notifications,
        unreadCount: notifications.filter((n) => !n.isRead).length,
      });
    } catch (e: any) {
      set({ error: e?.message || 'Failed to load notifications' });
    } finally {
      set({ isLoading: false });
    }
  },

  markRead: async (notificationId) => {
    try {
      await notificationService.markAsRead(notificationId);
      const updated = get().notifications.map((n) =>
        n.id === notificationId ? { ...n, isRead: true } : n,
      );
      set({
        notifications: updated,
        unreadCount: updated.filter((n) => !n.isRead).length,
      });
    } catch (e: any) {
      set({ error: e?.message || 'Failed to mark notification as read' });
    }
  },

  markAllRead: async (userId) => {
    try {
      await notificationService.markAllRead(userId);
      const updated = get().notifications.map((n) => ({ ...n, isRead: true }));
      set({ notifications: updated, unreadCount: 0 });
    } catch (e: any) {
      set({ error: e?.message || 'Failed to mark all as read' });
    }
  },
}));
