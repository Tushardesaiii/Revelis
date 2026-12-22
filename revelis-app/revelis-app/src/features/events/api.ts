// Typed data-access for the events feature.
//
// This wraps the shared `eventService` (the mock/api-switched client) so the
// feature has a single, narrowly-typed surface to depend on — queries/mutations
// import from here, never from `@/services` directly. Keeping the HTTP/mapping
// logic in the service layer avoids duplication; this file just defines the
// feature's API contract.

import { eventService } from '@/services';
import type { Event, PassType, SearchFilters } from '@/types';

export const ALL_EVENTS_PAGE_SIZE = 10;

export interface EventsPage {
  events: Event[];
  total: number;
  hasMore: boolean;
}

export const eventsApi = {
  featured: (city: string): Promise<Event[]> => eventService.getFeaturedEvents(city),

  recommended: (city: string, userId: string): Promise<Event[]> =>
    eventService.getRecommendedEvents(city, userId),

  trending: (city: string): Promise<Event[]> => eventService.getTrendingEvents(city),

  page: (city: string, page: number, size = ALL_EVENTS_PAGE_SIZE): Promise<EventsPage> =>
    eventService.getAllEvents(city, page, size),

  byCategory: (city: string, category: string): Promise<Event[]> =>
    eventService.getEventsByCategory(city, category),

  search: (filters: SearchFilters): Promise<{ events: Event[]; total: number }> =>
    eventService.searchEvents(filters),

  detail: (id: string): Promise<Event> => eventService.getEventById(id),

  passes: (id: string): Promise<PassType[]> => eventService.getEventPasses(id),
};
