import type { SOSAlert } from '@/types';
import type { ISafetyService } from '../types';
import { mockTrustedContacts, mockSOSAlerts } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

export class MockSafetyService implements ISafetyService {
  async triggerSOS(
    userId: string,
    eventId: string,
    type: string,
  ): Promise<SOSAlert> {
    await delay(200);
    const alert: SOSAlert = {
      id: `sos_${Date.now()}`,
      userId,
      eventId,
      type: type as SOSAlert['type'],
      status: 'active',
      location: { lat: 23.0396, lng: 72.5537 },
      trustedContacts: mockTrustedContacts
        .find((tc) => tc.userId === userId)
        ?.contacts.map((c) => c.phone) ?? [],
      createdAt: new Date().toISOString(),
    };
    mockSOSAlerts.push(alert);
    return alert;
  }

  async getTrustedContacts(
    userId: string,
  ): Promise<Array<{ name: string; relation?: string; phone: string }>> {
    await delay();
    return mockTrustedContacts.find((tc) => tc.userId === userId)?.contacts ?? [];
  }

  async updateTrustedContacts(
    userId: string,
    contacts: Array<{ name: string; relation?: string; phone: string }>,
  ): Promise<void> {
    await delay(200);
    const idx = mockTrustedContacts.findIndex((tc) => tc.userId === userId);
    if (idx >= 0) {
      mockTrustedContacts[idx].contacts = contacts;
    } else {
      mockTrustedContacts.push({ userId, contacts });
    }
  }

  async shareLiveLocation(
    _userId: string,
    _contactIds: string[],
  ): Promise<void> {
    await delay(200);
    // No-op in mock — would trigger push notifications in real service
  }
}
