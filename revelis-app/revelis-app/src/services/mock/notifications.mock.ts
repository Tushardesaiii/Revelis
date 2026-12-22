import type { Notification } from '@/types';
import type { INotificationService } from '../types';
import { mockNotifications } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

export class MockNotificationService implements INotificationService {
  async getNotifications(_userId: string): Promise<Notification[]> {
    await delay();
    return [...mockNotifications].sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt),
    );
  }

  async markAsRead(notificationId: string): Promise<void> {
    await delay(100);
    const n = mockNotifications.find((x) => x.id === notificationId);
    if (n) n.isRead = true;
  }

  async markAllRead(_userId: string): Promise<void> {
    await delay(100);
    mockNotifications.forEach((n) => { n.isRead = true; });
  }
}
