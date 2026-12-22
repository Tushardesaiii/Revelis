// Aggregated, screen-friendly hooks composed from the primitive queries.
//
// `useHomeEvents` mirrors the shape the old Zustand events store exposed
// (featuredEvents / trendingEvents / recommendedEvents / allEvents + pagination
// + loading flags), so the home screen reads almost identically — but every
// field is now derived from the TanStack Query cache, never duplicated.

import { useCallback } from 'react';
import {
  useAllEvents,
  useFeaturedEvents,
  useRecommendedEvents,
  useTrendingEvents,
} from './queries';

export function useHomeEvents(city: string, userId?: string) {
  const featured = useFeaturedEvents(city);
  const trending = useTrendingEvents(city);
  const recommended = useRecommendedEvents(city, userId);
  const all = useAllEvents(city);

  const allEvents = all.data?.pages.flatMap((p) => p.events) ?? [];

  const loadMore = useCallback(() => {
    if (all.hasNextPage && !all.isFetchingNextPage) {
      all.fetchNextPage();
    }
  }, [all.hasNextPage, all.isFetchingNextPage, all.fetchNextPage]);

  const refetch = useCallback(async () => {
    await Promise.all([
      featured.refetch(),
      trending.refetch(),
      recommended.refetch(),
      all.refetch(),
    ]);
  }, [featured.refetch, trending.refetch, recommended.refetch, all.refetch]);

  return {
    featuredEvents: featured.data ?? [],
    trendingEvents: trending.data ?? [],
    recommendedEvents: recommended.data ?? [],
    allEvents,
    allEventsHasMore: all.hasNextPage ?? false,
    isLoading:
      featured.isLoading || trending.isLoading || recommended.isLoading || all.isLoading,
    isLoadingMore: all.isFetchingNextPage,
    isRefetching:
      featured.isRefetching ||
      trending.isRefetching ||
      recommended.isRefetching ||
      all.isRefetching,
    isError: featured.isError || trending.isError || recommended.isError || all.isError,
    loadMore,
    refetch,
  };
}
