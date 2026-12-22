import type { Event, OrganizerDashboard } from '@/types';
import type { IOrganizerService } from '../types';
import { mockEvents, mockOrganizerDashboards, mockVenues } from './data';

const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

export class MockOrganizerService implements IOrganizerService {
  async getDashboard(eventId: string): Promise<OrganizerDashboard> {
    await delay();
    const dash = mockOrganizerDashboards.find((d) => d.eventId === eventId);
    if (!dash) throw new Error(`Dashboard for event ${eventId} not found`);
    return { ...dash };
  }

  async getEvents(organizerId: string): Promise<Event[]> {
    await delay();
    return mockEvents.filter((e) => e.organizerId === organizerId);
  }

  async createEvent(data: Partial<Event>): Promise<Event> {
    await delay(300);
    const event: Event = {
      id: `e_${Date.now()}`,
      title: data.title ?? 'Untitled Event',
      subtitle: data.subtitle ?? '',
      description: data.description ?? '',
      images: data.images ?? [],
      venue: data.venue ?? mockVenues[0],
      city: data.city ?? 'Ahmedabad',
      startDate: data.startDate ?? new Date().toISOString().slice(0, 10),
      endDate: data.endDate ?? new Date().toISOString().slice(0, 10),
      startTime: data.startTime ?? '19:00',
      category: data.category ?? 'general',
      tags: data.tags ?? [],
      priceFrom: data.priceFrom ?? 0,
      matchScore: 0,
      attendeeCount: 0,
      likeCount: 0,
      friendsGoing: [],
      artistLineup: data.artistLineup ?? [],
      safetyFeatures: data.safetyFeatures ?? ['sos-button', 'cctv'],
      refundPolicy: data.refundPolicy ?? 'No refund.',
      isLive: false,
      isFeatured: false,
      organizerId: data.organizerId ?? '',
    };
    mockEvents.push(event);
    return event;
  }

  async updateEvent(eventId: string, data: Partial<Event>): Promise<Event> {
    await delay(300);
    const idx = mockEvents.findIndex((e) => e.id === eventId);
    if (idx === -1) throw new Error(`Event ${eventId} not found`);
    Object.assign(mockEvents[idx], data);
    return { ...mockEvents[idx] };
  }
}
