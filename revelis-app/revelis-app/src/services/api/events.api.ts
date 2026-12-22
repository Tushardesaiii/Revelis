// Real backend implementation of IEventService against the public discovery
// surface (/public/events). These endpoints are unauthenticated and span all
// tenants, returning only published + public events.
//
// The backend has no personalized "recommended"/"trending" ranking yet, so those
// map to sensible public queries (featured-first / upcoming). Personalization is
// tracked under Pending Backend Requirements (match-score engine, P5).

import type { Event, PassType, SearchFilters } from '@/types';
import type { IEventService } from '../types';
import { apiRequest, apiRequestWithMeta, type Query } from '@/lib/http/client';
import { mapPassType, mapPublicEvent } from './mappers';
import { ENDPOINTS } from '@/lib/http/endpoints';

const PUBLIC = { auth: false as const };

async function listEvents(query: Query): Promise<{ events: Event[]; total: number; hasMore: boolean }> {
  const { data, meta } = await apiRequestWithMeta<any[]>(ENDPOINTS.events.list, {
    method: 'GET',
    query,
    ...PUBLIC,
  });
  const events = (Array.isArray(data) ? data : []).map(mapPublicEvent);
  return {
    events,
    total: typeof meta?.total === 'number' ? meta.total : events.length,
    hasMore: !!meta?.hasNextPage,
  };
}

// City is a soft preference, not a hard wall. If the user's city has no matching
// events, fall back to a cross-city query so the discovery feed is never empty.
async function listEventsCityPreferred(
  city: string | undefined,
  query: Query,
): Promise<{ events: Event[]; total: number; hasMore: boolean }> {
  if (city) {
    const scoped = await listEvents({ ...query, city });
    if (scoped.events.length > 0) return scoped;
  }
  return listEvents(query);
}

// Trending = booking-velocity ranking from /public/events/trending. Returns a
// plain array (not paginated). City-preferred with a cross-city fallback.
async function listTrending(city: string | undefined, query: Query): Promise<Event[]> {
  const fetchFor = async (q: Query) => {
    const data = await apiRequest<any[]>(ENDPOINTS.events.trending, {
      method: 'GET',
      query: q,
      ...PUBLIC,
    });
    return (Array.isArray(data) ? data : []).map(mapPublicEvent);
  };
  if (city) {
    const scoped = await fetchFor({ ...query, city });
    if (scoped.length > 0) return scoped;
  }
  return fetchFor(query);
}

export class ApiEventService implements IEventService {
  async getFeaturedEvents(city: string): Promise<Event[]> {
    const { events } = await listEventsCityPreferred(city || undefined, { featured: true, limit: 10 });
    return events;
  }

  async getRecommendedEvents(city: string, _userId: string): Promise<Event[]> {
    // No personalization endpoint yet — return upcoming public events for the city.
    const { events } = await listEventsCityPreferred(city || undefined, { upcoming: true, limit: 10 });
    return events;
  }

  async getTrendingEvents(city: string): Promise<Event[]> {
    // Real booking-velocity ranking (paid/confirmed orders in the last 7 days),
    // featured + soonest as tie-breakers — served by /public/events/trending.
    return listTrending(city || undefined, { limit: 10 });
  }

  async getAllEvents(
    city: string,
    page: number,
    pageSize: number,
  ): Promise<{ events: Event[]; total: number; hasMore: boolean }> {
    // The app paginates 0-indexed; the backend is 1-indexed and rejects page=0
    // (which previously 400'd and blanked the whole home feed via Promise.all).
    return listEventsCityPreferred(city || undefined, { page: page + 1, limit: pageSize });
  }

  async getEventById(eventId: string): Promise<Event> {
    const dto = await apiRequest<any>(ENDPOINTS.events.detail(eventId), {
      method: 'GET',
      ...PUBLIC,
    });
    return mapPublicEvent(dto);
  }

  async getEventPasses(eventId: string): Promise<PassType[]> {
    const dto = await apiRequest<any>(ENDPOINTS.events.detail(eventId), {
      method: 'GET',
      ...PUBLIC,
    });
    const ticketTypes = Array.isArray(dto?.ticketTypes) ? dto.ticketTypes : [];
    return ticketTypes.map((t: any) => mapPassType(t, eventId));
  }

  async getEventsByCategory(city: string, category: string): Promise<Event[]> {
    const { events } = await listEvents({
      city: city || undefined,
      category: category || undefined,
      limit: 20,
    });
    return events;
  }

  async searchEvents(filters: SearchFilters): Promise<{ events: Event[]; total: number }> {
    const { events, total } = await listEvents({
      search: filters.query || undefined,
      city: filters.city && filters.city !== 'all' ? filters.city : undefined,
      category:
        filters.category && filters.category !== 'all' ? filters.category : undefined,
      limit: 20,
    });
    return { events, total };
  }
}
