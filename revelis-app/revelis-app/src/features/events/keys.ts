// Query key factory for the events feature. One place owns the cache namespace,
// so invalidation/prefetch elsewhere references these instead of ad-hoc arrays.
//
//   eventKeys.all                     → invalidates every events query
//   eventKeys.detail(id)              → a single event
//   eventKeys.featured(city)          → the featured rail for a city
//
// Keys are hierarchical: invalidating a parent (e.g. eventKeys.all) matches all
// children.

import type { SearchFilters } from '@/types';

export const eventKeys = {
  all: ['events'] as const,

  featured: (city: string) => [...eventKeys.all, 'featured', city] as const,
  recommended: (city: string, userId?: string) =>
    [...eventKeys.all, 'recommended', city, userId ?? null] as const,
  trending: (city: string) => [...eventKeys.all, 'trending', city] as const,

  // Paginated "all events" grid (infinite query).
  list: (city: string) => [...eventKeys.all, 'list', city] as const,

  byCategory: (city: string, category: string) =>
    [...eventKeys.all, 'category', city, category] as const,
  search: (filters: SearchFilters) => [...eventKeys.all, 'search', filters] as const,

  detail: (id: string) => [...eventKeys.all, 'detail', id] as const,
  passes: (id: string) => [...eventKeys.all, 'passes', id] as const,
} as const;
