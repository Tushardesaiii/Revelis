import type { IGalleryService } from '../types';
import { mockGallery } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

export class MockGalleryService implements IGalleryService {
  async getEventGallery(
    eventId: string,
    filter?: string,
  ): Promise<Array<{ id: string; url: string; type: string }>> {
    await delay();
    let items = mockGallery.filter((g) => g.eventId === eventId);
    if (filter && filter !== 'all') {
      items = items.filter((g) => g.type === filter);
    }
    return items.map(({ id, url, type }) => ({ id, url, type }));
  }

  async findMyPhotos(
    eventId: string,
    userId: string,
  ): Promise<Array<{ id: string; url: string }>> {
    await delay(200);
    return mockGallery
      .filter((g) => g.eventId === eventId && g.userId === userId)
      .map(({ id, url }) => ({ id, url }));
  }
}
