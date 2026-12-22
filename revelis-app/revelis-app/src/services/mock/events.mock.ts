import type { Event, PassType, SearchFilters } from '@/types';
import type { IEventService } from '../types';
import { mockEvents, mockPassTypes } from './data';
import { mockAllEvents } from './all-events.mock';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

export class MockEventService implements IEventService {
  async getFeaturedEvents(city: string): Promise<Event[]> {
    await delay();
    return mockEvents.filter(
      (e) => e.city.toLowerCase() === city.toLowerCase() && e.isFeatured,
    );
  }

  async getRecommendedEvents(city: string, _userId: string): Promise<Event[]> {
    await delay();
    return mockEvents
      .filter((e) => e.city.toLowerCase() === city.toLowerCase())
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 6);
  }

  async getTrendingEvents(city: string): Promise<Event[]> {
    await delay();
    return mockEvents
      .filter((e) => e.city.toLowerCase() === city.toLowerCase())
      .sort((a, b) => b.attendeeCount - a.attendeeCount)
      .slice(0, 5);
  }

  async getAllEvents(
    city: string,
    page: number,
    pageSize: number,
  ): Promise<{ events: Event[]; total: number; hasMore: boolean }> {
    // Simulate network latency so the lazy-loading spinner is visible.
    await delay(page === 0 ? 150 : 600);
    const all = mockAllEvents.filter(
      (e) => e.city.toLowerCase() === city.toLowerCase(),
    );
    const start = page * pageSize;
    const events = all.slice(start, start + pageSize);
    return {
      events,
      total: all.length,
      hasMore: start + pageSize < all.length,
    };
  }

  async getEventById(eventId: string): Promise<Event> {
    await delay();
    const event =
      mockAllEvents.find((e) => e.id === eventId) ??
      mockEvents.find((e) => e.id === eventId);
    if (!event) throw new Error(`Event ${eventId} not found`);
    return event;
  }

  async getEventsByCategory(city: string, category: string): Promise<Event[]> {
    await delay();
    return mockEvents.filter(
      (e) =>
        e.city.toLowerCase() === city.toLowerCase() &&
        e.category === category,
    );
  }

  async searchEvents(
    filters: SearchFilters,
  ): Promise<{ events: Event[]; total: number }> {
    await delay(200);
    let results = [...mockEvents];

    if (filters.city) {
      results = results.filter(
        (e) => e.city.toLowerCase() === filters.city.toLowerCase(),
      );
    }
    if (filters.category) {
      results = results.filter((e) => e.category === filters.category);
    }
    if (filters.query) {
      const q = filters.query.toLowerCase();
      results = results.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.tags.some((t) => t.includes(q)) ||
          e.artistLineup.some((a) => a.toLowerCase().includes(q)),
      );
    }
    if (filters.priceRange) {
      results = results.filter(
        (e) =>
          e.priceFrom >= filters.priceRange.min &&
          e.priceFrom <= filters.priceRange.max,
      );
    }
    if (filters.matchScoreMin) {
      results = results.filter((e) => e.matchScore >= filters.matchScoreMin);
    }
    if (filters.friendsGoing) {
      results = results.filter((e) => e.friendsGoing.length > 0);
    }

    switch (filters.sortBy) {
      case 'date':
        results.sort((a, b) => a.startDate.localeCompare(b.startDate));
        break;
      case 'price-low':
        results.sort((a, b) => a.priceFrom - b.priceFrom);
        break;
      case 'price-high':
        results.sort((a, b) => b.priceFrom - a.priceFrom);
        break;
      case 'match-score':
        results.sort((a, b) => b.matchScore - a.matchScore);
        break;
      default:
        results.sort((a, b) => b.matchScore - a.matchScore);
    }

    return { events: results, total: results.length };
  }

  async getEventPasses(eventId: string): Promise<PassType[]> {
    await delay();
    const passes = mockPassTypes.filter((p) => p.eventId === eventId);
    return passes.length > 0 ? passes : mockPassTypes;
  }
}
