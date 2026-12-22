// Real backend implementation of INotificationService against the authenticated
// consumer surface (/consumer/notifications). Tenant-free; scoped to the user.

import type { Notification } from '@/types';
import type { INotificationService } from '../types';
import { apiRequest } from '@/lib/http/client';
import { ApiError } from '@/lib/http/errors';
import { mapNotification } from './mappers';
import { ENDPOINTS } from '@/lib/http/endpoints';

export class ApiNotificationService implements INotificationService {
  async getNotifications(_userId: string): Promise<Notification[]> {
    const rows = await apiRequest<any[]>(ENDPOINTS.notifications.list, { method: 'GET' });
    return (Array.isArray(rows) ? rows : []).map(mapNotification);
  }

  async markAsRead(notificationId: string): Promise<void> {
    try {
      await apiRequest(
        ENDPOINTS.notifications.read(notificationId),
        { method: 'PATCH' },
      );
    } catch (e) {
      // Already-read notifications return 404 — treat as a no-op (idempotent).
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
  }

  async markAllRead(_userId: string): Promise<void> {
    await apiRequest(ENDPOINTS.notifications.readAll, { method: 'PATCH' });
  }
}
