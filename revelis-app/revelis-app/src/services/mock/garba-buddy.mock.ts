import type { GarbaBuddy } from '@/types';
import type { IGarbaBuddyService } from '../types';
import { mockGarbaBuddies } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

const skipped = new Set<string>();

export class MockGarbaBuddyService implements IGarbaBuddyService {
  async getMatches(_userId: string, _eventId: string): Promise<GarbaBuddy[]> {
    await delay(200);
    return mockGarbaBuddies.filter((b) => !skipped.has(b.userId));
  }

  async sendRequest(
    _userId: string,
    _buddyId: string,
    _eventId: string,
  ): Promise<{ status: string }> {
    await delay(200);
    return { status: 'pending' };
  }

  async acceptRequest(_requestId: string): Promise<void> {
    await delay(200);
  }

  async skipBuddy(_userId: string, buddyId: string): Promise<void> {
    await delay(100);
    skipped.add(buddyId);
  }
}
