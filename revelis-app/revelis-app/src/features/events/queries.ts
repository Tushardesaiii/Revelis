// TanStack Query hooks for reading event server-state. Screens consume these
// (or the aggregated hooks in ./hooks) instead of calling the API directly.

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { Event, SearchFilters } from '@/types';
import { eventKeys } from './keys';
import { eventsApi, ALL_EVENTS_PAGE_SIZE } from './api';

export function useFeaturedEvents(city: string) {
  return useQuery({
    queryKey: eventKeys.featured(city),
    queryFn: () => eventsApi.featured(city),
  });
}

export function useTrendingEvents(city: string) {
  return useQuery({
    queryKey: eventKeys.trending(city),
    queryFn: () => eventsApi.trending(city),
  });
}

export function useRecommendedEvents(city: string, userId?: string) {
  return useQuery({
    queryKey: eventKeys.recommended(city, userId),
    queryFn: () =>
      userId ? eventsApi.recommended(city, userId) : Promise.resolve<Event[]>([]),
  });
}

// Paginated "all events" grid. `data.pages` holds each fetched page; flatten with
// the `useHomeEvents` helper or `data.pages.flatMap(p => p.events)`.
export function useAllEvents(city: string) {
  return useInfiniteQuery({
    queryKey: eventKeys.list(city),
    queryFn: ({ pageParam }) => eventsApi.page(city, pageParam, ALL_EVENTS_PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.length : undefined,
  });
}

export function useEventsByCategory(city: string, category: string, enabled = true) {
  return useQuery({
    queryKey: eventKeys.byCategory(city, category),
    queryFn: () => eventsApi.byCategory(city, category),
    enabled,
  });
}

export function useSearchEvents(filters: SearchFilters, enabled = true) {
  return useQuery({
    queryKey: eventKeys.search(filters),
    queryFn: () => eventsApi.search(filters),
    enabled,
  });
}

// Single event detail. Disabled until an id is present so it's safe to call with
// an optional/late-resolving route param.
export function useEvent(id: string | undefined) {
  return useQuery({
    queryKey: eventKeys.detail(id ?? ''),
    queryFn: () => eventsApi.detail(id as string),
    enabled: !!id,
  });
}

export function useEventPasses(id: string | undefined) {
  return useQuery({
    queryKey: eventKeys.passes(id ?? ''),
    queryFn: () => eventsApi.passes(id as string),
    enabled: !!id,
  });
}
