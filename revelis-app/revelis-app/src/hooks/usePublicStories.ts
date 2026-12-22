import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPublicStories } from '@/services/api/stories.api';
import { useStoriesStore } from '@/stores/stories.store';

// Fetches the real backend story feed (live 24h event stories — organizer posts
// plus attendee submissions the organizer approved) and pushes it into the
// stories store, which powers the home rail and the full-screen story viewer.
// There is no mock path: if the backend has no live stories, the rail is empty.
export function usePublicStories() {
  const query = useQuery({
    queryKey: ['stories', 'public'],
    queryFn: getPublicStories,
    staleTime: 60_000,
  });

  const hydrate = useStoriesStore((s) => s.hydrateEventStories);
  useEffect(() => {
    if (query.data) hydrate(query.data);
  }, [query.data, hydrate]);

  return query;
}
