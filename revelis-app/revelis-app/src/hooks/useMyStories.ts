// The current user's own story submissions and their approval state.
//
// A submitted story is NOT live — it waits for the event organizer to approve it
// from their dashboard. The public rail only carries approved stories, so this
// is the only place the app can honestly tell an author "we've got it, it's
// with the organizer".

import { useQuery } from '@tanstack/react-query';

import { getMyStories, type MyStory } from '@/services/api/stories.api';
import { useAuthStore } from '@/stores/auth.store';

export function useMyStories(eventId?: string) {
  const user = useAuthStore((s) => s.user);

  return useQuery<MyStory[]>({
    queryKey: ['my-stories', user?.id ?? null, eventId ?? null],
    queryFn: () => getMyStories(eventId),
    enabled: !!user?.id,
    // Approval happens on someone else's screen, so a cached "pending" goes
    // stale without anything here changing.
    staleTime: 30_000,
  });
}
